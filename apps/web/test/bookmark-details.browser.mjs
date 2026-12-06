// Real dashboard and drawer, with isolated API fixtures; no account or live writes.
import { chromium, webkit, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { apiBookmark, bookmarks, cabinetResponse, folder } from './fixtures/cabinet-data.mjs'

const origin = process.env.WEB_URL || 'http://localhost:3000'
const screenshots = process.env.DETAILS_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })
const initialItem = {
  ...bookmarks[0], imageUrl: null, url: 'https://id.shp.ee/mobile-details-fixture',
  title: 'Jual European and American luggage phone case suitable for Apple iPhone',
  description: 'Beli European and American luggage phone case suitable for Apple iPhone. Cek review produk dan simpan catatan belanja di Cabinet.',
}
let checks = 0
for (const [engineName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true })
  try {
    for (const width of [320, 390, 768, 1023, 1024, 1440]) {
      const mobile = width < 1024
      const context = await browser.newContext({
        viewport: { width, height: mobile ? 844 : 960 },
        isMobile: mobile, hasTouch: mobile, colorScheme: 'light',
      })
      try {
        let item = { ...initialItem }
        const writes = []
        await context.addCookies([{ name: 'cabinet.session_token', value: 'browser-test', url: origin }])
        await context.addInitScript(() => localStorage.setItem('cabinet_view_mode', 'list'))
        await context.route('https://id.shp.ee/**', (route) => route.fulfill({
          contentType: 'text/html', body: '<h1>Website preview fixture</h1>',
        }))
        await context.route('**/v1/**', async (route) => {
          const request = route.request()
          const url = new URL(request.url())
          const headers = {
            'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true',
            'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS', 'Access-Control-Allow-Headers': '*',
          }
          const json = (body) => route.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(body) })
          if (request.method() === 'OPTIONS') return json({})
          if (url.pathname.endsWith(`/bookmarks/${item.id}`)) {
            if (request.method() === 'PATCH') {
              const data = request.postDataJSON()
              writes.push(data)
              item = { ...item, ...data, notes: data.notes ?? item.notes }
            }
            return json(apiBookmark(item))
          }
          if (url.pathname.endsWith('/bookmarks')) return json({ items: [apiBookmark(item)], totalCount: 1, nextCursor: null, hasMore: false })
          if (url.pathname.endsWith('/embeddable')) return json({ embeddable: true })
          return json(cabinetResponse(url.href))
        })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', (error) => errors.push(error.message))
        await page.goto(`${origin}/cabinet?folder=${folder.id}`)
        const openDetails = async () => {
          if (width < 768) {
            await page.getByRole('button', { name: 'Bookmark actions', exact: true }).first().click()
            await page.getByRole('button', { name: 'View details', exact: true }).click()
          } else {
            await page.getByTitle('More actions', { exact: true }).first().click()
            await page.getByRole('menuitem', { name: 'View details', exact: true }).click()
          }
        }
        await openDetails()
        const inspector = page.getByLabel('Bookmark inspector', { exact: true })
        await expect(inspector).toBeVisible()
        await expect(inspector.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(item.title)
        await expect(page.getByRole('dialog')).toHaveCount(1)
        if (mobile) {
          await expect(page.getByRole('dialog', { name: 'Bookmark details', exact: true })).toBeVisible()
          await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0)
          await expect(page.locator('iframe')).toHaveCount(0)
          await expect(page.getByRole('button', { name: 'Close preview', exact: true })).toHaveCount(0)
          await expect(page.getByRole('button', { name: 'Close details', exact: true })).toHaveCount(0)
          await expect(page.getByText('Show saved details instead', { exact: true })).toHaveCount(0)
          expect(await inspector.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
        } else {
          await expect(page.locator('iframe')).toBeVisible()
          await expect(page.locator('[data-slot="drawer-content"]')).toHaveCount(0)
          await page.getByRole('button', { name: 'Hide details panel' }).click()
          await expect(inspector).toBeHidden()
          await expect(page.locator('iframe')).toBeVisible()
          await page.getByRole('button', { name: 'Show details panel' }).click()
          await expect(inspector).toBeVisible()
        }
        if (screenshots && [390, 1440].includes(width)) {
          await page.screenshot({ path: join(screenshots, `${engineName}-${mobile ? 'mobile-drawer-only' : 'desktop-preview-details'}.png`),
            animations: 'disabled', style: 'nextjs-portal { display: none }' })
        }
        // Closing immediately after an edit must flush the draft before leaving.
        await inspector.getByRole('textbox', { name: 'Title', exact: true }).fill('Updated mobile details')
        if (mobile) await page.keyboard.press('Escape')
        else await page.getByRole('button', { name: 'Close preview', exact: true }).click()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect.poll(() => writes.some((data) => data.title === 'Updated mobile details')).toBe(true)
        await openDetails()
        await expect(inspector.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Updated mobile details')
        await expect(page.getByRole('dialog')).toHaveCount(1)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        expect(errors).toEqual([])
        checks++
        console.log(`PASS: ${engineName} ${width}px — single details surface, close/save/reopen/Escape`)
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
}
console.log(`PASS: ${checks} browser/viewport combinations`)
