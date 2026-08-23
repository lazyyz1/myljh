const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))
const errors = []

const targets = [...app.pages, 'custom-tab-bar/index']

targets.forEach((page) => {
  ['.js', '.json', '.wxml', '.wxss'].forEach((extension) => {
    const file = path.join(root, `${page}${extension}`)
    if (!fs.existsSync(file)) errors.push(`Missing file: ${file}`)
  })

  const wxmlPath = path.join(root, `${page}.wxml`)
  const jsPath = path.join(root, `${page}.js`)
  if (!fs.existsSync(wxmlPath) || !fs.existsSync(jsPath)) return

  const wxml = fs.readFileSync(wxmlPath, 'utf8')
  const javascript = fs.readFileSync(jsPath, 'utf8')
  const unsupportedTags = [...wxml.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9-]*)/g)]
    .map((match) => match[1])
    .filter((tag) => !['block', 'view', 'text', 'input', 'picker', 'canvas', 'scroll-view', 'button', 'image', 'swiper', 'swiper-item'].includes(tag))
  unsupportedTags.forEach((tag) => errors.push(`${page}: unsupported WXML tag ${tag}`))

  const stack = []
  for (const tagMatch of wxml.matchAll(/<(\/)?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g)) {
    const closing = Boolean(tagMatch[1])
    const tag = tagMatch[2]
    const selfClosing = /\/\s*>$/.test(tagMatch[0])
    if (selfClosing) continue
    if (!closing) stack.push(tag)
    else if (stack.pop() !== tag) errors.push(`${page}: unbalanced WXML tag ${tag}`)
  }
  if (stack.length) errors.push(`${page}: unclosed WXML tag ${stack[stack.length - 1]}`)
  const bindings = wxml.matchAll(/bind(?:tap|input|change|confirm)="([A-Za-z0-9_]+)"/g)
  for (const binding of bindings) {
    const methodPattern = new RegExp(`\\b${binding[1]}\\s*\\(`)
    if (!methodPattern.test(javascript)) errors.push(`${page}: missing event method ${binding[1]}`)
  }
})

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}

console.log(`Validation passed: ${app.pages.length} pages and custom tab bar registered.`)
