const STORAGE_KEY = 'moneyPulseStateV1'
const CLOUD_FUNCTION = 'stateSync'
const { roundMoney } = require('./money')

let cloudEnabled = false
let syncTimer = null
let syncStatus = 'local'

const pad = (value) => String(value).padStart(2, '0')

function normalizeStateMoney(state) {
  let changed = false
  if (Object.prototype.hasOwnProperty.call(state, 'onboarded')) {
    delete state.onboarded
    changed = true
  }
  if (state.profile && Object.prototype.hasOwnProperty.call(state.profile, 'goal')) {
    delete state.profile.goal
    changed = true
  }
  const normalize = (target, key) => {
    if (!target) return
    const value = roundMoney(target[key])
    if (target[key] !== value) {
      target[key] = value
      changed = true
    }
  }
  ;(state.accounts || []).forEach((item) => normalize(item, 'balance'))
  ;(state.transactions || []).forEach((item) => normalize(item, 'amount'))
  normalize(state.budget, 'amount')
  ;(state.goals || []).forEach((item) => {
    normalize(item, 'target')
    normalize(item, 'current')
  })
  return changed
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function offsetDate(days) {
  const value = new Date()
  value.setHours(12, 0, 0, 0)
  value.setDate(value.getDate() + days)
  return dateKey(value)
}

function createEmptyState() {
  return {
    version: 1,
    updatedAt: Date.now(),
    privacyMode: false,
    profile: { nickname: '新用户' },
    accounts: [{ id: 'wechat', name: '微信零钱', type: 'cash', balance: 0 }],
    transactions: [],
    budget: { amount: 5000 },
    goals: [],
    tasks: [
      { id: 'record', title: '完成今天的记账', done: false },
      { id: 'budget', title: '检查本月预算进度', done: false },
      { id: 'lesson', title: '学习：应急金应该存多少', done: false }
    ]
  }
}

function createDemoState() {
  return {
    version: 1,
    updatedAt: Date.now(),
    privacyMode: false,
    profile: { nickname: '小脉' },
    accounts: [
      { id: 'wechat', name: '微信零钱', type: 'cash', balance: 1280.5 },
      { id: 'bank', name: '工资银行卡', type: 'bank', balance: 16500 },
      { id: 'saving', name: '储蓄账户', type: 'saving', balance: 12000 },
      { id: 'fund', name: '基金账户', type: 'investment', balance: 8420 },
      { id: 'credit', name: '信用卡', type: 'credit', balance: -5520 }
    ],
    transactions: [
      { id: 't1', type: 'expense', amount: 32, category: '餐饮', accountId: 'wechat', note: '午餐', date: offsetDate(0), time: '12:36' },
      { id: 't2', type: 'expense', amount: 4, category: '交通', accountId: 'wechat', note: '地铁', date: offsetDate(-1), time: '08:42' },
      { id: 't3', type: 'expense', amount: 116, category: '购物', accountId: 'credit', note: '生活用品', date: offsetDate(-1), time: '20:18' },
      { id: 't4', type: 'income', amount: 8500, category: '工资', accountId: 'bank', note: '本月工资', date: offsetDate(-3), time: '09:10' },
      { id: 't5', type: 'expense', amount: 720, category: '居住', accountId: 'bank', note: '房租与水电', date: offsetDate(-5), time: '18:20' },
      { id: 't6', type: 'expense', amount: 399, category: '数码', accountId: 'credit', note: '配件', date: offsetDate(-6), time: '21:05', anomaly: true },
      { id: 't7', type: 'income', amount: 320, category: '兼职', accountId: 'wechat', note: '设计稿', date: offsetDate(-8), time: '15:30' },
      { id: 't8', type: 'expense', amount: 168, category: '餐饮', accountId: 'wechat', note: '聚餐', date: offsetDate(-9), time: '19:42' },
      { id: 't9', type: 'expense', amount: 86, category: '娱乐', accountId: 'wechat', note: '电影', date: offsetDate(-11), time: '20:10' }
    ],
    budget: { amount: 4200 },
    goals: [
      { id: 'g1', name: '建立应急金', target: 10000, current: 6800, deadline: offsetDate(75), accountId: 'saving' }
    ],
    tasks: [
      { id: 'record', title: '完成今天的记账', done: true },
      { id: 'anomaly', title: '检查一笔异常消费', done: false },
      { id: 'lesson', title: '学习：信用卡分期真实成本', done: false }
    ]
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function ensureState() {
  const state = wx.getStorageSync(STORAGE_KEY)
  if (!state || state.version !== 1) {
    wx.setStorageSync(STORAGE_KEY, createEmptyState())
  } else {
    let changed = false
    if (!state.updatedAt) {
      state.updatedAt = Date.now()
      changed = true
    }
    if (normalizeStateMoney(state)) changed = true
    if (changed) wx.setStorageSync(STORAGE_KEY, state)
  }
}

function getState() {
  ensureState()
  return clone(wx.getStorageSync(STORAGE_KEY))
}

function saveState(state, options = {}) {
  normalizeStateMoney(state)
  if (!options.preserveTimestamp) state.updatedAt = Date.now()
  wx.setStorageSync(STORAGE_KEY, clone(state))
  if (!options.skipCloud) queueCloudSync()
  return state
}

function enableCloudSync() {
  cloudEnabled = true
  syncStatus = 'pending'
}

function getSyncStatus() { return syncStatus }

function queueCloudSync() {
  if (!cloudEnabled || !wx.cloud) return
  syncStatus = 'pending'
  clearTimeout(syncTimer)
  syncTimer = setTimeout(() => syncCloud(), 500)
}

async function syncCloud(force = false) {
  if (!cloudEnabled || !wx.cloud) return getState()
  clearTimeout(syncTimer)
  syncStatus = 'syncing'
  const local = getState()
  try {
    const response = await wx.cloud.callFunction({
      name: CLOUD_FUNCTION,
      data: { state: local, clientUpdatedAt: Number(local.updatedAt || 0), force }
    })
    const result = response.result || {}
    if (result.state && Number(result.clientUpdatedAt || 0) > Number(local.updatedAt || 0)) {
      normalizeStateMoney(result.state)
      wx.setStorageSync(STORAGE_KEY, clone(result.state))
      syncStatus = 'synced'
      return clone(result.state)
    }
    syncStatus = 'synced'
    return local
  } catch (error) {
    syncStatus = 'offline'
    return local
  }
}

function useDemo() {
  return saveState(createDemoState())
}

function accountName(state, id) {
  const account = state.accounts.find((item) => item.id === id)
  return account ? account.name : '未知账户'
}

function addTransaction(payload) {
  const state = getState()
  const amount = Math.abs(roundMoney(payload.amount))
  if (!amount) throw new Error('请输入金额')

  const transaction = {
    id: `t${Date.now()}`,
    type: payload.type,
    amount,
    category: payload.category || (payload.type === 'income' ? '其他收入' : '其他'),
    accountId: payload.accountId,
    toAccountId: payload.toAccountId || '',
    note: payload.note || '',
    date: payload.date || dateKey(new Date()),
    time: payload.time || `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`
  }

  const account = state.accounts.find((item) => item.id === transaction.accountId)
  if (!account) throw new Error('请选择账户')

  if (transaction.type === 'expense') account.balance -= amount
  if (transaction.type === 'income') account.balance += amount
  if (transaction.type === 'transfer') {
    const target = state.accounts.find((item) => item.id === transaction.toAccountId)
    if (!target || target.id === account.id) throw new Error('请选择不同的转入账户')
    account.balance -= amount
    target.balance += amount
  }

  state.transactions.unshift(transaction)
  const recordTask = state.tasks.find((item) => item.id === 'record')
  if (recordTask && transaction.date === dateKey(new Date())) recordTask.done = true
  return saveState(state)
}

function deleteTransaction(id) {
  const state = getState()
  const transaction = state.transactions.find((item) => item.id === id)
  if (!transaction) return state
  const account = state.accounts.find((item) => item.id === transaction.accountId)
  if (account && transaction.affectsBalance !== false) {
    if (transaction.type === 'expense') account.balance += transaction.amount
    if (transaction.type === 'income') account.balance -= transaction.amount
    if (transaction.type === 'transfer') {
      const target = state.accounts.find((item) => item.id === transaction.toAccountId)
      account.balance += transaction.amount
      if (target) target.balance -= transaction.amount
    }
  }
  state.transactions = state.transactions.filter((item) => item.id !== id)
  return saveState(state)
}

function updateTransaction(id, payload) {
  const state = getState()
  const current = state.transactions.find((item) => item.id === id)
  if (!current) throw new Error('记录不存在')
  const source = state.accounts.find((item) => item.id === current.accountId)
  if (source && current.affectsBalance !== false) {
    if (current.type === 'expense') source.balance += current.amount
    if (current.type === 'income') source.balance -= current.amount
    if (current.type === 'transfer') {
      const target = state.accounts.find((item) => item.id === current.toAccountId)
      source.balance += current.amount
      if (target) target.balance -= current.amount
    }
  }

  const amount = Math.abs(roundMoney(payload.amount))
  if (!amount) throw new Error('请输入金额')
  const transaction = {
    ...current,
    type: payload.type,
    amount,
    category: payload.category,
    accountId: payload.accountId,
    toAccountId: payload.toAccountId || '',
    note: payload.note || '',
    date: payload.date || current.date,
    time: payload.time || current.time
  }
  const account = state.accounts.find((item) => item.id === transaction.accountId)
  if (!account) throw new Error('请选择账户')
  if (transaction.affectsBalance !== false && transaction.type === 'expense') account.balance -= amount
  if (transaction.affectsBalance !== false && transaction.type === 'income') account.balance += amount
  if (transaction.affectsBalance !== false && transaction.type === 'transfer') {
    const target = state.accounts.find((item) => item.id === transaction.toAccountId)
    if (!target || target.id === account.id) throw new Error('请选择不同的转入账户')
    account.balance -= amount
    target.balance += amount
  }
  Object.assign(current, transaction)
  return saveState(state)
}

function importTransactions(records, accountId) {
  const state = getState()
  const account = state.accounts.find((item) => item.id === accountId)
  if (!account) throw new Error('请选择导入账户')
  const existingKeys = new Set(state.transactions.map((item) => item.importKey).filter(Boolean))
  let imported = 0
  records.forEach((record, index) => {
    if (!record.selected || record.duplicate || existingKeys.has(record.importKey)) return
    state.transactions.push({
      id: `wi${Date.now()}_${index}`,
      type: record.type,
      amount: Math.abs(roundMoney(record.amount)),
      category: record.category,
      accountId,
      toAccountId: '',
      note: record.description || record.merchant,
      merchant: record.merchant,
      date: record.date,
      time: record.time || '00:00',
      source: 'wechat_bill',
      importKey: record.importKey,
      paymentMethod: record.paymentMethod || '',
      tradeNo: record.tradeNo || '',
      affectsBalance: false
    })
    existingKeys.add(record.importKey)
    imported += 1
  })
  state.transactions.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
  saveState(state)
  return { state, imported }
}

function upsertAccount(payload) {
  const state = getState()
  if (payload.id) {
    const target = state.accounts.find((item) => item.id === payload.id)
    if (target) Object.assign(target, payload, { balance: roundMoney(payload.balance) })
  } else {
    state.accounts.push({
      id: `a${Date.now()}`,
      name: payload.name,
      type: payload.type || 'bank',
      balance: roundMoney(payload.balance)
    })
  }
  return saveState(state)
}

function removeAccount(id) {
  const state = getState()
  const used = state.transactions.some((item) => item.accountId === id || item.toAccountId === id)
  if (used) throw new Error('该账户已有流水，暂不能删除')
  state.accounts = state.accounts.filter((item) => item.id !== id)
  return saveState(state)
}

function setBudget(amount) {
  const state = getState()
  state.budget.amount = Math.max(0, roundMoney(amount))
  return saveState(state)
}

function toggleTask(id) {
  const state = getState()
  const task = state.tasks.find((item) => item.id === id)
  if (task) task.done = !task.done
  return saveState(state)
}

function updateGoal(id, amount) {
  const state = getState()
  const goal = state.goals.find((item) => item.id === id)
  if (goal) goal.current = Math.min(goal.target, Math.max(0, roundMoney(goal.current + Number(amount || 0))))
  return saveState(state)
}

function addGoal(payload) {
  const state = getState()
  state.goals.push({
    id: `g${Date.now()}`,
    name: payload.name,
    target: roundMoney(payload.target),
    current: roundMoney(payload.current),
    deadline: payload.deadline || offsetDate(90),
    accountId: payload.accountId || ''
  })
  return saveState(state)
}

function togglePrivacy() {
  const state = getState()
  state.privacyMode = !state.privacyMode
  return saveState(state)
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function summarize(state = getState(), selectedMonth = monthKey()) {
  const monthTransactions = state.transactions.filter((item) => item.date.startsWith(selectedMonth))
  const now = new Date()
  const today = dateKey(now)
  const netWorth = state.accounts.reduce((sum, item) => sum + Number(item.balance || 0), 0)
  const income = monthTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
  const expense = monthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
  const todayTransactions = state.transactions.filter((item) => item.date === today)
  const todayIncome = todayTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
  const todayExpense = todayTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const elapsed = Math.max(1, now.getDate())
  const budgetAmount = Number(state.budget.amount || 0)
  const currentMonth = monthKey(now)
  const remainingDays = selectedMonth === currentMonth ? Math.max(0, daysInMonth - elapsed) : 0
  const recentDays = Math.min(7, elapsed)
  let recentExpense = 0
  for (let index = 0; index < recentDays; index += 1) {
    const key = offsetDate(-index)
    recentExpense += monthTransactions
      .filter((item) => item.type === 'expense' && item.date === key)
      .reduce((sum, item) => sum + item.amount, 0)
  }
  const monthDailyExpense = expense / elapsed
  const recentDailyExpense = recentExpense / recentDays
  const adjustedRecentDaily = monthDailyExpense
    ? Math.min(monthDailyExpense * 1.8, Math.max(monthDailyExpense * 0.4, recentDailyExpense))
    : 0
  const behaviorDailyExpense = monthDailyExpense * 0.7 + adjustedRecentDaily * 0.3
  const budgetDailyExpense = budgetAmount / daysInMonth
  const historyWeight = Math.min(1, elapsed / 14)
  const forecastDailyExpense = selectedMonth === currentMonth
    ? behaviorDailyExpense * historyWeight + (budgetAmount ? budgetDailyExpense : monthDailyExpense) * (1 - historyWeight)
    : 0
  const forecastExpense = selectedMonth === currentMonth
    ? expense + forecastDailyExpense * remainingDays
    : expense
  const forecast = selectedMonth > currentMonth ? 0 : roundMoney(income - forecastExpense)
  const budgetRate = budgetAmount ? expense / budgetAmount : 0
  const remainingBudgetDays = Math.max(1, daysInMonth - elapsed + 1)
  const dailyAvailable = Math.max(0, budgetAmount - expense) / remainingBudgetDays
  const savingsRate = income ? Math.max(0, (income - expense) / income) : 0
  const healthScore = Math.max(35, Math.min(96, Math.round(62 + savingsRate * 28 - Math.max(0, budgetRate - 0.85) * 30)))

  return {
    netWorth,
    income,
    expense,
    balance: income - expense,
    todayIncome,
    todayExpense,
    todayChange: todayIncome - todayExpense,
    forecast,
    forecastExpense: roundMoney(forecastExpense),
    forecastDailyExpense: roundMoney(forecastDailyExpense),
    budgetAmount,
    budgetRate,
    dailyAvailable,
    healthScore,
    monthTransactions
  }
}

function categoryBreakdown(state = getState(), selectedMonth = monthKey()) {
  const values = {}
  state.transactions
    .filter((item) => item.type === 'expense' && item.date.startsWith(selectedMonth))
    .forEach((item) => { values[item.category] = (values[item.category] || 0) + item.amount })
  return Object.keys(values)
    .map((name) => ({ name, amount: values[name] }))
    .sort((a, b) => b.amount - a.amount)
}

function trend(state = getState(), days = 14) {
  const result = []
  const changes = {}
  state.transactions.forEach((item) => {
    if (item.type === 'transfer') return
    const delta = item.type === 'income' ? item.amount : -item.amount
    changes[item.date] = (changes[item.date] || 0) + delta
  })
  const netWorth = state.accounts.reduce((sum, item) => sum + Number(item.balance || 0), 0)
  const dates = []
  for (let index = days - 1; index >= 0; index -= 1) dates.push(offsetDate(-index))
  const periodChange = dates.reduce((sum, key) => sum + (changes[key] || 0), 0)
  let running = netWorth - periodChange
  dates.forEach((key) => {
    running += changes[key] || 0
    result.push({ date: key, value: running, change: changes[key] || 0 })
  })
  return result
}

function transactionDelta(item) {
  if (item.type === 'income') return Number(item.amount || 0)
  if (item.type === 'expense') return -Number(item.amount || 0)
  return 0
}

function marketSeries(state = getState(), mode = 'minute') {
  const netWorth = state.accounts.reduce((sum, item) => sum + Number(item.balance || 0), 0)
  const transactions = state.transactions.filter((item) => item.type !== 'transfer')

  if (mode === 'minute') {
    const today = dateKey(new Date())
    const items = transactions
      .filter((item) => item.date === today)
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
    const opening = netWorth - items.reduce((sum, item) => sum + transactionDelta(item), 0)
    let running = opening
    const points = [{ label: '00:00', value: opening }]
    items.forEach((item) => {
      running += transactionDelta(item)
      points.push({ label: item.time || '00:00', value: running })
    })
    const now = new Date()
    const nowLabel = `${pad(now.getHours())}:${pad(now.getMinutes())}`
    if (points[points.length - 1].label !== nowLabel) points.push({ label: nowLabel, value: running })
    return { type: 'line', mode, points, opening, latest: running, change: running - opening }
  }

  const count = mode === 'day' ? 24 : 12
  const keys = []
  if (mode === 'day') {
    for (let index = count - 1; index >= 0; index -= 1) keys.push(offsetDate(-index))
  } else {
    const now = new Date()
    for (let index = count - 1; index >= 0; index -= 1) {
      const value = new Date(now.getFullYear(), now.getMonth() - index, 1)
      keys.push(monthKey(value))
    }
  }

  const itemsByKey = {}
  keys.forEach((key) => { itemsByKey[key] = [] })
  transactions.forEach((item) => {
    const key = mode === 'day' ? item.date : item.date.slice(0, 7)
    if (itemsByKey[key]) itemsByKey[key].push(item)
  })
  Object.keys(itemsByKey).forEach((key) => {
    itemsByKey[key].sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`))
  })
  const periodChange = keys.reduce((sum, key) => sum + itemsByKey[key].reduce((value, item) => value + transactionDelta(item), 0), 0)
  let running = netWorth - periodChange
  const candles = keys.map((key) => {
    const open = running
    let high = open
    let low = open
    itemsByKey[key].forEach((item) => {
      running += transactionDelta(item)
      high = Math.max(high, running)
      low = Math.min(low, running)
    })
    return {
      key,
      label: mode === 'day' ? key.slice(5).replace('-', '/') : key.slice(2),
      open,
      high,
      low,
      close: running,
      change: running - open
    }
  })
  return {
    type: 'candle',
    mode,
    candles,
    opening: candles.length ? candles[0].open : netWorth,
    latest: running,
    change: candles.length ? running - candles[0].open : 0
  }
}

module.exports = {
  STORAGE_KEY,
  roundMoney,
  dateKey,
  monthKey,
  ensureState,
  getState,
  saveState,
  enableCloudSync,
  getSyncStatus,
  syncCloud,
  useDemo,
  accountName,
  addTransaction,
  deleteTransaction,
  updateTransaction,
  importTransactions,
  upsertAccount,
  removeAccount,
  setBudget,
  toggleTask,
  updateGoal,
  addGoal,
  togglePrivacy,
  summarize,
  categoryBreakdown,
  trend,
  marketSeries
}
