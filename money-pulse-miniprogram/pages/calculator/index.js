const { formatMoney: money } = require('../../utils/money')

const configs = {
  mortgage: { title: '房贷计算器', subtitle: '等额本息估算', fields: [{ key: 'amount', label: '贷款金额（万元）', value: '100' }, { key: 'years', label: '贷款年限', value: '30' }, { key: 'rate', label: '年利率（%）', value: '3.25' }] },
  compound: { title: '复利计算器', subtitle: '估算长期积累结果', fields: [{ key: 'principal', label: '初始金额', value: '10000' }, { key: 'monthly', label: '每月投入', value: '1000' }, { key: 'rate', label: '年化假设（%）', value: '3' }, { key: 'years', label: '持续年数', value: '5' }] },
  emergency: { title: '应急金计算器', subtitle: '覆盖必要生活支出', fields: [{ key: 'monthly', label: '每月必要支出', value: '3000' }, { key: 'months', label: '覆盖月数', value: '6' }] },
  salary: { title: '工资分配方案', subtitle: '生成可调整的分配参考', fields: [{ key: 'income', label: '每月到手收入', value: '8000' }] },
  savings: { title: '储蓄目标计划', subtitle: '计算每月需要存多少', fields: [{ key: 'target', label: '目标金额', value: '20000' }, { key: 'current', label: '已有金额', value: '5000' }, { key: 'months', label: '计划月数', value: '12' }] },
  repayment: { title: '还款计划计算', subtitle: '估算清偿时间与利息', fields: [{ key: 'debt', label: '当前欠款', value: '10000' }, { key: 'rate', label: '年利率（%）', value: '12' }, { key: 'payment', label: '每月还款', value: '1000' }] }
}

Page({
  data: { statusBarHeight: 24, type: 'emergency', config: {}, values: {}, results: [] },
  onLoad(query) {
    const type = configs[query.type] ? query.type : 'emergency'
    const config = configs[type]
    const values = {}
    config.fields.forEach((field) => { values[field.key] = field.value })
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight, type, config, values })
    this.calculate()
  },
  back() { wx.navigateBack() },
  inputField(event) {
    const values = { ...this.data.values, [event.currentTarget.dataset.key]: event.detail.value }
    this.setData({ values })
  },
  calculate() {
    const value = (key) => Number(this.data.values[key] || 0)
    let results = []
    if (this.data.type === 'mortgage') {
      const principal = value('amount') * 10000
      const months = value('years') * 12
      const rate = value('rate') / 100 / 12
      const payment = rate ? principal * rate * Math.pow(1 + rate, months) / (Math.pow(1 + rate, months) - 1) : principal / months
      results = [{ label: '每月还款', value: `¥${money(payment)}` }, { label: '总利息', value: `¥${money(payment * months - principal)}` }]
    }
    if (this.data.type === 'compound') {
      const months = value('years') * 12
      const rate = value('rate') / 100 / 12
      let total = value('principal')
      for (let index = 0; index < months; index += 1) total = total * (1 + rate) + value('monthly')
      results = [{ label: '预计最终金额', value: `¥${money(total)}` }, { label: '累计投入本金', value: `¥${money(value('principal') + value('monthly') * months)}` }]
    }
    if (this.data.type === 'emergency') results = [{ label: '建议应急金', value: `¥${money(value('monthly') * value('months'))}` }, { label: '覆盖时间', value: `${value('months')} 个月` }]
    if (this.data.type === 'salary') results = [{ label: '必要支出 50%', value: `¥${money(value('income') * 0.5)}` }, { label: '弹性消费 30%', value: `¥${money(value('income') * 0.3)}` }, { label: '储蓄目标 20%', value: `¥${money(value('income') * 0.2)}` }]
    if (this.data.type === 'savings') results = [{ label: '每月需要存入', value: `¥${money(Math.max(0, value('target') - value('current')) / Math.max(1, value('months')))}` }, { label: '还需积累', value: `¥${money(Math.max(0, value('target') - value('current')))}` }]
    if (this.data.type === 'repayment') {
      let debt = value('debt'); const rate = value('rate') / 100 / 12; const payment = value('payment'); let months = 0; let interest = 0
      while (debt > 0 && months < 600 && payment > debt * rate) { const fee = debt * rate; interest += fee; debt = Math.max(0, debt + fee - payment); months += 1 }
      results = payment <= value('debt') * rate ? [{ label: '当前方案', value: '月供不足以覆盖利息' }] : [{ label: '预计还清时间', value: `${months} 个月` }, { label: '预计总利息', value: `¥${money(interest)}` }]
    }
    this.setData({ results })
  }
})
