const store = require('../../utils/store')
const billImport = require('../../utils/bill-import')
const xlsxImport = require('../../utils/xlsx-import')

const PAGE_SIZE = 30
const MERCHANT_RULES_KEY = 'moneyPulseMerchantRulesV1'
const LAST_IMPORT_KEY = 'moneyPulseLastBillImportV1'

Page({
  data: {
    statusBarHeight: 24,
    fileName: '',
    parsing: false,
    importing: false,
    accountOptions: [],
    accountIndex: 0,
    categoryOptions: billImport.CATEGORY_OPTIONS,
    previewRecords: [],
    previewLimit: PAGE_SIZE,
    totalCount: 0,
    selectedCount: 0,
    duplicateCount: 0,
    reviewCount: 0,
    ignoredCount: 0,
    hasMore: false,
    lastImportText: ''
  },

  onLoad() {
    const state = store.getState()
    const lastImport = wx.getStorageSync(LAST_IMPORT_KEY)
    this.importRecords = []
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      accountOptions: state.accounts.map((item) => ({ id: item.id, name: item.name })),
      lastImportText: lastImport ? `${lastImport.date} · ${lastImport.count} 笔 · ${lastImport.fileName}` : ''
    })
  },

  goBack() { wx.navigateBack() },

  chooseFile() {
    if (this.data.parsing || this.data.importing) return
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv', 'txt', 'xlsx', 'xls'],
      success: ({ tempFiles }) => {
        const file = tempFiles && tempFiles[0]
        if (!file) return
        if (Number(file.size || 0) > 20 * 1024 * 1024) {
          wx.showToast({ title: '账单文件不能超过 20MB', icon: 'none' })
          return
        }
        const fileName = file.name || '微信支付账单.csv'
        this.setData({ parsing: true, fileName })
        const extension = fileName.toLowerCase().split('.').pop()
        if (extension === 'xls') {
          this.setData({ parsing: false })
          wx.showModal({ title: '暂不支持旧版 XLS', content: '请在 Excel 中另存为 .xlsx 后重新选择。', showCancel: false })
          return
        }
        if (extension === 'xlsx') {
          this.readXlsx(file.path)
          return
        }
        this.readTextFile(file.path)
      }
    })
  },

  readTextFile(filePath) {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'utf8',
      success: ({ data }) => this.parseBill(data),
      fail: () => this.handleReadError('文件读取失败')
    })
  },

  fileText(filePath) {
    return new Promise((resolve, reject) => {
      wx.getFileSystemManager().readFile({ filePath, encoding: 'utf8', success: ({ data }) => resolve(data), fail: reject })
    })
  },

  removeDirectory(dirPath) {
    return new Promise((resolve) => {
      wx.getFileSystemManager().rmdir({ dirPath, recursive: true, success: resolve, fail: resolve })
    })
  },

  unzip(zipFilePath, targetPath) {
    return new Promise((resolve, reject) => {
      wx.getFileSystemManager().unzip({ zipFilePath, targetPath, success: resolve, fail: reject })
    })
  },

  async readXlsx(filePath) {
    const targetPath = `${wx.env.USER_DATA_PATH}/bill_xlsx_${Date.now()}`
    try {
      await this.removeDirectory(targetPath)
      await this.unzip(filePath, targetPath)
      const workbookXml = await this.fileText(`${targetPath}/xl/workbook.xml`)
      const relationshipsXml = await this.fileText(`${targetPath}/xl/_rels/workbook.xml.rels`)
      const sheetPath = xlsxImport.firstSheetPath(workbookXml, relationshipsXml)
      const sheetXml = await this.fileText(`${targetPath}/${sheetPath}`)
      let sharedXml = ''
      try { sharedXml = await this.fileText(`${targetPath}/xl/sharedStrings.xml`) } catch (error) {}
      this.parseBill(xlsxImport.worksheetToCsv(sheetXml, sharedXml))
    } catch (error) {
      this.handleReadError('Excel 文件解析失败，请确认文件未加密且格式为 .xlsx')
    } finally {
      await this.removeDirectory(targetPath)
    }
  },

  handleReadError(message) {
    this.setData({ parsing: false })
    wx.showToast({ title: message, icon: 'none' })
  },

  parseBill(text) {
    try {
      const result = billImport.analyze(text, store.getState().transactions)
      const merchantRules = wx.getStorageSync(MERCHANT_RULES_KEY) || {}
      this.importRecords = result.records.map((item, index) => {
        const learnedCategory = merchantRules[String(item.merchant || '').trim().toLowerCase()]
        const category = learnedCategory || item.category
        return {
          ...item,
          category,
          confidence: learnedCategory ? 1 : item.confidence,
          needsReview: learnedCategory ? false : item.needsReview,
          rowIndex: index,
          categoryIndex: Math.max(0, billImport.CATEGORY_OPTIONS.indexOf(category))
        }
      })
      this.setData({
        parsing: false,
        previewLimit: PAGE_SIZE,
        totalCount: this.importRecords.length,
        duplicateCount: result.duplicateCount,
        reviewCount: this.importRecords.filter((item) => item.needsReview && !item.duplicate).length,
        ignoredCount: result.ignoredCount
      })
      this.refreshPreview()
    } catch (error) {
      this.importRecords = []
      this.setData({ parsing: false, previewRecords: [], totalCount: 0, selectedCount: 0 })
      wx.showModal({ title: '无法识别账单', content: error.message || '请检查文件格式', showCancel: false })
    }
  },

  refreshPreview() {
    const previewRecords = this.importRecords.slice(0, this.data.previewLimit)
    this.setData({
      previewRecords,
      selectedCount: this.importRecords.filter((item) => item.selected && !item.duplicate).length,
      hasMore: this.importRecords.length > previewRecords.length
    })
  },

  loadMore() {
    this.setData({ previewLimit: this.data.previewLimit + PAGE_SIZE }, () => this.refreshPreview())
  },

  toggleRecord(event) {
    const record = this.importRecords[Number(event.currentTarget.dataset.index)]
    if (!record || record.duplicate) return
    record.selected = !record.selected
    this.refreshPreview()
  },

  selectAll() {
    const shouldSelect = this.data.selectedCount < this.importRecords.filter((item) => !item.duplicate).length
    this.importRecords.forEach((item) => { if (!item.duplicate) item.selected = shouldSelect })
    this.refreshPreview()
  },

  changeCategory(event) {
    const record = this.importRecords[Number(event.currentTarget.dataset.index)]
    if (!record) return
    record.category = this.data.categoryOptions[Number(event.detail.value)]
    record.categoryIndex = Number(event.detail.value)
    record.needsReview = false
    const merchantRules = wx.getStorageSync(MERCHANT_RULES_KEY) || {}
    merchantRules[String(record.merchant || '').trim().toLowerCase()] = record.category
    wx.setStorageSync(MERCHANT_RULES_KEY, merchantRules)
    this.setData({ reviewCount: this.importRecords.filter((item) => item.needsReview && !item.duplicate).length })
    this.refreshPreview()
  },

  changeAccount(event) { this.setData({ accountIndex: Number(event.detail.value) }) },

  confirmImport() {
    if (this.data.importing || !this.data.selectedCount) return
    const account = this.data.accountOptions[this.data.accountIndex]
    if (!account) {
      wx.showToast({ title: '请先创建账户', icon: 'none' })
      return
    }
    this.setData({ importing: true })
    try {
      const result = store.importTransactions(this.importRecords, account.id)
      const importedAt = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      const date = `${importedAt.getFullYear()}-${pad(importedAt.getMonth() + 1)}-${pad(importedAt.getDate())}`
      const lastImport = { date, count: result.imported, fileName: this.data.fileName }
      wx.setStorageSync(LAST_IMPORT_KEY, lastImport)
      this.setData({ lastImportText: `${date} · ${result.imported} 笔 · ${this.data.fileName}` })
      if (wx.vibrateShort) wx.vibrateShort({ type: 'medium', fail() {} })
      wx.showModal({
        title: '导入完成',
        content: `成功写入 ${result.imported} 笔记录，当前账户余额未被重复扣减。`,
        showCancel: false,
        success: () => wx.switchTab({ url: '/pages/ledger/index' })
      })
    } catch (error) {
      wx.showToast({ title: error.message || '导入失败', icon: 'none' })
    } finally {
      this.setData({ importing: false })
    }
  }
})
