const store = require('../../utils/store')
const icons = require('../../utils/icons')
const { formatMoney: money } = require('../../utils/money')

function pad(value) { return String(value).padStart(2, '0') }

Page({
  data: {
    statusBarHeight: 24,
    monthTimestamp: Date.now(),
    monthKey: '',
    monthLabel: '',
    summary: {},
    previousBalance: '0.0',
    categories: [],
    expenseRate: 0,
    incomeRate: 0
  },

  onLoad(query) {
    let timestamp = Date.now()
    if (query.month && /^\d{4}-\d{2}$/.test(query.month)) {
      const parts = query.month.split('-').map(Number)
      timestamp = new Date(parts[0], parts[1] - 1, 1).getTime()
    }
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight, monthTimestamp: timestamp })
  },

  onShow() { this.loadData() },

  loadData() {
    const state = store.getState()
    const date = new Date(this.data.monthTimestamp)
    const monthKey = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
    const monthLabel = `${date.getFullYear()}年${pad(date.getMonth() + 1)}月账单`
    const summary = store.summarize(state, monthKey)
    const previous = new Date(date.getFullYear(), date.getMonth() - 1, 1)
    const previousSummary = store.summarize(state, `${previous.getFullYear()}-${pad(previous.getMonth() + 1)}`)
    const rawCategories = store.categoryBreakdown(state, monthKey)
    const categories = rawCategories.map((item, index) => {
      const meta = icons.categoryMeta(item.name)
      return {
        ...item,
        ...meta,
        rank: index + 1,
        amountText: money(item.amount),
        share: summary.expense ? Math.round(item.amount / summary.expense * 100) : 0,
        color: ['#4F8EDC', '#E077B3', '#9A6BD4', '#E3A64A', '#E46F4D', '#34A98B', '#72B5C5'][index % 7]
      }
    })
    const maxFlow = Math.max(1, summary.income, summary.expense)
    this.setData({
      monthKey,
      monthLabel,
      previousBalance: money(previousSummary.balance),
      summary: { income: money(summary.income), expense: money(summary.expense), balance: money(summary.balance), balanceValue: summary.balance },
      categories,
      expenseRate: Math.round(summary.expense / maxFlow * 100),
      incomeRate: Math.round(summary.income / maxFlow * 100)
    }, () => this.drawDonut())
  },

  drawDonut() {
    wx.createSelectorQuery().select('#categoryDonut').fields({ node: true, size: true }).exec((result) => {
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
      const radius = Math.min(target.width, target.height) * 0.34
      const total = this.data.categories.reduce((sum, item) => sum + item.amount, 0)
      context.clearRect(0, 0, target.width, target.height)
      context.lineWidth = 28
      context.lineCap = 'butt'
      if (!total) {
        context.beginPath(); context.arc(centerX, centerY, radius, 0, Math.PI * 2); context.strokeStyle = '#E5EAF1'; context.stroke(); return
      }
      let start = -Math.PI / 2
      this.data.categories.forEach((item) => {
        const angle = item.amount / total * Math.PI * 2
        context.beginPath(); context.arc(centerX, centerY, radius, start, start + angle); context.strokeStyle = item.color; context.stroke(); start += angle
      })
    })
  },

  changeMonth(event) {
    const date = new Date(this.data.monthTimestamp)
    date.setMonth(date.getMonth() + Number(event.currentTarget.dataset.delta))
    this.setData({ monthTimestamp: date.getTime() }, () => this.loadData())
  },
  back() { wx.navigateBack() },
  goLedger() { wx.switchTab({ url: '/pages/ledger/index' }) }
})
