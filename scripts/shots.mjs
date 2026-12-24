import { chromium } from 'playwright'

const URL = 'https://sift.saiff.cyou/'
const variants = [
  { name: 'desktop-en', w: 1440, h: 980, scale: 2, lang: 'en' },
  { name: 'desktop-ar', w: 1440, h: 980, scale: 2, lang: 'ar' },
  { name: 'mobile-en', w: 390, h: 844, scale: 3, lang: 'en' },
  { name: 'mobile-ar', w: 390, h: 844, scale: 3, lang: 'ar' }
]

const browser = await chromium.launch()
for (const v of variants) {
  let ok = false
  for (let attempt = 0; attempt < 4 && !ok; attempt++) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.scale, isMobile: v.w < 500, hasTouch: v.w < 500 })
    const page = await ctx.newPage()
    const bad = []
    page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`) })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    try {
      await page.goto(URL, { waitUntil: 'networkidle', timeout: 45000 })
      await page.evaluate(() => document.fonts.ready)
      if (v.lang === 'ar') {
        await page.getByRole('button', { name: 'التبديل للعربية' }).click({ timeout: 5000 })
        await page.waitForTimeout(400)
      }
      await page.getByRole('button', { name: /Try a sample|جرّب مثال/ }).click()
      await page.waitForTimeout(600)
      const styled = await page.evaluate(() => {
        const fam = getComputedStyle(document.body).fontFamily
        return document.styleSheets.length > 0 && (fam.includes('Space Grotesk') || fam.includes('Plex Sans'))
      })
      const outLen = await page.evaluate(() => (document.querySelector('pre.out')?.textContent ?? '').length)
      if (bad.length === 0 && styled && outLen > 20 && errors.length === 0) {
        await page.screenshot({ path: `/downloads/sift-${v.name}.png`, fullPage: v.w < 500 })
        console.log(v.name, 'ok attempt', attempt + 1, 'output chars', outLen)
        ok = true
        if (v.name === 'desktop-ar') {
          await page.getByRole('button', { name: 'الوضع' }).click({ timeout: 4000 }).catch(() => {})
          await page.waitForTimeout(500)
          await page.screenshot({ path: '/downloads/sift-dark-ar.png' })
          console.log('dark shot written')
        }
      } else {
        console.log(v.name, 'retry', attempt + 1, 'bad:', bad.slice(0, 3).join(' | '), 'styled:', styled, 'len:', outLen, 'errors:', errors.slice(0, 2).join(' | '))
        await page.waitForTimeout(2500)
      }
    } catch (e) {
      console.log(v.name, 'error attempt', attempt + 1, String(e).slice(0, 160))
      await page.waitForTimeout(2500)
    }
    await ctx.close()
  }
}
await browser.close()
