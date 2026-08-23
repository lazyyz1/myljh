const store = require('./utils/store')

const CLOUD_ENV = 'cloud1-d7gnmm8df227bf7e7'

App({
  globalData: {
    statusBarHeight: 24,
    cloudEnabled: false,
    syncPromise: null
  },

  onLaunch() {
    store.ensureState()
    if (wx.cloud) {
      wx.cloud.init({ env: CLOUD_ENV, traceUser: true })
      this.globalData.cloudEnabled = true
      store.enableCloudSync()
      this.globalData.syncPromise = store.syncCloud()
    }
    try {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      this.globalData.statusBarHeight = info.statusBarHeight || 24
    } catch (error) {
      this.globalData.statusBarHeight = 24
    }
  }
})
