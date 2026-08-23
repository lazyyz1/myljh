const assert = require('assert')
const path = require('path')
const os = require('os')
const { chromium } = require('playwright')
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173'

;(async () => {
  const browser = await chromium.launch({ headless: true })
  const sizes = [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 }
  ]

  for (const size of sizes) {
    const page = await browser.newPage({ viewport: size })
    await page.goto(`${baseUrl}/money-pulse.html`, { waitUntil: 'networkidle' })
    const metrics = await page.evaluate(() => {
      const phone = document.querySelector('.demo-phone').getBoundingClientRect()
      return {
        viewport: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        phoneWidth: phone.width,
        phoneLeft: phone.left,
        phoneRight: phone.right
      }
    })
    assert.ok(metrics.scrollWidth <= metrics.viewport + 1, `${size.name} layout should not overflow horizontally`)
    assert.ok(metrics.phoneLeft >= 0 && metrics.phoneRight <= metrics.viewport + 1, `${size.name} phone demo should stay inside the viewport`)
    const revealItems = page.locator('.reveal')
    const revealCount = await revealItems.count()
    for (let index = 0; index < revealCount; index += 1) {
      await revealItems.nth(index).scrollIntoViewIfNeeded()
      await page.waitForTimeout(55)
    }
    const revealState = await page.evaluate(() => ({
      total: document.querySelectorAll('.reveal').length,
      visible: document.querySelectorAll('.reveal.visible').length
    }))
    assert.strictEqual(revealState.visible, revealState.total, `${size.name} reveal sections should appear while scrolling`)
    const screenshot = path.join(os.tmpdir(), `money-pulse-${size.name}.png`)
    await page.screenshot({ path: screenshot, fullPage: true })
    console.log(`${size.name}: ${metrics.viewport}px, phone ${Math.round(metrics.phoneWidth)}px, ${screenshot}`)
    await page.close()
  }

  await browser.close()
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
