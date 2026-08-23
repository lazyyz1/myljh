const CATEGORY_ICONS = {
  '餐饮': ['utensils', 'amber'],
  '购物': ['shopping-cart', 'rose'],
  '交通': ['bus-front', 'indigo'],
  '日用': ['house', 'blue'],
  '娱乐': ['gamepad-2', 'violet'],
  '居住': ['house', 'slate'],
  '学习': ['book-open', 'cyan'],
  '医疗': ['heart-pulse', 'red'],
  '数码': ['smartphone', 'blue'],
  '人情': ['gift', 'amber'],
  '旅行': ['plane', 'cyan'],
  '其他': ['ellipsis', 'slate'],
  '工资': ['wallet-cards', 'red'],
  '兼职': ['briefcase-business', 'blue'],
  '奖金': ['badge-dollar-sign', 'amber'],
  '理财': ['chart-no-axes-combined', 'violet'],
  '报销': ['receipt-text', 'cyan'],
  '红包': ['gift', 'red'],
  '退款': ['rotate-ccw', 'cyan'],
  '其他收入': ['circle-dollar-sign', 'slate'],
  '账户转账': ['rotate-ccw', 'blue']
}

const ACCOUNT_ICONS = {
  cash: 'wallet',
  bank: 'landmark',
  saving: 'piggy-bank',
  investment: 'chart-line',
  credit: 'credit-card'
}

function categoryMeta(name) {
  const value = CATEGORY_ICONS[name] || CATEGORY_ICONS['其他']
  return { icon: `/assets/icons/${value[0]}.svg`, tone: value[1] }
}

function accountIcon(type) {
  return `/assets/icons/${ACCOUNT_ICONS[type] || 'wallet'}.svg`
}

module.exports = { categoryMeta, accountIcon }
