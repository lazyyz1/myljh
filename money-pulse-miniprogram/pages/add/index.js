const store = require('../../utils/store')
const icons = require('../../utils/icons')
const { formatMoney, formatPlainMoney } = require('../../utils/money')

const categoryMap = {
  expense: ['餐饮', '购物', '交通', '日用', '娱乐', '居住', '学习', '医疗', '数码', '人情', '旅行', '其他'],
  income: ['工资', '兼职', '奖金', '理财', '报销', '红包', '退款', '其他收入'],
  transfer: ['账户转账']
}

Page({
  data: {
    statusBarHeight: 24,
    type: 'expense',
    amount: '0',
    category: '餐饮',
    categories: [],
    accountOptions: [],
    accountIndex: 0,
    toAccountIndex: 1,
    date: '',
    note: '',
    recentCategories: [],
    templates: [],
    continueMode: true,
    lastSavedId: '',
    editId: '',
    saving: false,
    saveSuccess: false,
    amountPulse: false,
    amountError: false,
    keypad: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']
  },

  onLoad() {
    const hour = new Date().getHours()
    const recommended = hour >= 11 && hour <= 20 ? '餐饮' : hour < 10 ? '交通' : '日用'
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      date: store.dateKey(new Date()),
      category: recommended
    })
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 2 })
    const state = store.getState()
    const accounts = state.accounts.map((item) => ({ id: item.id, name: item.name }))
    const pendingEditId = wx.getStorageSync('moneyPulsePendingEdit')
    const editing = pendingEditId ? state.transactions.find((item) => item.id === pendingEditId) : null
    if (pendingEditId) wx.removeStorageSync('moneyPulsePendingEdit')
    const nextData = {
      accountOptions: accounts,
      toAccountIndex: accounts.length > 1 ? Math.min(this.data.toAccountIndex, accounts.length - 1) : 0,
      categories: this.buildCategories(this.data.type),
      saving: false,
      saveSuccess: false,
      ...this.buildQuickData(state, this.data.type)
    }
    if (editing) {
      nextData.editId = editing.id
      nextData.type = editing.type
      nextData.amount = formatPlainMoney(editing.amount)
      nextData.category = editing.category
      nextData.categories = this.buildCategories(editing.type)
      nextData.accountIndex = Math.max(0, accounts.findIndex((item) => item.id === editing.accountId))
      nextData.toAccountIndex = Math.max(0, accounts.findIndex((item) => item.id === editing.toAccountId))
      nextData.date = editing.date
      nextData.note = editing.note || ''
      nextData.continueMode = false
      Object.assign(nextData, this.buildQuickData(state, editing.type))
    }
    this.setData(nextData)
  },

  onHide() {
    clearTimeout(this.amountTimer)
    clearTimeout(this.successTimer)
    const resetData = { saving: false, saveSuccess: false }
    if (this.data.editId) Object.assign(resetData, { editId: '', amount: '0', note: '', continueMode: true })
    this.setData(resetData)
  },

  buildQuickData(state, type) {
    const source = state.transactions.filter((item) => item.type === type)
    const recentCategories = []
    source.forEach((item) => {
      if (!recentCategories.includes(item.category) && recentCategories.length < 4) recentCategories.push(item.category)
    })
    const templateKeys = new Set()
    const templates = []
    source.forEach((item) => {
      const key = `${item.category}-${item.amount}-${item.accountId}-${item.note}`
      if (templateKeys.has(key) || templates.length >= 3) return
      templateKeys.add(key)
      templates.push({
        id: item.id,
        label: item.note || item.category,
        category: item.category,
        amount: formatPlainMoney(item.amount),
        amountText: formatMoney(item.amount),
        accountId: item.accountId,
        note: item.note || ''
      })
    })
    return { recentCategories, templates }
  },

  buildCategories(type) {
    return categoryMap[type].map((name) => ({ name, ...icons.categoryMeta(name) }))
  },

  changeType(event) {
    const type = event.currentTarget.dataset.type
    if (type === this.data.type) return
    const categories = this.buildCategories(type)
    this.setData({ type, categories, category: categories[0].name, ...this.buildQuickData(store.getState(), type) })
  },

  selectCategory(event) { this.setData({ category: event.currentTarget.dataset.name }) },
  useTemplate(event) {
    const template = this.data.templates.find((item) => item.id === event.currentTarget.dataset.id)
    if (!template) return
    const accountIndex = Math.max(0, this.data.accountOptions.findIndex((item) => item.id === template.accountId))
    this.setData({ amount: template.amount, category: template.category, accountIndex, note: template.note })
  },
  toggleContinue() { this.setData({ continueMode: !this.data.continueMode }) },
  changeAccount(event) {
    const accountIndex = Number(event.detail.value)
    let toAccountIndex = this.data.toAccountIndex
    if (this.data.type === 'transfer' && accountIndex === toAccountIndex && this.data.accountOptions.length > 1) {
      toAccountIndex = accountIndex === 0 ? 1 : 0
    }
    this.setData({ accountIndex, toAccountIndex })
  },
  changeTargetAccount(event) {
    const toAccountIndex = Number(event.detail.value)
    if (toAccountIndex === this.data.accountIndex) {
      wx.showToast({ title: '转入账户不能相同', icon: 'none' })
      return
    }
    this.setData({ toAccountIndex })
  },
  changeDate(event) { this.setData({ date: event.detail.value }) },
  inputNote(event) { this.setData({ note: event.detail.value }) },

  pressKey(event) {
    const key = event.currentTarget.dataset.key
    let amount = this.data.amount
    if (key === '⌫') {
      amount = amount.length > 1 ? amount.slice(0, -1) : '0'
    } else if (key === '.') {
      if (!amount.includes('.')) amount += '.'
    } else {
      if (amount === '0') amount = key
      else if (amount.includes('.') && amount.split('.')[1].length >= 2) return
      else if (amount.replace('.', '').length < 9) amount += key
    }
    this.setData({ amount, amountPulse: false, amountError: false }, () => {
      this.setData({ amountPulse: true })
      clearTimeout(this.amountTimer)
      this.amountTimer = setTimeout(() => this.setData({ amountPulse: false }), 140)
    })
  },

  save() {
    if (this.data.saving || this.data.saveSuccess) return
    const accounts = this.data.accountOptions
    if (!accounts.length) {
      wx.showModal({
        title: '先添加账户', content: '记账需要关联一个账户。',
        success: (result) => { if (result.confirm) wx.navigateTo({ url: '/pages/account-edit/index' }) }
      })
      return
    }
    const amount = Number(this.data.amount)
    if (!amount) {
      this.setData({ amountError: true })
      if (wx.vibrateShort) wx.vibrateShort({ type: 'medium', fail() {} })
      clearTimeout(this.amountTimer)
      this.amountTimer = setTimeout(() => this.setData({ amountError: false }), 320)
      wx.showToast({ title: '请输入金额', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      const payload = {
        type: this.data.type,
        amount,
        category: this.data.category,
        accountId: accounts[this.data.accountIndex].id,
        toAccountId: this.data.type === 'transfer' ? accounts[this.data.toAccountIndex].id : '',
        date: this.data.date,
        note: this.data.note
      }
      if (this.data.editId) store.updateTransaction(this.data.editId, payload)
      else store.addTransaction(payload)
      const state = store.getState()
      const lastSavedId = this.data.editId ? '' : state.transactions[0] ? state.transactions[0].id : ''
      if (wx.vibrateShort) wx.vibrateShort({ type: 'medium', fail() {} })
      const wasEditing = Boolean(this.data.editId)
      this.setData({ amount: '0', note: '', lastSavedId, editId: '', saveSuccess: true, ...this.buildQuickData(state, this.data.type) })
      clearTimeout(this.successTimer)
      this.successTimer = setTimeout(() => this.setData({ saveSuccess: false }), 850)
      if (wasEditing) setTimeout(() => wx.switchTab({ url: '/pages/ledger/index' }), 700)
      else if (!this.data.continueMode) setTimeout(() => wx.switchTab({ url: '/pages/home/index' }), 1100)
    } catch (error) {
      wx.showToast({ title: error.message || '保存失败', icon: 'none' })
    } finally {
      this.setData({ saving: false })
    }
  },

  cancelEdit() {
    this.setData({ editId: '', amount: '0', note: '', continueMode: true })
    wx.switchTab({ url: '/pages/ledger/index' })
  },

  undoLast() {
    if (!this.data.lastSavedId) return
    store.deleteTransaction(this.data.lastSavedId)
    const state = store.getState()
    this.setData({ lastSavedId: '', ...this.buildQuickData(state, this.data.type) })
    if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail() {} })
    wx.showToast({ title: '已撤销上一笔', icon: 'none' })
  },

  onUnload() {
    clearTimeout(this.amountTimer)
    clearTimeout(this.successTimer)
  }
})
