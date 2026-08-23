const store = require('../../utils/store')

Page({
  data: { statusBarHeight: 24, state: { profile: {}, privacyMode: false }, syncStatus: 'local', syncText: '仅本地' },
  onLoad() { this.setData({ statusBarHeight: getApp().globalData.statusBarHeight }) },
  onShow() { this.refreshState() },
  refreshState() {
    const syncStatus = store.getSyncStatus()
    const labels = { local: '仅本地', pending: '等待同步', syncing: '同步中', synced: '已同步', offline: '离线待同步' }
    this.setData({ state: store.getState(), syncStatus, syncText: labels[syncStatus] || '仅本地' })
  },
  back() { wx.navigateBack() },
  goAccounts() { wx.navigateTo({ url: '/pages/accounts/index' }) },
  goBudget() { wx.navigateTo({ url: '/pages/budget/index' }) },
  goGoals() { wx.navigateTo({ url: '/pages/goals/index' }) },
  togglePrivacy() { this.setData({ state: store.togglePrivacy() }) },
  async syncNow() {
    this.setData({ syncStatus: 'syncing', syncText: '同步中' })
    await store.syncCloud()
    this.refreshState()
    wx.showToast({ title: store.getSyncStatus() === 'synced' ? '同步完成' : '网络不可用，已保留本地', icon: 'none' })
  },
  showLocalNotice() {
    wx.showModal({ title: '数据与隐私', content: '账本优先保存在本机，并同步到你的微信云环境。离线时可继续记账，联网后自动重试。', showCancel: false })
  },
  resetDemo() {
    wx.showModal({
      title: '恢复示例数据',
      content: '当前本地账户和流水将被示例数据替换，是否继续？',
      success: (result) => {
        if (!result.confirm) return
        store.useDemo()
        wx.showToast({ title: '已恢复', icon: 'success' })
        this.setData({ state: store.getState() })
      }
    })
  }
})
