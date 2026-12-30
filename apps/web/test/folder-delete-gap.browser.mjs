// Run against the web dev server. Folder deletion is mocked.
import { chromium, expect } from "@playwright/test"

const origin = process.env.WEB_URL || "http://localhost:3000"
const stamp = "2026-12-30T00:00:00Z"
const folders = [
  ["parent", "Skills AI", null, 1],
  ["keep", "Front end", "parent", 1],
  ["remove", "Backend", "parent", 2],
  ["next", "Design Engineering", null, 2],
].map(([id, name, parentId, position]) => ({ id, name, parentId, position, access: "OWNER", createdAt: stamp, updatedAt: stamp }))

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: { width: 1380, height: 920 } })
  await context.addCookies([{ name: "cabinet_session", value: "browser-test", url: origin }])
  const page = await context.newPage()
  let deleted = false
  await page.route("**/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()
    const json = (body) => route.fulfill({ json: body, headers: {
      "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true",
    } })
    if (method === "OPTIONS") return json({})
    if (path.endsWith("/auth/me")) return json({ id: "owner", name: "Owner", email: "owner@example.com", session: { id: "test", expiresAt: "2099-01-01T00:00:00Z" } })
    if (path.endsWith("/folders")) return json(folders.filter(({ id }) => !deleted || id !== "remove"))
    if (method === "DELETE" && path.endsWith("/folders/remove")) {
      deleted = true
      return json({})
    }
    if (path.endsWith("/bookmarks")) return json({ items: [], totalCount: 0, nextCursor: null, hasMore: false })
    return json([])
  })

  await page.goto(`${origin}/cabinet`)
  const sidebar = page.getByRole("navigation", { name: "Library navigation" })
  const row = (id) => sidebar.locator(`[data-folder-drop="${id}"]`)
  const toggle = sidebar.getByRole("button", { name: "Show subfolders of Skills AI" })
  await toggle.click()
  await row("remove").getByRole("button", { name: "Actions for Backend" }).click()
  await page.getByRole("menuitem", { name: "Delete folder", exact: true }).click()
  await page.getByRole("button", { name: "Delete permanently", exact: true }).click()
  await expect(row("remove")).toHaveCount(0)
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  await expect.poll(async () => {
    const remaining = await row("keep").boundingBox()
    const next = await row("next").boundingBox()
    return next.y - (remaining.y + remaining.height)
  }).toBeLessThan(16)

  console.log("PASS deleting a subfolder closes the gap while the branch stays open")
} finally {
  await browser.close()
}
