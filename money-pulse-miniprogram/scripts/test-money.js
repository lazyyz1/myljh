const assert = require('assert')
const money = require('../utils/money')

assert.strictEqual(money.roundMoney(19.05), 19.1)
assert.strictEqual(money.roundMoney(-19.05), -19.1)
assert.strictEqual(money.formatMoney(1000), '1,000.0')
assert.strictEqual(money.formatMoney(12.36), '12.4')
assert.strictEqual(money.formatPlainMoney(5), '5.0')
assert.strictEqual(money.formatCompactMoney(1250), '1.3k')
assert.strictEqual(money.formatCompactMoney(0), '')

console.log('Money tests passed.')
