// Requires the web dev server: node test/mobile-nav.browser.mjs
// Phone navigation: four tabs and a centered Add, sheets that name their section, and a one-row list header.
// All API responses are mocked.
import assert from "node:assert/strict"
import { chromium, expect } from "@playwright/test"

const origin = process.env.WEB_URL || "http://localhost:3000"
const folderId = "11111111-1111-4111-8111-111111111111"
const items = Array.from({ length: 4 }, (_, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`, itemType: "LINK", title: `Saved page ${i}`, rawUrl: `https://example${i}.com/`, normalizedDomain: `example${i}.com`,
  description: "", thumbnailUrl: null, faviconUrl: null, folderId: null, isFavorite: false, isPinned: false, isArchived: false, tags: [], access: "owner",
  createdAt: "2026-11-20T00:00:00Z", updatedAt: "2026-11-20T00:00:00Z", notesPlain: "",
}))
const longTitle = "Internationalization and accessibility guidelines for enterprise onboarding across multiple regions"
const longFolder = "Customer feedback from enterprise onboarding across multiple regions"
const longEmail = "bartholomew.fitzgerald@northwind-industries-holdings.example.com"
items[1].title = longTitle
items[2].title = "Benachrichtigungseinstellungen"
const folder = (id, name, access) => ({ id, access, name, parentId: null, position: 0, shareEnabled: false, pendingRequests: 0, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" })

const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.route("**/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    const json = (body) => route.fulfill({ contentType: "application/json", headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true" }, body: JSON.stringify(body) })
    if (route.request().method() === "OPTIONS") return json({})
    if (path.endsWith("/auth/me")) return json({ id: "owner", name: "Aleksandra Wiśniewska-Kowalczyk", email: longEmail, avatarUrl: null, session: { id: "t", expiresAt: "2099-01-01T00:00:00Z" } })
    if (path.endsWith("/folders")) return json([
      folder(folderId, "Design references", "OWNER"),
      folder("44444444-4444-4444-8444-444444444444", longFolder, "OWNER"),
      { ...folder("22222222-2222-4222-8222-222222222222", "Moodboards", "OWNER"), parentId: folderId },
      folder("33333333-3333-4333-8333-333333333333", "Team reading", "EDITOR"),
    ])
    if (path.endsWith("/bookmarks")) return json({ items, totalCount: items.length, nextCursor: null, hasMore: false })
    if (path.endsWith("/tags")) return json([{ id: "t1", name: "design", slug: "design", bookmarkCount: 1 }])
    if (path.endsWith("/health")) return json({ total: 4, broken: 0, redirected: 0, favorites: 0, archived: 0, trash: 0, duplicates: 0 })
    return json([])
  })
  await context.addCookies([{ name: "cabinet_session", value: "mobile-nav", url: origin }])
  await page.goto(`${origin}/cabinet`)
  await expect(page.getByText("Saved page 0").first()).toBeVisible()
  await expect(page.locator('[data-slot="masonry"]')).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 812 })
  const longBookmark = page.getByText(longTitle, { exact: true }).first()
  await expect(longBookmark).toBeVisible()
  assert.ok(await longBookmark.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), "long bookmark title is readable at 320px")
  const unbrokenTitle = page.getByText("Benachrichtigungseinstellungen", { exact: true }).first()
  assert.ok(await unbrokenTitle.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), "unbroken title fits at 320px")

  const nav = page.getByRole("navigation", { name: "Primary" })
  const tab = (name) => nav.getByRole("button", { name, exact: true })
  for (const name of ["All", "Folders", "Favorites", "More", "Add to Cabinet"]) await expect(tab(name)).toBeVisible()
  await expect(tab("All")).toHaveAttribute("aria-current", "page")

  // The format drawer, Sort and Display share one row and remain easy to tap.
  const formatButton = page.getByRole("button", { name: "Format: All", exact: true })
  const formats = await formatButton.boundingBox()
  for (const name of ["Sort bookmarks", "Display options"]) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox()
    assert.ok(Math.abs(box.y + box.height / 2 - (formats.y + formats.height / 2)) < 4, `${name} sits on the formats row`)
    assert.ok(box.width >= 44 && box.height >= 44, `${name} is a 44px target`)
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways page scroll")
  await page.getByRole("button", { name: "Sort bookmarks", exact: true }).click()
  const sortMenu = page.getByRole("menu")
  for (const width of [320, 480]) {
    await page.setViewportSize({ width, height: 812 })
    await expect.poll(() => sortMenu.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect()
      return left >= 0 && right <= innerWidth
    })).toBe(true)
    const labelLines = await sortMenu.getByRole("menuitemradio").evaluateAll((items) => items.map((item) => {
      const label = Array.from(item.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
      const range = document.createRange()
      range.selectNode(label)
      return range.getClientRects().length
    }))
    assert.ok(labelLines.length && labelLines.every((lines) => lines === 1), "sort labels fit on one line")
  }
  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 320, height: 812 })
  await formatButton.click()
  const formatDrawer = page.getByRole("dialog", { name: "Filter by format" })
  await expect(formatDrawer).toBeVisible()
  const formatOptions = formatDrawer.getByRole("radiogroup")
  assert.equal(await formatDrawer.evaluate((element) => {
    element.scrollTop = 100
    return element.scrollTop
  }), 0, "the drawer surface cannot scroll into blank space")
  assert.ok(await formatOptions.evaluate((element) => element.scrollHeight <= element.clientHeight), "all formats fit on a normal phone")
  await page.setViewportSize({ width: 320, height: 320 })
  const lastFormat = formatDrawer.getByRole("radio", { name: "PDFs", exact: true })
  await lastFormat.scrollIntoViewIfNeeded()
  await expect(lastFormat).toBeInViewport()
  assert.ok(await formatOptions.evaluate((element) => element.scrollTop > 0), "only the options scroll when the screen is short")
  await page.setViewportSize({ width: 320, height: 812 })
  await expect(formatDrawer.getByRole("radio", { name: "All", exact: true })).toHaveAttribute("aria-checked", "true")
  await formatDrawer.getByRole("radio", { name: "Links", exact: true }).click()
  await expect(formatDrawer).not.toBeVisible()
  await page.getByRole("button", { name: "Format: Links", exact: true }).click()
  await expect(formatDrawer.getByRole("radio", { name: "Links", exact: true })).toHaveAttribute("aria-checked", "true")
  await formatDrawer.getByRole("radio", { name: "All", exact: true }).click()
  await expect(page.getByRole("button", { name: "Format: All", exact: true })).toBeVisible()

  const actionButton = page.getByRole("button", { name: "Bookmark actions", exact: true }).first()
  const actionBox = await actionButton.boundingBox()
  assert.ok(actionBox.width >= 44 && actionBox.height >= 44, "bookmark actions is a 44px target")
  await actionButton.click()
  const actionDrawer = page.getByRole("dialog", { name: "Saved page 0" })
  await expect(actionDrawer.getByRole("button", { name: "Copy link", exact: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(actionDrawer).not.toBeVisible()
  await page.getByRole("link", { name: "Saved page 0", exact: true }).click()
  await expect(actionDrawer.getByLabel("Bookmark inspector")).toBeVisible()
  await actionDrawer.getByRole("combobox", { name: "Folder", exact: true }).click()
  await expect(page.getByRole("option", { name: "Design references / Moodboards", exact: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog", { name: "Choose a folder" })).not.toBeVisible()
  await expect(actionDrawer).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(actionDrawer).not.toBeVisible()

  await actionButton.click()
  await actionDrawer.getByRole("button", { name: "Select", exact: true }).click()
  await page.getByRole("button", { name: "Actions", exact: true }).click()
  await page.getByRole("combobox", { name: "Move selected items to folder" }).click()
  await page.getByRole("combobox", { name: "Search folders" }).fill("moodboards")
  const [move] = await Promise.all([
    page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/bookmarks/bulk/move")),
    page.getByRole("option", { name: "Design references / Moodboards", exact: true }).click(),
  ])
  assert.deepEqual(move.postDataJSON(), { ids: [items[0].id], folderId: "22222222-2222-4222-8222-222222222222" })

  await page.getByRole("button", { name: "Display options", exact: true }).click()
  await page.getByRole("menuitemradio", { name: "Grid", exact: true }).click()
  await expect(page.locator('[data-slot="masonry"]')).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-slot="masonry"]')).toBeVisible()
  await page.setViewportSize({ width: 768, height: 812 })
  await page.reload()
  const sidebar = page.locator('[data-slot="sidebar"][data-state]')
  await expect(sidebar).toHaveAttribute("data-state", "collapsed")
  // The Next.js development badge can cover the sidebar trigger at this width.
  await page.getByRole("button", { name: "Toggle Sidebar", exact: true }).press("Enter")
  await expect(sidebar).toHaveAttribute("data-state", "expanded")
  await expect(formatButton).toBeVisible()
  await expect(page.getByRole("radio", { name: "All formats", exact: true })).toBeHidden()
  await page.setViewportSize({ width: 320, height: 812 })

  // Folders is a page (like Google Drive's Files), not a side sheet.
  await tab("Folders").click()
  await expect(page).toHaveURL(`${origin}/cabinet/folders`)
  await expect(page.getByRole("heading", { name: "Folders", exact: true })).toBeVisible()
  const longFolderLabel = page.getByText(longFolder, { exact: true })
  await expect(longFolderLabel).toBeVisible()
  assert.ok(await longFolderLabel.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), "long folder name is readable at 320px")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  for (const name of ["My folders", "Shared with me", "Tags"]) await expect(page.getByRole("heading", { name, exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Team reading.*Shared · Editor/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Design references.*1 subfolder/ })).toBeVisible()
  // Opening a folder: its subfolders on top, a ← that goes up one level, and the tab stays Folders.
  await page.getByRole("button", { name: /^Design references/ }).click()
  await expect(page.getByRole("heading", { name: "Design references", exact: true })).toBeVisible()
  await expect(tab("Folders")).toHaveAttribute("aria-current", "page")
  await page.getByRole("list", { name: "Subfolders" }).getByRole("button", { name: /^Moodboards/ }).click()
  await expect(page.getByRole("heading", { name: "Moodboards", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Back to Design references", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Design references", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Back to Folders", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Folders", exact: true })).toBeVisible()
  // The phone's Back returns to the previous screen too.
  await page.getByRole("button", { name: /^design/ }).click()
  await expect(page.getByRole("heading", { name: "#design", exact: true })).toBeVisible()
  await expect(tab("Folders")).toHaveAttribute("aria-current", "page")
  await page.goBack()
  await expect(page.getByRole("heading", { name: "Folders", exact: true })).toBeVisible()
  // New folder works from the page even though the sidebar isn't mounted on phones.
  await page.getByRole("button", { name: "New folder", exact: true }).click()
  await expect(page.getByRole("dialog", { name: "New Folder" })).toBeVisible()
  await page.keyboard.press("Escape")

  // More is a page with the rest of the library, account and theme — nothing that's already a tab.
  await tab("More").click()
  await expect(page).toHaveURL(`${origin}/cabinet/more`)
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible()
  const email = page.getByText(longEmail, { exact: true })
  await expect(email).toBeVisible()
  assert.ok(await email.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight), "long email is readable at 320px")
  for (const name of [/^All items/, /^Favorites/]) await expect(page.getByRole("main").getByRole("button", { name })).toHaveCount(0)
  for (const name of ["Settings", "Integrations & import", "Activity"]) await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await page.getByRole("button", { name: /^Unsorted/ }).click()
  await expect(page.getByRole("heading", { name: "Unsorted", exact: true })).toBeVisible()
  await expect(tab("More")).toHaveAttribute("aria-current", "page")
  await page.getByRole("button", { name: "Back to More", exact: true }).click()
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "More fits the screen")

  // Add: a bottom sheet with large rows that each start something.
  await tab("Add to Cabinet").click()
  const addSheet = page.getByRole("dialog", { name: "Add to Cabinet" })
  for (const name of [/^Bookmark/, /^Note/, /^Drawing/]) {
    const row = await addSheet.getByRole("button", { name }).boundingBox()
    assert.ok(row.height >= 48, `${name} row is easy to tap`)
  }
  await addSheet.getByRole("button", { name: /^Bookmark/ }).click()
  await expect(addSheet).toHaveCount(0)
  await expect(page.getByRole("textbox", { name: "URL", exact: true })).toBeVisible()
  const addFolder = page.getByRole("combobox", { name: "Folder", exact: true })
  await addFolder.click()
  await expect(page.getByRole("combobox", { name: "Search folders" })).toBeFocused()
  await page.getByRole("option", { name: "Design references / Moodboards", exact: true }).click()
  await expect(addFolder).toHaveText("Design references / Moodboards")

  assert.deepEqual(errors, [])
  console.log("PASS mobile nav: four tabs and Add, active states, one-row list header, Folders and More pages, subfolders, back arrows and system back, New folder on phones, Add action sheet")
} finally { await browser.close() }
