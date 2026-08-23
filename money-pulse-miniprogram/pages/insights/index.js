const store = require('../../utils/store')
const { formatMoney: money } = require('../../utils/money')

Page({
  data: {
    statusBarHeight: 24,
    period: 30,
    summary: {},
    categories: [],
    risks: [],
    trendData: [],
    report: {}
  },

  onLoad() { this.setData({ statusBarHeight: getApp().globalData.statusBarHeight }) },
  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 3 })
    this.loadData()
  },

  loadData() {
    const state = store.getState()
    const summary = store.summarize(state)
    const rawCategories = store.categoryBreakdown(state)
    const max = rawCategories.length ? rawCategories[0].amount : 1
    const categories = rawCategories.slice(0, 6).map((item, index) => ({
      ...item,
      rank: index + 1,
      amountText: money(item.amount),
      rate: Math.max(5, Math.round(item.amount / max * 100)),
      share: summary.expense ? Math.round(item.amount / summary.expense * 100) : 0
    }))
    const risks = []
    if (summary.budgetRate >= 1) risks.push({ level: 'high', title: '本月预算已经超支', copy: `当前支出 ¥${money(summary.expense)}，超过预算 ¥${money(summary.expense - summary.budgetAmount)}。` })
    else if (summary.budgetRate >= 0.8) risks.push({ level: 'medium', title: '预算接近上限', copy: `已使用 ${Math.round(summary.budgetRate * 100)}%，建议优先保留必要支出。` })
    const anomaly = state.transactions.find((item) => item.anomaly)
    if (anomaly) risks.push({ level: 'medium', title: `发现一笔异常${anomaly.category}消费`, copy: `${anomaly.date} 支出 ¥${money(anomaly.amount)}，高于近期同类记录。` })
    if (!risks.length) risks.push({ level: 'low', title: '暂未发现明显风险', copy: '预算、收支和余额都处于可控范围。' })
    const top = categories[0]
    const forecastCopy = summary.forecast >= 0 ? `月底预计结余 ¥${money(summary.forecast)}` : `月底可能出现 ¥${money(Math.abs(summary.forecast))} 的缺口`
    const report = {
      event: `本月收入 ¥${money(summary.income)}，支出 ¥${money(summary.expense)}。`,
      reason: top ? `${top.name}是当前最大支出项，占本月支出的 ${top.share}%。` : '当前记录较少，继续记账后分析会更准确。',
      result: forecastCopy,
      action: summary.budgetRate >= 0.8 ? `未来每天非必要消费建议控制在 ¥${money(summary.dailyAvailable)} 内。` : '保持当前节奏，并优先完成储蓄目标。'
    }
    this.setData({
      summary: {
        ...summary,
        forecastText: money(summary.forecast),
        balanceText: money(summary.balance),
        budgetPercent: Math.round(summary.budgetRate * 100)
      },
      categories,
      risks,
      report,
      trendData: store.trend(state, this.data.period)
    }, () => this.drawTrend())
  },

  changePeriod(event) {
    const period = Number(event.currentTarget.dataset.value)
    const state = store.getState()
    this.setData({ period, trendData: store.trend(state, period) }, () => this.drawTrend())
  },

  drawTrend() {
    const values = this.data.trendData.map((item) => item.value)
    if (!values.length) return
    wx.createSelectorQuery().select('#insightChart').fields({ node: true, size: true }).exec((result) => {
      const target = result && result[0]
      if (!target || !target.node) return
      const canvas = target.node
      const context = canvas.getContext('2d')
      const ratio = wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2
      canvas.width = target.width * ratio
      canvas.height = target.height * ratio
      context.scale(ratio, ratio)
      const width = target.width
      const height = target.height
      context.clearRect(0, 0, width, height)
      context.strokeStyle = 'rgba(65,78,126,0.10)'
      context.lineWidth = 1
      for (let index = 1; index < 4; index += 1) {
        context.beginPath(); context.moveTo(0, height * index / 4); context.lineTo(width, height * index / 4); context.stroke()
      }
      const min = Math.min(...values)
      const max = Math.max(...values)
      const range = Math.max(1, max - min)
      const actualWidth = width * 0.84
      const points = values.map((value, index) => ({ x: index * actualWidth / Math.max(1, values.length - 1), y: height - 24 - (value - min) / range * (height - 48) }))
      context.beginPath()
      points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y))
      context.strokeStyle = '#4B73D1'; context.lineWidth = 2.5; context.lineJoin = 'round'; context.stroke()
      const last = points[points.length - 1]
      const forecastY = Math.max(16, Math.min(height - 16, last.y - (this.data.summary.forecast >= 0 ? 20 : -20)))
      context.beginPath(); context.setLineDash([6, 5]); context.moveTo(last.x, last.y); context.lineTo(width, forecastY); context.strokeStyle = '#A15DB7'; context.lineWidth = 2; context.stroke(); context.setLineDash([])
    })
  },

  goLedger() { wx.switchTab({ url: '/pages/ledger/index' }) },
  goBudget() { wx.navigateTo({ url: '/pages/budget/index' }) },
  openFeature(event) {
    const type = event.currentTarget.dataset.type
    if (type === 'report' || type === 'ledger' || type === 'calendar') wx.switchTab({ url: '/pages/ledger/index' })
    if (type === 'budget') wx.navigateTo({ url: '/pages/budget/index' })
    if (type === 'goals') wx.navigateTo({ url: '/pages/goals/index' })
    if (type === 'mortgage') wx.navigateTo({ url: '/pages/calculator/index?type=mortgage' })
  }
})
