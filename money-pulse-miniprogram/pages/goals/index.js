const store = require('../../utils/store')
const { formatMoney: money } = require('../../utils/money')

Page({
  data: { statusBarHeight: 24, goals: [], showForm: false, name: '', target: '', current: '', deadline: '' },
  onLoad() {
    const deadline = new Date(); deadline.setMonth(deadline.getMonth() + 3)
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight, deadline: store.dateKey(deadline) })
  },
  onShow() { this.loadData() },
  loadData() {
    const state = store.getState()
    this.setData({ goals: state.goals.map((item) => ({ ...item, targetText: money(item.target), currentText: money(item.current), rate: item.target ? Math.min(100, Math.round(item.current / item.target * 100)) : 0 })) })
  },
  back() { wx.navigateBack() },
  toggleForm() { this.setData({ showForm: !this.data.showForm }) },
  inputField(event) { this.setData({ [event.currentTarget.dataset.field]: event.detail.value }) },
  changeDate(event) { this.setData({ deadline: event.detail.value }) },
  save() {
    if (!this.data.name.trim() || !Number(this.data.target)) { wx.showToast({ title: '请填写目标名称和金额', icon: 'none' }); return }
    store.addGoal({ name: this.data.name.trim(), target: this.data.target, current: this.data.current, deadline: this.data.deadline })
    this.setData({ showForm: false, name: '', target: '', current: '' })
    this.loadData()
    wx.showToast({ title: '目标已创建', icon: 'success' })
  },
  deposit(event) {
    const id = event.currentTarget.dataset.id
    wx.showActionSheet({ itemList: ['存入 ¥100', '存入 ¥500', '存入 ¥1,000'], success: (result) => { store.updateGoal(id, [100, 500, 1000][result.tapIndex]); this.loadData() } })
  }
})
