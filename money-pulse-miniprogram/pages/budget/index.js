const store = require('../../utils/store')
const { formatMoney: money, formatPlainMoney } = require('../../utils/money')

Page({
  data: { statusBarHeight: 24, amount: '', expense: '0.0', remaining: '0.0', percent: 0, todayExpense: '0.0' },
  onLoad() { this.setData({ statusBarHeight: getApp().globalData.statusBarHeight }) },
  onShow() {
    const state = store.getState()
    const summary = store.summarize(state)
    this.setData({ amount: state.budget.amount ? formatPlainMoney(state.budget.amount) : '', expense: money(summary.expense), remaining: money(Math.max(0, summary.budgetAmount - summary.expense)), percent: Math.min(100, Math.round(summary.budgetRate * 100)), todayExpense: money(summary.todayExpense) })
  },
  back() { wx.navigateBack() },
  inputAmount(event) { this.setData({ amount: event.detail.value }) },
  save() { store.setBudget(this.data.amount); wx.showToast({ title: '预算已更新', icon: 'success' }); setTimeout(() => wx.navigateBack(), 350) }
})
