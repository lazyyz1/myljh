const store = require('../../utils/store')
const icons = require('../../utils/icons')
const { formatMoney: money, formatCompactMoney: shortMoney } = require('../../utils/money')

function pad(value) { return String(value).padStart(2, '0') }

Page({
  data: {
    statusBarHeight: 24,
    viewMode: 'list',
    filterType: 'all',
    categoryFilter: '',
    search: '',
    monthTimestamp: Date.now(),
    monthKey: '',
    monthLabel: '',
    summary: {},
    previousBalance: '0.0',
    categories: [],
    rankingCategories: [],
    rankingExpanded: false,
    hasMoreCategories: false,
    expenseRate: 0,
    incomeRate: 0,
    groups: [],
    visibleGroups: [],
    visibleGroupCount: 8,
    hasMoreGroups: false,
    calendar: [],
    selectedDate: '',
    selectedTransactions: [],
    viewSwitching: false,
    deletedTransaction: null
  },

  onLoad() {
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight })
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 1 })
    this.loadData()
  },

  loadData() {
    const state = store.getState()
    const date = new Date(this.data.monthTimestamp)
    const monthKey = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
    const monthLabel = `${date.getFullYear()}年${date.getMonth() + 1}月`
    const summary = store.summarize(state, monthKey)
    const previous = new Date(date.getFullYear(), date.getMonth() - 1, 1)
    const previousSummary = store.summarize(state, `${previous.getFullYear()}-${pad(previous.getMonth() + 1)}`)
    const categoryColors = ['#4F8EDC', '#E077B3', '#9A6BD4', '#E3A64A', '#E46F4D', '#34A98B', '#72B5C5']
    const categories = store.categoryBreakdown(state, monthKey).map((item, index) => ({
      ...item,
      ...icons.categoryMeta(item.name),
      rank: index + 1,
      amountText: money(item.amount),
      share: summary.expense ? Math.round(item.amount / summary.expense * 100) : 0,
      color: categoryColors[index % categoryColors.length]
    }))
    const maxFlow = Math.max(1, summary.income, summary.expense)
    const transactions = state.transactions
      .filter((item) => item.date.startsWith(monthKey))
      .filter((item) => this.data.filterType === 'all' || item.type === this.data.filterType)
      .filter((item) => !this.data.categoryFilter || item.category === this.data.categoryFilter)
      .filter((item) => {
        const keyword = this.data.search.trim().toLowerCase()
        if (!keyword) return true
        return `${item.category} ${item.note} ${item.amount} ${store.accountName(state, item.accountId)}`.toLowerCase().includes(keyword)
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))

    const grouped = {}
    transactions.forEach((item) => {
      if (!grouped[item.date]) grouped[item.date] = []
      grouped[item.date].push({
        ...item,
        ...icons.categoryMeta(item.category),
        accountName: store.accountName(state, item.accountId),
        amountText: `${item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}¥${money(item.amount)}`,
        amountClass: item.type === 'income' ? 'amount-up' : item.type === 'expense' ? 'amount-down' : 'amount-neutral'
      })
    })
    const groups = Object.keys(grouped).sort((a, b) => b.localeCompare(a)).map((key) => {
      const entries = grouped[key]
      const income = entries.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
      const expense = entries.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
      const current = new Date(`${key}T12:00:00`)
      return { key, label: `${current.getMonth() + 1}月${current.getDate()}日`, income: money(income), expense: money(expense), entries }
    })

    const calendar = this.buildCalendar(state, date)
    const currentMonth = store.monthKey() === monthKey
    const selectedDate = this.data.selectedDate && this.data.selectedDate.startsWith(monthKey) ? this.data.selectedDate : `${monthKey}-${currentMonth ? pad(new Date().getDate()) : '01'}`
    this.setData({
      monthKey,
      monthLabel,
      summary: { income: money(summary.income), expense: money(summary.expense), balance: money(summary.balance), balanceValue: summary.balance },
      previousBalance: money(previousSummary.balance),
      categories,
      rankingCategories: this.data.rankingExpanded ? categories : categories.slice(0, 5),
      hasMoreCategories: categories.length > 5,
      expenseRate: Math.round(summary.expense / maxFlow * 100),
      incomeRate: Math.round(summary.income / maxFlow * 100),
      groups,
      visibleGroups: groups.slice(0, this.data.visibleGroupCount),
      hasMoreGroups: groups.length > this.data.visibleGroupCount,
      calendar,
      selectedDate,
      selectedTransactions: this.transactionsForDate(state, selectedDate)
    }, () => this.drawDonut())
  },

  drawDonut() {
    wx.createSelectorQuery().select('#ledgerDonut').fields({ node: true, size: true }).exec((result) => {
      const target = result && result[0]
      if (!target || !target.node) return
      const canvas = target.node
      const context = canvas.getContext('2d')
      const ratio = wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2
      canvas.width = target.width * ratio
      canvas.height = target.height * ratio
      context.scale(ratio, ratio)
      const centerX = target.width / 2
      const centerY = target.height / 2
      const radius = Math.min(target.width, target.height) * 0.32
      const total = this.data.categories.reduce((sum, item) => sum + item.amount, 0)
      context.clearRect(0, 0, target.width, target.height)
      context.lineWidth = 24
      context.lineCap = 'butt'
      if (!total) {
        context.beginPath(); context.arc(centerX, centerY, radius, 0, Math.PI * 2); context.strokeStyle = '#E2E7F1'; context.stroke(); return
      }
      let start = -Math.PI / 2
      this.data.categories.forEach((item) => {
        const angle = item.amount / total * Math.PI * 2
        context.beginPath(); context.arc(centerX, centerY, radius, start, start + angle); context.strokeStyle = item.color; context.stroke(); start += angle
      })
    })
  },

  buildCalendar(state, date) {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const leading = firstDay === 0 ? 6 : firstDay - 1
    const count = new Date(year, month + 1, 0).getDate()
    const cells = []
    for (let index = 0; index < leading; index += 1) cells.push({ key: `blank-${index}`, blank: true })
    for (let day = 1; day <= count; day += 1) {
      const key = `${year}-${pad(month + 1)}-${pad(day)}`
      const entries = state.transactions.filter((item) => item.date === key)
      const income = entries.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
      const expense = entries.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
      cells.push({ key, day, incomeText: shortMoney(income), expenseText: shortMoney(expense), active: entries.length > 0, anomaly: entries.some((item) => item.anomaly) })
    }
    return cells
  },

  transactionsForDate(state, selectedDate) {
    return state.transactions.filter((item) => item.date === selectedDate).sort((a, b) => b.time.localeCompare(a.time)).map((item) => ({
      ...item,
      ...icons.categoryMeta(item.category),
      accountName: store.accountName(state, item.accountId),
      amountText: `${item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}¥${money(item.amount)}`,
      amountClass: item.type === 'income' ? 'amount-up' : item.type === 'expense' ? 'amount-down' : 'amount-neutral'
    }))
  },

  setView(event) {
    const viewMode = event.currentTarget.dataset.mode
    if (viewMode === this.data.viewMode) return
    this.setData({ viewMode, viewSwitching: true })
    if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail() {} })
    clearTimeout(this.viewTimer)
    this.viewTimer = setTimeout(() => this.setData({ viewSwitching: false }), 240)
  },
  setFilter(event) { this.setData({ filterType: event.currentTarget.dataset.type, visibleGroupCount: 8 }, () => this.loadData()) },
  filterCategory(event) {
    const categoryFilter = event.currentTarget.dataset.name
    this.setData({ categoryFilter, filterType: 'expense', viewMode: 'list' }, () => {
      this.loadData()
      setTimeout(() => wx.pageScrollTo({ selector: '.detail-heading', duration: 280 }), 120)
    })
  },
  clearCategory() { this.setData({ categoryFilter: '', visibleGroupCount: 8 }, () => this.loadData()) },
  clearFilters() { this.setData({ filterType: 'all', categoryFilter: '', search: '', visibleGroupCount: 8 }, () => this.loadData()) },
  inputSearch(event) {
    this.setData({ search: event.detail.value, visibleGroupCount: 8 })
    clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => this.loadData(), 220)
  },
  toggleRanking() { this.setData({ rankingExpanded: !this.data.rankingExpanded }, () => this.loadData()) },
  loadMore() {
    if (!this.data.hasMoreGroups) return
    const visibleGroupCount = this.data.visibleGroupCount + 8
    this.setData({
      visibleGroupCount,
      visibleGroups: this.data.groups.slice(0, visibleGroupCount),
      hasMoreGroups: this.data.groups.length > visibleGroupCount
    })
  },

  onReachBottom() { this.loadMore() },

  changeMonth(event) {
    const date = new Date(this.data.monthTimestamp)
    date.setDate(1)
    date.setMonth(date.getMonth() + Number(event.currentTarget.dataset.delta))
    this.setData({ monthTimestamp: date.getTime(), selectedDate: '' }, () => this.loadData())
  },

  selectDate(event) {
    const key = event.currentTarget.dataset.key
    if (!key || key.startsWith('blank')) return
    const state = store.getState()
    this.setData({ selectedDate: key, selectedTransactions: this.transactionsForDate(state, key) })
  },

  onUnload() {
    clearTimeout(this.searchTimer)
    clearTimeout(this.viewTimer)
    clearTimeout(this.deleteTimer)
  },

  goImport() { wx.navigateTo({ url: '/pages/import-bill/index' }) },

  showTransaction(event) {
    const id = event.currentTarget.dataset.id
    const state = store.getState()
    const item = state.transactions.find((entry) => entry.id === id)
    if (!item) return
    wx.showActionSheet({
      itemList: ['编辑这笔', '复制为今天的新记录', '删除这笔'],
      success: (result) => {
        if (result.tapIndex === 0) {
          wx.setStorageSync('moneyPulsePendingEdit', id)
          wx.switchTab({ url: '/pages/add/index' })
        }
        if (result.tapIndex === 1) this.copyTransaction(item)
        if (result.tapIndex === 2) this.confirmDelete(item)
      }
    })
  },

  copyTransaction(item) {
    wx.showModal({
      title: '复制为今天的新记录',
      content: `${item.category} · ¥${money(item.amount)}\n将使用原账户和备注。`,
      success: (result) => {
        if (!result.confirm) return
        try {
          store.addTransaction({ ...item, id: '', date: store.dateKey(new Date()), time: '' })
          if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail() {} })
          wx.showToast({ title: '已复制', icon: 'success' })
          this.loadData()
        } catch (error) { wx.showToast({ title: error.message || '复制失败', icon: 'none' }) }
      }
    })
  },

  undoDelete() {
    const item = this.data.deletedTransaction
    if (!item) return
    clearTimeout(this.deleteTimer)
    try {
      store.addTransaction({
        type: item.type,
        amount: item.amount,
        category: item.category,
        accountId: item.accountId,
        toAccountId: item.toAccountId || '',
        note: item.note || '',
        date: item.date,
        time: item.time
      })
      this.setData({ deletedTransaction: null })
      if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail() {} })
      wx.showToast({ title: '已恢复', icon: 'success' })
      this.loadData()
    } catch (error) {
      wx.showToast({ title: error.message || '恢复失败', icon: 'none' })
    }
  },

  confirmDelete(item) {
    wx.showModal({
      title: '删除这笔记录？',
      content: `${item.category} · ¥${money(item.amount)}\n删除后账户余额会自动恢复。`,
      confirmText: '删除',
      confirmColor: '#C44545',
      success: (result) => {
        if (!result.confirm) return
        store.deleteTransaction(item.id)
        if (wx.vibrateShort) wx.vibrateShort({ type: 'medium', fail() {} })
        clearTimeout(this.deleteTimer)
        this.setData({ deletedTransaction: item })
        this.deleteTimer = setTimeout(() => this.setData({ deletedTransaction: null }), 4500)
        wx.showToast({ title: '已删除', icon: 'success' })
        this.loadData()
      }
    })
  }
})
