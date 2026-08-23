const store = require('../../utils/store')
const icons = require('../../utils/icons')
const { formatMoney: money } = require('../../utils/money')

Page({
  data: {
    statusBarHeight: 24,
    privacyMode: false,
    summary: {},
    netWorthText: '0.0',
    recent: [],
    goal: null,
    goalRate: 0,
    budgetPercent: 0,
    chartMode: 'minute',
    periods: [
      { label: '时分', value: 'minute' },
      { label: '日 K', value: 'day' },
      { label: '月 K', value: 'month' }
    ],
    chartData: {},
    chartChange: 0,
    chartChangeText: '¥0.0',
    chartSwitching: false,
    chartTooltip: { visible: false, label: '', value: '', detail: '' }
  },

  onLoad() {
    const savedMode = wx.getStorageSync('moneyPulseChartMode')
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      chartMode: ['minute', 'day', 'month'].includes(savedMode) ? savedMode : 'minute'
    })
  },

  onShow() {
    this.pageVisible = true
    const app = getApp()
    const syncPromise = app.globalData.syncPromise
    if (syncPromise) {
      app.globalData.syncPromise = null
      syncPromise.then(() => {
        if (this.pageVisible) this.loadData()
      })
    }
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 0 })
    this.loadData()
  },

  onHide() { this.pageVisible = false },

  onUnload() {
    this.pageVisible = false
    clearTimeout(this.chartTouchTimer)
    clearTimeout(this.chartEndTimer)
  },

  onPullDownRefresh() {
    this.loadData()
    setTimeout(() => wx.stopPullDownRefresh(), 350)
  },

  loadData() {
    const state = store.getState()
    const summary = store.summarize(state)
    const chartData = store.marketSeries(state, this.data.chartMode)
    const recent = state.transactions.slice().sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).slice(0, 3).map((item) => ({
      ...item,
      ...icons.categoryMeta(item.category),
      accountName: store.accountName(state, item.accountId),
      amountText: `${item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}¥${money(item.amount)}`,
      amountClass: item.type === 'income' ? 'amount-up' : item.type === 'expense' ? 'amount-down' : 'amount-neutral'
    }))
    const goal = state.goals[0] || null
    this.setData({
      privacyMode: state.privacyMode,
      summary: {
        ...summary,
        todayChangeText: `${summary.todayChange >= 0 ? '+' : '-'}¥${money(Math.abs(summary.todayChange))}`,
        balanceText: money(summary.balance),
        forecastText: money(summary.forecast),
        todayExpenseText: money(summary.todayExpense),
        budgetAmountText: money(summary.budgetAmount),
        expenseText: money(summary.expense)
      },
      netWorthText: money(summary.netWorth),
      recent,
      goal,
      goalRate: goal ? Math.min(100, Math.round(goal.current / goal.target * 100)) : 0,
      budgetPercent: Math.min(100, Math.round(summary.budgetRate * 100)),
      chartData,
      chartChange: chartData.change,
      chartChangeText: `${chartData.change >= 0 ? '+' : '-'}¥${money(Math.abs(chartData.change))}`.replace(/^\+/, '')
    }, () => this.drawTrend())
  },

  drawTrend(hoverIndex = -1) {
    const series = this.data.chartData
    const values = series.type === 'line'
      ? (series.points || []).map((item) => item.value)
      : (series.candles || []).reduce((result, item) => result.concat([item.high, item.low]), [])
    if (!values.length) return
    wx.createSelectorQuery().select('#pulseChart').fields({ node: true, size: true, rect: true }).exec((result) => {
      const target = result && result[0]
      if (!target || !target.node) return
      const canvas = target.node
      const context = canvas.getContext('2d')
      const ratio = Math.min(2, wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2)
      canvas.width = target.width * ratio
      canvas.height = target.height * ratio
      context.scale(ratio, ratio)
      const width = target.width
      const height = target.height
      this.chartRect = target
      context.clearRect(0, 0, width, height)
      context.strokeStyle = 'rgba(65,78,126,0.10)'
      context.lineWidth = 1
      for (let row = 1; row < 4; row += 1) {
        context.beginPath()
        context.moveTo(0, height * row / 4)
        context.lineTo(width, height * row / 4)
        context.stroke()
      }
      for (let column = 1; column < 4; column += 1) {
        context.beginPath()
        context.moveTo(width * column / 4, 0)
        context.lineTo(width * column / 4, height - 20)
        context.stroke()
      }
      const min = Math.min(...values)
      const max = Math.max(...values)
      const range = max - min
      const isFlat = Math.abs(range) < 0.005
      const chartBottom = height - 24
      const yOf = (value) => isFlat
        ? (chartBottom + 18) / 2
        : chartBottom - (value - min) / range * (chartBottom - 18)
      context.fillStyle = '#8A95A7'
      context.font = '9px sans-serif'
      context.textAlign = 'left'
      if (!this.data.privacyMode) {
        context.fillText(`高 ${money(max)}`, 2, 11)
        context.fillText(`低 ${money(min)}`, 2, chartBottom - 3)
      }
      const openingY = yOf(series.opening)
      context.save()
      context.setLineDash([3, 4])
      context.strokeStyle = 'rgba(118,132,165,0.28)'
      context.beginPath(); context.moveTo(0, openingY); context.lineTo(width, openingY); context.stroke()
      context.restore()

      if (series.type === 'line') {
        const data = series.points || []
        const points = data.map((item, index) => ({
          x: data.length === 1 ? width / 2 : index * width / (data.length - 1),
          y: yOf(item.value)
        }))
        const fill = context.createLinearGradient(0, 0, 0, chartBottom)
        fill.addColorStop(0, 'rgba(75,115,209,0.22)')
        fill.addColorStop(1, 'rgba(75,115,209,0.01)')
        context.beginPath()
        context.moveTo(points[0].x, chartBottom)
        points.forEach((point) => context.lineTo(point.x, point.y))
        context.lineTo(points[points.length - 1].x, chartBottom)
        context.closePath()
        context.fillStyle = fill
        context.fill()
        context.beginPath()
        points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y))
        context.strokeStyle = '#4B73D1'
        context.lineWidth = 2.4
        context.lineJoin = 'round'
        context.lineCap = 'round'
        context.stroke()
        const last = points[points.length - 1]
        context.beginPath(); context.arc(last.x, last.y, 4, 0, Math.PI * 2); context.fillStyle = '#4B3F73'; context.fill()
        context.beginPath(); context.arc(last.x, last.y, 8, 0, Math.PI * 2); context.strokeStyle = 'rgba(75,115,209,0.28)'; context.lineWidth = 5; context.stroke()
        context.fillStyle = '#77839A'; context.font = '10px sans-serif'; context.textAlign = 'left'; context.fillText(data[0].label, 0, height - 5)
        context.textAlign = 'right'; context.fillText(data[data.length - 1].label, width, height - 5)
        if (hoverIndex >= 0 && points[hoverIndex]) this.drawCrosshair(context, points[hoverIndex], width, chartBottom)
      } else {
        const candles = series.candles || []
        const slot = width / Math.max(1, candles.length)
        const bodyWidth = Math.max(3, Math.min(8, slot * 0.5))
        const closes = []
        candles.forEach((item, index) => {
          const x = slot * index + slot / 2
          const up = item.close >= item.open
          const unchanged = Math.abs(item.close - item.open) < 0.005
          const color = unchanged ? '#A8B2C5' : up ? '#E65A74' : '#2FAE86'
          const openY = yOf(item.open)
          const closeY = yOf(item.close)
          context.strokeStyle = color
          context.fillStyle = color
          context.lineWidth = 1
          context.beginPath(); context.moveTo(x, yOf(item.high)); context.lineTo(x, yOf(item.low)); context.stroke()
          const top = Math.min(openY, closeY)
          const bodyHeight = Math.max(2, Math.abs(closeY - openY))
          if (up && !unchanged) context.fillRect(x - bodyWidth / 2, top, bodyWidth, bodyHeight)
          else context.strokeRect(x - bodyWidth / 2, top, bodyWidth, bodyHeight)
          closes.push({ x, value: item.close })
        })
        context.beginPath()
        closes.forEach((point, index) => {
          const start = Math.max(0, index - 4)
          const average = candles.slice(start, index + 1).reduce((sum, item) => sum + item.close, 0) / (index - start + 1)
          const y = yOf(average)
          if (index) context.lineTo(point.x, y)
          else context.moveTo(point.x, y)
        })
        context.strokeStyle = '#A45FB8'; context.lineWidth = 1.4; context.stroke()
        context.fillStyle = '#77839A'; context.font = '10px sans-serif'; context.textAlign = 'left'; context.fillText(candles[0].label, 0, height - 5)
        context.textAlign = 'right'; context.fillText(candles[candles.length - 1].label, width, height - 5)
        if (hoverIndex >= 0 && closes[hoverIndex]) this.drawCrosshair(context, { x: closes[hoverIndex].x, y: yOf(candles[hoverIndex].close) }, width, chartBottom)
      }
    })
  },

  drawCrosshair(context, point, width, bottom) {
    context.save()
    context.setLineDash([4, 4])
    context.strokeStyle = 'rgba(83,96,130,0.48)'
    context.lineWidth = 1
    context.beginPath(); context.moveTo(point.x, 0); context.lineTo(point.x, bottom); context.stroke()
    context.beginPath(); context.moveTo(0, point.y); context.lineTo(width, point.y); context.stroke()
    context.setLineDash([])
    context.beginPath(); context.arc(point.x, point.y, 4, 0, Math.PI * 2); context.fillStyle = '#7889B4'; context.fill()
    context.restore()
  },

  touchChart(event) {
    if (this.data.privacyMode) return
    const series = this.data.chartData
    const touch = event.touches && event.touches[0]
    if (!touch || !this.chartRect) return
    const clientX = touch.clientX !== undefined ? touch.clientX : touch.x
    const localX = Math.max(0, Math.min(this.chartRect.width, clientX - this.chartRect.left))
    const data = series.type === 'line' ? (series.points || []) : (series.candles || [])
    if (!data.length) return
    const index = series.type === 'line'
      ? Math.max(0, Math.min(data.length - 1, Math.round(localX / this.chartRect.width * (data.length - 1))))
      : Math.max(0, Math.min(data.length - 1, Math.floor(localX / this.chartRect.width * data.length)))
    const item = data[index]
    if (index === this.lastChartIndex) return
    this.lastChartIndex = index
    const tooltip = series.type === 'line'
      ? {
          visible: true,
          label: item.label,
          value: `¥${money(item.value)}`,
          detail: `较日初 ${item.value - series.opening >= 0 ? '+' : '-'}¥${money(Math.abs(item.value - series.opening))}`
        }
      : {
          visible: true,
          label: item.key,
          value: `收 ¥${money(item.close)}`,
          detail: `开 ${money(item.open)}  高 ${money(item.high)}  低 ${money(item.low)}`
        }
    this.pendingChartTouch = { tooltip, index }
    if (this.chartTouchTimer) return
    this.chartTouchTimer = setTimeout(() => {
      this.chartTouchTimer = null
      const pending = this.pendingChartTouch
      if (!pending || !this.pageVisible) return
      this.setData({ chartTooltip: pending.tooltip }, () => this.drawTrend(pending.index))
    }, 32)
  },

  endChartTouch() {
    clearTimeout(this.chartTouchTimer)
    clearTimeout(this.chartEndTimer)
    this.chartTouchTimer = null
    this.pendingChartTouch = null
    this.lastChartIndex = -1
    this.chartEndTimer = setTimeout(() => {
      if (!this.pageVisible) return
      this.setData({ chartTooltip: { visible: false, label: '', value: '', detail: '' } }, () => this.drawTrend())
    }, 180)
  },

  changePeriod(event) {
    const chartMode = event.currentTarget.dataset.value
    if (chartMode === this.data.chartMode) return
    clearTimeout(this.chartTouchTimer)
    clearTimeout(this.chartEndTimer)
    this.pendingChartTouch = null
    this.lastChartIndex = -1
    const state = store.getState()
    const chartData = store.marketSeries(state, chartMode)
    if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail() {} })
    wx.setStorageSync('moneyPulseChartMode', chartMode)
    this.setData({
      chartMode,
      chartData,
      chartSwitching: true,
      chartChange: chartData.change,
      chartChangeText: `${chartData.change >= 0 ? '+' : '-'}¥${money(Math.abs(chartData.change))}`.replace(/^\+/, ''),
      chartTooltip: { visible: false, label: '', value: '', detail: '' }
    }, () => {
      this.drawTrend()
      setTimeout(() => this.setData({ chartSwitching: false }), 280)
    })
  },

  togglePrivacy() {
    const state = store.togglePrivacy()
    this.setData({ privacyMode: state.privacyMode })
  },

  goAccounts() { wx.navigateTo({ url: '/pages/accounts/index' }) },
  importFunds() { wx.navigateTo({ url: '/pages/account-edit/index?import=1' }) },
  goProfile() { wx.navigateTo({ url: '/pages/profile/index' }) },
  goBudget() { wx.navigateTo({ url: '/pages/budget/index' }) },
  goGoals() { wx.navigateTo({ url: '/pages/goals/index' }) },
  goLedger() { wx.switchTab({ url: '/pages/ledger/index' }) },
  goInsights() { wx.switchTab({ url: '/pages/insights/index' }) }
})
