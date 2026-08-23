const store = require('../../utils/store')
const { formatPlainMoney } = require('../../utils/money')

Page({
  data: {
    statusBarHeight: 24,
    id: '',
    importMode: false,
    name: '',
    balance: '',
    typeIndex: 1,
    typeOptions: [
      { label: '现金', value: 'cash' },
      { label: '银行卡', value: 'bank' },
      { label: '储蓄', value: 'saving' },
      { label: '投资', value: 'investment' },
      { label: '信用与负债', value: 'credit' }
    ]
  },
  onLoad(query) {
    const importMode = query.import === '1'
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      importMode,
      name: importMode ? '当前资金' : ''
    })
    if (!query.id) return
    const state = store.getState()
    const account = state.accounts.find((item) => item.id === query.id)
    if (!account) return
    const typeIndex = this.data.typeOptions.findIndex((item) => item.value === account.type)
    this.setData({ id: account.id, name: account.name, balance: formatPlainMoney(Math.abs(account.balance)), typeIndex: Math.max(0, typeIndex) })
  },
  back() { wx.navigateBack() },
  inputField(event) { this.setData({ [event.currentTarget.dataset.field]: event.detail.value }) },
  changeType(event) { this.setData({ typeIndex: Number(event.detail.value) }) },
  save() {
    if (!this.data.name.trim()) { wx.showToast({ title: '请输入账户名称', icon: 'none' }); return }
    const type = this.data.typeOptions[this.data.typeIndex].value
    const raw = Math.abs(Number(this.data.balance || 0))
    store.upsertAccount({ id: this.data.id, name: this.data.name.trim(), type, balance: type === 'credit' ? -raw : raw })
    wx.showToast({ title: this.data.importMode ? '资金已导入' : '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 350)
  },
  remove() {
    wx.showModal({
      title: '删除账户', content: '仅无历史流水的账户可以删除。',
      success: (result) => {
        if (!result.confirm) return
        try { store.removeAccount(this.data.id); wx.navigateBack() }
        catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
      }
    })
  }
})
