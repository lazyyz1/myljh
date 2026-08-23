const store = require('../../utils/store')
const icons = require('../../utils/icons')
const { formatMoney: money } = require('../../utils/money')

const typeNames = {
  cash: '现金', bank: '银行卡', saving: '储蓄', investment: '投资', credit: '负债'
}

Page({
  data: { statusBarHeight: 24, accounts: [], assets: '0.0', liabilities: '0.0', netWorth: '0.0', privacyMode: false },
  onLoad() { this.setData({ statusBarHeight: getApp().globalData.statusBarHeight }) },
  onShow() {
    const state = store.getState()
    const assets = state.accounts.filter((item) => item.balance >= 0).reduce((sum, item) => sum + item.balance, 0)
    const liabilities = Math.abs(state.accounts.filter((item) => item.balance < 0).reduce((sum, item) => sum + item.balance, 0))
    this.setData({
      privacyMode: state.privacyMode,
      assets: money(assets),
      liabilities: money(liabilities),
      netWorth: money(assets - liabilities),
      accounts: state.accounts.map((item) => ({
        ...item,
        icon: icons.accountIcon(item.type),
        typeName: typeNames[item.type] || '账户',
        balanceText: money(Math.abs(item.balance))
      }))
    })
  },
  back() { wx.navigateBack() },
  addAccount() { wx.navigateTo({ url: '/pages/account-edit/index' }) },
  editAccount(event) { wx.navigateTo({ url: `/pages/account-edit/index?id=${event.currentTarget.dataset.id}` }) }
})
