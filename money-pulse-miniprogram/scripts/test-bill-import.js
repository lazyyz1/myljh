const assert = require('assert')
const billImport = require('../utils/bill-import')

const sample = `微信支付账单明细\n交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号\n2026-07-17 12:30:01,商户消费,瑞幸咖啡,拿铁,支出,¥18.00,零钱,支付成功,wx001\n2026-07-16 09:00:00,转账,某某公司,七月工资,收入,8500.00,零钱,已收钱,wx002\n2026-07-15 18:20:00,商户消费,滴滴出行,快车,支出,32.50,银行卡,支付成功,wx003\n2026-07-14 10:00:00,充值,零钱通,充值,不计收支,100.00,银行卡,已完成,wx004`

const firstPass = billImport.analyze(sample)
const result = billImport.analyze(sample, [{ importKey: firstPass.records[0].importKey }])
assert.equal(result.records.length, 3)
assert.equal(result.ignoredCount, 1)
assert.equal(result.records[0].category, '餐饮')
assert.equal(result.records[1].category, '工资')
assert.equal(result.records[2].category, '交通')
assert.equal(result.records[0].date, '2026-07-17')
assert.equal(result.records[0].amount, 18)
assert.equal(result.duplicateCount, 1)
assert.equal(result.records[0].selected, false)
assert.ok(result.records.every((item) => item.importKey.startsWith('wx_')))
console.log('Bill import tests passed.')
