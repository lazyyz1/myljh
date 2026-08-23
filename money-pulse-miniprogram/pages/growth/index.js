const store = require('../../utils/store')
const { formatMoney: money } = require('../../utils/money')

Page({
  data: {
    statusBarHeight: 24,
    progress: 0,
    goals: [],
    tasks: [],
    lessons: [
      { id: 'l1', title: '先储蓄还是先还债？', tag: '3分钟', copy: '用利率和应急程度判断优先级' },
      { id: 'l2', title: '预算为什么总坚持不下来？', tag: '4分钟', copy: '给必要消费留出真实空间' },
      { id: 'l3', title: '信用卡分期的真实成本', tag: '3分钟', copy: '把手续费换算成年化成本' }
    ],
    tools: [
      { type: 'mortgage', name: '房贷计算', icon: '/assets/icons/house.svg', tone: 'blue' },
      { type: 'compound', name: '复利计算', icon: '/assets/icons/chart-spline.svg', tone: 'violet' },
      { type: 'emergency', name: '应急金', icon: '/assets/icons/shield-check.svg', tone: 'cyan' },
      { type: 'salary', name: '工资分配', icon: '/assets/icons/wallet-cards.svg', tone: 'red' },
      { type: 'savings', name: '储蓄计划', icon: '/assets/icons/target.svg', tone: 'amber' },
      { type: 'repayment', name: '还款计划', icon: '/assets/icons/badge-dollar-sign.svg', tone: 'slate' }
    ]
  },

  onLoad() { this.setData({ statusBarHeight: getApp().globalData.statusBarHeight }) },
  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 4 })
    this.loadData()
  },

  loadData() {
    const state = store.getState()
    const completed = state.tasks.filter((item) => item.done).length
    const goals = state.goals.map((item) => ({
      ...item,
      currentText: money(item.current),
      targetText: money(item.target),
      rate: item.target ? Math.min(100, Math.round(item.current / item.target * 100)) : 0,
      remainingText: money(Math.max(0, item.target - item.current))
    }))
    this.setData({ progress: state.tasks.length ? Math.round(completed / state.tasks.length * 100) : 0, goals, tasks: state.tasks })
  },

  toggleTask(event) {
    store.toggleTask(event.currentTarget.dataset.id)
    this.loadData()
  },

  deposit(event) {
    const id = event.currentTarget.dataset.id
    wx.showActionSheet({
      itemList: ['存入 ¥100', '存入 ¥500', '存入 ¥1,000'],
      success: (result) => {
        const values = [100, 500, 1000]
        store.updateGoal(id, values[result.tapIndex])
        wx.showToast({ title: '目标进度已更新', icon: 'success' })
        this.loadData()
      }
    })
  },

  goGoals() { wx.navigateTo({ url: '/pages/goals/index' }) },
  openLesson(event) {
    const lesson = this.data.lessons.find((item) => item.id === event.currentTarget.dataset.id)
    wx.showModal({ title: lesson.title, content: `${lesson.copy}\n\n学习内容将在云端内容模块接入后持续更新。当前版本先保留行动建议：检查一项与你相关的真实账单。`, showCancel: false })
  },
  openTool(event) { wx.navigateTo({ url: `/pages/calculator/index?type=${event.currentTarget.dataset.type}` }) }
})
