Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/home/index', text: '总览', icon: '/assets/icons/house.svg' },
      { pagePath: '/pages/ledger/index', text: '账本', icon: '/assets/icons/notebook-tabs.svg' },
      { pagePath: '/pages/add/index', text: '记一笔', icon: '/assets/icons/plus.svg' },
      { pagePath: '/pages/insights/index', text: '洞察', icon: '/assets/icons/chart-no-axes-combined.svg' },
      { pagePath: '/pages/growth/index', text: '成长', icon: '/assets/icons/target.svg' }
    ]
  },
  methods: {
    switchTab(event) {
      const { path, index } = event.currentTarget.dataset
      if (index === this.data.selected) return
      wx.switchTab({ url: path })
    }
  }
})
