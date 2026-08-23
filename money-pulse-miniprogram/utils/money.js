function numericMoney(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number : 0
}

function roundMoney(value) {
  return Number(numericMoney(value).toFixed(1))
}

function formatMoney(value) {
  return roundMoney(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })
}

function formatPlainMoney(value) {
  return roundMoney(value).toFixed(1)
}

function formatCompactMoney(value) {
  const number = Math.abs(roundMoney(value))
  if (!number) return ''
  if (number >= 10000) return `${formatPlainMoney(number / 10000)}w`
  if (number >= 1000) return `${formatPlainMoney(number / 1000)}k`
  return formatPlainMoney(number)
}

module.exports = {
  roundMoney,
  formatMoney,
  formatPlainMoney,
  formatCompactMoney
}
