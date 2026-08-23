const assert = require('assert')

const memory = {}
global.wx = {
  getStorageSync(key) { return memory[key] },
  setStorageSync(key, value) { memory[key] = JSON.parse(JSON.stringify(value)) }
}

const store = require('../utils/store')

assert.strictEqual(store.roundMoney(19.05), 19.1, 'Money should round to one decimal place')

store.useDemo()
let state = store.getState()
const initial = store.summarize(state).netWorth
const from = state.accounts[0].id
const to = state.accounts[1].id

store.addTransaction({ type: 'expense', amount: 100, category: '测试', accountId: from })
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial - 100, 'Expense should reduce net worth')
const expenseId = state.transactions[0].id

store.deleteTransaction(expenseId)
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial, 'Deleting an expense should restore net worth')

store.addTransaction({ type: 'transfer', amount: 200, category: '账户转账', accountId: from, toAccountId: to })
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial, 'Transfer should not change net worth')

store.addTransaction({ type: 'income', amount: 300, category: '测试收入', accountId: from })
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial + 300, 'Income should increase net worth')

const incomeId = state.transactions[0].id
store.updateTransaction(incomeId, { type: 'expense', amount: 50, category: '编辑测试', accountId: from, date: store.dateKey(new Date()) })
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial - 50, 'Editing income to expense should rollback and reapply balances')
store.deleteTransaction(incomeId)
state = store.getState()
assert.strictEqual(store.summarize(state).netWorth, initial, 'Deleting edited transaction should restore net worth')

store.setBudget(6600)
assert.strictEqual(store.getState().budget.amount, 6600, 'Budget should persist')
store.setBudget(6600.06)
assert.strictEqual(store.getState().budget.amount, 6600.1, 'Budget should persist with one decimal place')

const minuteSeries = store.marketSeries(store.getState(), 'minute')
assert.strictEqual(minuteSeries.type, 'line', 'Minute mode should return a line series')
assert.ok(minuteSeries.points.length >= 2, 'Minute mode should include opening and current points')

const daySeries = store.marketSeries(store.getState(), 'day')
assert.strictEqual(daySeries.type, 'candle', 'Day mode should return candles')
assert.strictEqual(daySeries.candles.length, 24, 'Day mode should include 24 daily candles')
daySeries.candles.forEach((item) => {
  assert.ok(item.high >= Math.max(item.open, item.close), 'Candle high should include open and close')
  assert.ok(item.low <= Math.min(item.open, item.close), 'Candle low should include open and close')
})

const monthSeries = store.marketSeries(store.getState(), 'month')
assert.strictEqual(monthSeries.candles.length, 12, 'Month mode should include 12 monthly candles')

const historicalSummary = store.summarize(store.getState(), '2000-01')
assert.strictEqual(historicalSummary.forecast, historicalSummary.balance, 'Historical forecast should equal the actual monthly balance')

const balanceBeforeImport = store.summarize(store.getState()).netWorth
const imported = store.importTransactions([{
  selected: true,
  duplicate: false,
  importKey: 'wx_test_001',
  type: 'expense',
  amount: 28,
  category: '餐饮',
  merchant: '测试餐厅',
  description: '午餐',
  date: store.dateKey(new Date()),
  time: '12:00'
}], from)
assert.strictEqual(imported.imported, 1, 'Bill import should add one transaction')
assert.strictEqual(store.summarize(store.getState()).netWorth, balanceBeforeImport, 'Historical import should not change current balance')
const importedId = store.getState().transactions.find((item) => item.importKey === 'wx_test_001').id
store.deleteTransaction(importedId)
assert.strictEqual(store.summarize(store.getState()).netWorth, balanceBeforeImport, 'Deleting imported history should not change current balance')

console.log('Store tests passed.')
