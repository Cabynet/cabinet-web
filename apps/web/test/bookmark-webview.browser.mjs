// Read-only API fixtures; exercises the real preview component without an account.
import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { apiBookmark, bookmarks, folder, cabinetResponse } from './fixtures/cabinet-data.mjs'

const origin = process.env.WEB_URL || 'http://localhost:3000'
const screenshots = process.env.PREVIEW_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })
const youtube = {
  ...bookmarks[0],
  title: 'Solo Trip ke Kota Paling Bahaya di Dunia 🇨🇴',
  url: 'https://www.youtube.com/watch?v=dVFiXhUKXmI',
}
const saveScreenshot = (page, name) => screenshots && page.screenshot({
  path: join(screenshots, name), animations: 'disabled', style: 'nextjs-portal { display: none }',
})
const browser = await chromium.launch({ headless: true })
try {
  for (const mode of ['ready', 'blank', 'silent', 'crash', 'youtube']) {
    const mobileVideo = mode === 'youtube'
    const item = mobileVideo ? youtube : bookmarks[0]
    const context = await browser.newContext({
      viewport: mobileVideo ? { width: 449, height: 800 } : { width: 1440, height: 960 },
      colorScheme: mobileVideo ? 'dark' : 'light',
    })
    await context.addCookies([{ name: 'cabinet.session_token', value: 'browser-test', url: origin }])
    await context.addInitScript(() => { if (window === window.top) localStorage.setItem('cabinet_view_mode', 'moodboard') })
    if (mobileVideo) {
      await context.route('https://www.youtube.com/embed/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<body style="background:#181818;color:white"><p>Video player fixture</p></body>' }))
    }
    await context.route('**/v1/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/proxy-image/sign')) {
        const { urls, kind } = route.request().postDataJSON()
        const path = kind === 'page' ? 'proxy-page' : 'proxy-image'
        return route.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' }, body: JSON.stringify({ items: urls.map((u) => ({ url: u, signedUrl: `/v1/bookmarks/${path}?url=${encodeURIComponent(u)}&sig=test` })) }) })
      }
      if (url.pathname.endsWith('/proxy-page')) {
        const message = mode === 'ready' ? 'cabinet-preview-ready' : 'cabinet-preview-error'
        // crash: the page renders, is confirmed, then breaks while its scripts run (e.g. Next.js hydration).
        const script = mode === 'silent' ? '' : mode === 'crash'
          ? `<script>setTimeout(() => parent.postMessage({type: 'cabinet-preview-ready'}, '*'), 100); setTimeout(() => parent.postMessage({type: 'cabinet-preview-error'}, '*'), 300)</script>`
          : `<script>setTimeout(() => parent.postMessage({type: '${message}'}, '*'), 100)</script>`
        return route.fulfill({ contentType: 'text/html', body: `${mode === 'ready' || mode === 'crash' ? '<h1>Working website preview</h1>' : ''}${script}` })
      }
      const body = mobileVideo && url.pathname.endsWith('/bookmarks')
        ? { items: [apiBookmark(item)], totalCount: 1, nextCursor: null, hasMore: false }
        : url.pathname.endsWith('/embeddable') ? { embeddable: false } : cabinetResponse(url.href)
      return route.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' }, body: JSON.stringify(body) })
    })
    const page = await context.newPage()
    await page.clock.install()
    await page.goto(`${origin}/cabinet?folder=${folder.id}`)
    const card = page.locator('[data-slot="card"]').filter({ has: page.locator(`a[href="${item.url}"]`) })
    await card.getByRole('link', { name: /^Preview / }).click()
    const dialog = page.getByRole('dialog')
    if (mobileVideo) {
      const header = dialog.locator('header').first()
      await expect(header.getByRole('heading', { name: youtube.title })).toBeVisible()
      await expect(header.getByRole('button', { name: /previous item|next item/i })).toHaveCount(0)
      await dialog.getByRole('button', { name: 'Preview', exact: true }).click()
      await expect(page.frameLocator('iframe').getByText('Video player fixture')).toBeVisible()
      expect((await header.boundingBox()).height).toBeLessThan(110)
      await saveScreenshot(page, 'preview-youtube-mobile.png')
    } else if (mode === 'ready') {
      await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Working website preview' })).toBeVisible()
      await expect(dialog.getByText('Loading website…', { exact: true })).toHaveCount(0)
      // Let the postMessage and React state commit before advancing the deadline.
      await page.waitForTimeout(500)
      await page.clock.fastForward(17000)
      await expect(dialog.locator('iframe')).toBeVisible()
      await expect(dialog.getByRole('region', { name: 'Saved details' })).toHaveCount(0)
      await saveScreenshot(page, 'preview-desktop.png')
      await page.setViewportSize({ width: 320, height: 640 })
      const inspector = dialog.getByLabel('Bookmark inspector')
      await expect(inspector).toBeVisible()
      await expect(dialog.locator('iframe')).toBeHidden()
      await expect(dialog).toHaveJSProperty('clientWidth', 320)
      await expect(dialog).toHaveJSProperty('clientHeight', 640)
      await dialog.getByRole('button', { name: 'Preview', exact: true }).click()
      await expect(dialog.locator('iframe')).toBeVisible()
      await expect(inspector).toBeHidden()
      const actions = dialog.getByRole('button', { name: 'Preview actions' })
      const header = dialog.locator('header').first()
      for (const width of [320, 390, 449, 768]) {
        await page.setViewportSize({ width, height: 640 })
        await expect(dialog).toHaveJSProperty('clientWidth', width)
        await expect(header).toHaveJSProperty('scrollWidth', width)
        expect((await header.boundingBox()).height).toBeLessThan(110)
        expect((await actions.boundingBox()).height).toBeGreaterThanOrEqual(44)
        await saveScreenshot(page, `preview-${width}.png`)
      }
      await page.setViewportSize({ width: 320, height: 640 })
      await actions.click()
      await expect(page.getByRole('menuitem', { name: 'Open original' })).toHaveAttribute('href', bookmarks[0].url)
      await expect(page.getByRole('menuitem', { name: 'Reload preview' })).toBeVisible()
      await saveScreenshot(page, 'preview-actions.png')
      await page.getByRole('menuitem', { name: 'Reload preview' }).click()
      await expect(page.getByRole('menu')).not.toBeVisible()
      await expect(dialog.locator('iframe')).toBeVisible()
      await dialog.getByRole('button', { name: 'Details', exact: true }).click()
      await expect(inspector.getByRole('textbox', { name: 'Title', exact: true })).toBeVisible()
    } else {
      if (mode === 'silent') {
        // An iframe load alone must not reveal the proxied page or cancel the content timeout.
        await expect(dialog.getByText('Loading website…', { exact: true })).toBeVisible()
        await expect(dialog.locator('iframe')).toBeHidden()
        await page.clock.fastForward(17000)
      }
      const details = dialog.getByRole('region', { name: 'Saved details' })
      await expect(details).toBeVisible()
      await expect(details.getByRole('link', { name: 'Open original' })).toHaveAttribute('href', bookmarks[0].url)
      await expect(dialog.locator('iframe')).toHaveCount(0)
    }
    await context.close()
  }
  console.log('PASS: rendered preview stays visible without spinner; blank/error, silent and crashed proxied frames fall back to saved details and Open original')
} finally {
  await browser.close()
}
