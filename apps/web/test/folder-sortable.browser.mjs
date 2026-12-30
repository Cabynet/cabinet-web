// Run against the dev server. All folder and bookmark writes are mocked.
import assert from "node:assert/strict"
import { chromium, expect } from "@playwright/test"

const origin = process.env.WEB_URL || "http://localhost:3000"
const stamp = "2026-12-30T00:00:00Z"
const folderId = (key) => `00000000-0000-4000-8000-00000000000${key === "s" ? "f" : key}`
const makeFolder = (id, name, position, parentId = null, access = "OWNER") => ({
  id: folderId(id), name, position, parentId: parentId && folderId(parentId), access, createdAt: stamp, updatedAt: stamp,
})
const folders = [
  makeFolder("a", "Design", 1),
  makeFolder("b", "Research", 2),
  makeFolder("c", "Planning", 3),
  makeFolder("d", "References", 1, "a"),
  makeFolder("s", "Shared folder", 1, null, "EDITOR"),
]
const writes = []
const item = {
  id: "bookmark", title: "Saved page", rawUrl: "https://example.com/", normalizedDomain: "example.com",
  folderId: null, itemType: "LINK", access: "owner", tags: [], createdAt: stamp, updatedAt: stamp,
}
let bookmarkMove
let rejectFolder
const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: { width: 1380, height: 920 } })
  await context.addCookies([{ name: "cabinet_session", value: "browser-test", url: origin }])
  const page = await context.newPage()
  await page.route("**/v1/**", async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    const json = (value, status = 200) => route.fulfill({ json: value, status, headers: {
      "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true",
    } })
    if (method === "OPTIONS") return json({})
    if (path.endsWith("/auth/me")) return json({ id: "owner", name: "Owner", email: "owner@example.com", session: { id: "test", expiresAt: "2099-01-01T00:00:00Z" } })
    if (method === "GET" && path.endsWith("/folders")) return json(folders.toSorted((a, b) => a.position - b.position))
    if (method === "PUT" && path.includes("/folders/")) {
      const id = path.split("/").at(-1)
      const data = request.postDataJSON()
      writes.push({ id, data })
      if (rejectFolder === id) return json({ error: { message: "Folder update failed" } }, 409)
      return json(Object.assign(folders.find((folder) => folder.id === id), data))
    }
    if (path.endsWith("/bookmarks/bulk/move")) {
      bookmarkMove = request.postDataJSON()
      item.folderId = bookmarkMove.folderId
      return json({})
    }
    if (path.endsWith("/bookmarks")) return json({ items: [item], totalCount: 1, nextCursor: null, hasMore: false })
    return json([])
  })

  await page.goto(`${origin}/cabinet`)
  const sidebar = page.getByRole("navigation", { name: "Library navigation" })
  const row = (id) => sidebar.locator(`[data-folder-drop="${folderId(id)}"]`)
  const folderButton = (name) => sidebar.getByRole("button", { name, exact: true })
  const target = (id, placement) => row(id).locator(`[data-folder-position="${placement}"]`)
  const order = () => sidebar.locator("[data-folder-drop]").evaluateAll((rows) => rows.map((row) => row.dataset.folderDrop.at(-1) === "f" ? "s" : row.dataset.folderDrop.at(-1)))
  const live = page.locator('[aria-live="assertive"]').first()
  const drag = async (name, destination, announcement) => {
    const source = folderButton(name)
    await expect(source).toHaveAttribute("aria-keyshortcuts", "Shift+Space")
    await source.hover()
    const from = await source.boundingBox()
    const to = await destination.boundingBox()
    assert.ok(from && to)
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2, { steps: 4 })
    await expect(source).toHaveAttribute("data-dragging", "")
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
    if (announcement) await expect(live).toHaveText(announcement)
    await page.mouse.up()
  }
  const saved = (id, parentId) => expect.poll(() => writes.at(-1)).toMatchObject({
    id: folderId(id), data: { parentId: parentId && folderId(parentId) },
  })

  await expect(sidebar.getByRole("button", { name: /^Drag folder / })).toHaveCount(0)
  await folderButton("Planning").click()
  await expect(page).toHaveURL(`${origin}/cabinet/folders/${folderId("c")}`)
  await expect(folderButton("Planning")).toHaveAttribute("aria-current", "page")
  await folderButton("Research").press("Enter")
  await expect(page).toHaveURL(`${origin}/cabinet/folders/${folderId("b")}`)
  await expect(folderButton("Research")).toHaveAttribute("aria-current", "page")
  await sidebar.getByRole("button", { name: "All items", exact: true }).click()
  await expect(page).toHaveURL(`${origin}/cabinet`)
  assert.equal(writes.length, 0)

  // Sort between two adjacent positions, then verify the persisted order on reload.
  await drag("Planning", target("a", "after"), "After Design")
  await saved("c", null)
  await expect.poll(order).toEqual(["a", "c", "b", "s"])
  await page.reload()
  await expect.poll(order).toEqual(["a", "c", "b", "s"])

  // Make Research a child of Design and show it immediately under the expanded parent.
  await drag("Research", target("a", "inside"), "Inside Design")
  await saved("b", "a")
  await expect(row("a").locator("..").locator(`[data-folder-drop="${folderId("b")}"]`)).toBeVisible()
  await expect.poll(order).toEqual(["a", "d", "b", "c", "s"])

  // Neither a descendant nor a shared folder is a valid target.
  const moveCount = writes.length
  await drag("Design", target("b", "inside"))
  await drag("Design", row("s"))
  assert.equal(writes.length, moveCount)
  await expect(folderButton("Shared folder")).not.toHaveAttribute("aria-keyshortcuts")

  // Extract a subfolder beside its parent, and another through the My folders heading.
  await drag("Research", target("a", "before"), "Before Design")
  await saved("b", null)
  await expect.poll(order).toEqual(["b", "a", "d", "c", "s"])
  await drag("References", sidebar.locator('[data-folder-position="root"]'), "At the top level of My folders")
  await saved("d", null)
  await expect.poll(order).toEqual(["b", "a", "c", "d", "s"])

  // Keyboard moves through the same destinations. Cancel leaves the tree alone.
  await folderButton("Design").press("Shift+Space")
  await expect(folderButton("Design")).toHaveAttribute("data-dragging", "")
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("Escape")
  await expect.poll(order).toEqual(["b", "a", "c", "d", "s"])
  await folderButton("Design").press("Shift+Space")
  await expect(folderButton("Design")).toHaveAttribute("data-dragging", "")
  // dnd-kit attaches the keyboard listener asynchronously after pickup.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.keyboard.press("ArrowDown")
  await expect(live).toHaveText("Before Planning")
  await page.keyboard.press("ArrowDown")
  await expect(live).toHaveText("Inside Planning")
  await page.keyboard.press("Space")
  await saved("a", "c")
  await expect.poll(order).toEqual(["b", "c", "a", "d", "s"])

  rejectFolder = folderId("d")
  await drag("References", target("b", "inside"), "Inside Research")
  await expect(page.getByText("Could not move folder. Try again.")).toBeVisible()
  await expect.poll(order).toEqual(["b", "c", "a", "d", "s"])

  // Bookmark drag still uses the original row target, even over a folder reorder zone.
  const bookmark = page.getByLabel("Reorder Saved page", { exact: true })
  await bookmark.hover({ position: { x: 5, y: 10 } })
  const card = await bookmark.boundingBox()
  const beforeResearch = await target("b", "before").boundingBox()
  await page.mouse.move(card.x + 5, card.y + card.height / 2)
  await page.mouse.down()
  await page.mouse.move(card.x + 17, card.y + card.height / 2, { steps: 4 })
  await expect(bookmark).toHaveAttribute("data-dragging", "")
  const pointer = { x: beforeResearch.x + beforeResearch.width / 2, y: beforeResearch.y + 3 }
  await page.mouse.move(pointer.x, pointer.y, { steps: 12 })
  await expect(live).toContainText("is over a drop target")
  const badge = page.locator('[data-slot="badge"]').filter({ hasText: "Saved page" })
  await expect(badge).toBeVisible()
  const offsetFromPointer = async () => {
    const rect = await badge.boundingBox()
    return Math.max(Math.abs(rect.x - pointer.x), Math.abs(rect.y - pointer.y))
  }
  await expect.poll(offsetFromPointer).toBeLessThan(24)
  pointer.x += 25
  await page.mouse.move(pointer.x, pointer.y)
  await expect.poll(offsetFromPointer).toBeLessThan(24)
  await page.mouse.up()
  await expect(badge).toHaveCount(0)
  await expect.poll(() => bookmarkMove).toEqual({ ids: ["bookmark"], folderId: folderId("b") })

  console.log("PASS folder drag: saved order, nesting, extraction, invalid targets, keyboard, failed save and bookmark drops")
} finally {
  await browser.close()
}
