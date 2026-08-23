const CATEGORY_OPTIONS = [
  '餐饮', '购物', '交通', '日用', '娱乐', '居住', '学习', '医疗',
  '数码', '人情', '旅行', '工资', '兼职', '奖金', '理财', '报销',
  '红包', '退款', '其他收入', '其他'
]

const RULES = [
  { category: '餐饮', words: ['美团', '饿了么', '餐厅', '饭店', '咖啡', '奶茶', '外卖', '肯德基', '麦当劳', '瑞幸', '星巴克'] },
  { category: '交通', words: ['滴滴', '地铁', '公交', '铁路', '12306', '出租车', '加油', '停车', '高速', '航空'] },
  { category: '购物', words: ['淘宝', '天猫', '京东', '拼多多', '唯品会', '商城', '商场'] },
  { category: '日用', words: ['便利店', '超市', '盒马', '永辉', '沃尔玛', '生活用品'] },
  { category: '娱乐', words: ['腾讯视频', '爱奇艺', '网易云', '游戏', '电影', '影院', 'ktv'] },
  { category: '居住', words: ['房租', '物业', '水费', '电费', '燃气', '供暖', '宽带'] },
  { category: '学习', words: ['课程', '教育', '书店', '图书', '培训', '考试'] },
  { category: '医疗', words: ['医院', '诊所', '药房', '药店', '医疗'] },
  { category: '数码', words: ['apple', '苹果', '华为', '小米', '数码', '电子'] },
  { category: '旅行', words: ['酒店', '携程', '飞猪', '民宿', '景区', '旅行'] },
  { category: '人情', words: ['红包', '转账', '礼金'] }
]

const INCOME_RULES = [
  { category: '工资', words: ['工资', '薪资'] },
  { category: '兼职', words: ['兼职', '稿费', '劳务'] },
  { category: '奖金', words: ['奖金', '奖励'] },
  { category: '理财', words: ['理财', '收益', '利息'] },
  { category: '报销', words: ['报销'] },
  { category: '红包', words: ['红包'] },
  { category: '退款', words: ['退款', '退回'] }
]

function parseRows(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const input = String(text || '').replace(/^\uFEFF/, '')
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell.trim())
      cell = ''
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, '').trim())
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, '').trim())
    rows.push(row)
  }
  return rows.filter((item) => item.some(Boolean))
}

function column(headers, aliases) {
  return headers.findIndex((header) => aliases.includes(String(header).replace(/\s/g, '')))
}

function valueAt(row, index) { return index >= 0 ? String(row[index] || '').trim() : '' }

function parseAmount(value) {
  const amount = String(value || '').replace(/[¥￥,\s]/g, '').replace(/元$/, '')
  const result = Math.abs(Number(amount))
  return Number.isFinite(result) ? result : 0
}

function parseDateTime(value) {
  const normalized = String(value || '').trim().replace(/\//g, '-').replace(/年|月/g, '-').replace(/日/g, '')
  if (/^\d{5}(?:\.\d+)?$/.test(normalized)) {
    const milliseconds = Date.UTC(1899, 11, 30) + Number(normalized) * 86400000
    const date = new Date(milliseconds)
    return {
      date: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`,
      time: `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`
    }
  }
  const match = normalized.match(/(\d{4}-\d{1,2}-\d{1,2})(?:\s+(\d{1,2}:\d{2})(?::\d{2})?)?/)
  if (!match) return { date: '', time: '' }
  const parts = match[1].split('-').map((item) => String(Number(item)).padStart(2, '0'))
  return { date: `${parts[0]}-${parts[1]}-${parts[2]}`, time: match[2] || '00:00' }
}

function classify(type, text) {
  const source = String(text || '').toLowerCase()
  const rules = type === 'income' ? INCOME_RULES : RULES
  const match = rules.find((rule) => rule.words.some((word) => source.includes(word)))
  if (match) return { category: match.category, confidence: 0.94 }
  return { category: type === 'income' ? '其他收入' : '其他', confidence: 0.45 }
}

function hash(value) {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return (result >>> 0).toString(36)
}

function analyze(text, existingTransactions = []) {
  const rows = parseRows(text)
  const headerIndex = rows.findIndex((row) => row.some((item) => String(item).replace(/\s/g, '') === '交易时间'))
  if (headerIndex < 0) throw new Error('没有找到“交易时间”表头，请选择微信支付导出的 CSV 账单')
  const headers = rows[headerIndex].map((item) => String(item).replace(/\s/g, ''))
  const indexes = {
    time: column(headers, ['交易时间', '支付时间', '时间']),
    tradeType: column(headers, ['交易类型', '业务类型']),
    merchant: column(headers, ['交易对方', '商户名称', '对方名称', '收款方']),
    description: column(headers, ['商品', '商品说明', '交易说明', '备注']),
    direction: column(headers, ['收/支', '收支类型', '资金方向']),
    amount: column(headers, ['金额(元)', '金额（元）', '交易金额', '金额']),
    method: column(headers, ['支付方式', '付款方式']),
    status: column(headers, ['当前状态', '交易状态']),
    tradeNo: column(headers, ['交易单号', '微信支付单号', '订单号'])
  }
  if (indexes.time < 0 || indexes.amount < 0) throw new Error('账单缺少交易时间或金额字段')

  const existingKeys = new Set(existingTransactions.map((item) => item.importKey).filter(Boolean))
  let ignoredCount = 0
  const records = []
  rows.slice(headerIndex + 1).forEach((row) => {
    const amount = parseAmount(valueAt(row, indexes.amount))
    const dateTime = parseDateTime(valueAt(row, indexes.time))
    if (!amount || !dateTime.date) return
    const direction = valueAt(row, indexes.direction)
    const tradeType = valueAt(row, indexes.tradeType)
    if (/不计收支|中性交易/.test(direction)) {
      ignoredCount += 1
      return
    }
    const income = /收入|收款|退款|退回/.test(`${direction} ${tradeType}`)
    const type = income ? 'income' : 'expense'
    const merchant = valueAt(row, indexes.merchant) || '未知交易方'
    const description = valueAt(row, indexes.description)
    const tradeNo = valueAt(row, indexes.tradeNo)
    const prediction = classify(type, `${merchant} ${description} ${tradeType}`)
    const importKey = `wx_${hash(tradeNo || `${dateTime.date}|${dateTime.time}|${merchant}|${amount}|${type}`)}`
    records.push({
      type,
      amount,
      amountText: formatMoney(amount),
      date: dateTime.date,
      time: dateTime.time,
      merchant,
      description,
      tradeType,
      paymentMethod: valueAt(row, indexes.method),
      status: valueAt(row, indexes.status),
      tradeNo,
      category: prediction.category,
      confidence: prediction.confidence,
      needsReview: prediction.confidence < 0.8,
      importKey,
      duplicate: existingKeys.has(importKey),
      selected: !existingKeys.has(importKey)
    })
  })

  return {
    records,
    ignoredCount,
    duplicateCount: records.filter((item) => item.duplicate).length,
    reviewCount: records.filter((item) => item.needsReview && !item.duplicate).length
  }
}

module.exports = { CATEGORY_OPTIONS, analyze, classify, parseRows }
const { formatMoney } = require('./money')
