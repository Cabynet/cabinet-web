import { apiBookmark, apiFolder, cabinetResponse, folder } from "./cabinet-data.mjs"

export const longEmail = "bartholomew.fitzgerald@northwind-industries-holdings.example.com"
export const longFolder = "International Product Accessibility and Design System Governance for Enterprise Onboarding Across Global Markets"
export const longTag = "customer-feedback-from-enterprise-onboarding"
export const longTitle = "Internationalization and accessibility guidelines for enterprise onboarding across multiple regions"
export const modes = { demo: "Demo data", worst: "Worst case", empty: "Empty", one: "One", many: "1,284 items" }

const titles = [
  longTitle,
  "Benachrichtigungseinstellungen",
  "Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf",
  "Đặng Thị Ngọc Hân — 研究資料 🦊",
  "نور الهدى عبد الرحمن",
  "J",
  "",
  "<b>Reference</b> & **notes**",
]
const tags = [longTag, "design", "accessibility", "frontend", "q3", "urgent", "needs-review", "archive", "typography", "onboarding", "platform", "research"].map((name, i) => ({
  id: `tag-${i}`, name, slug: name, bookmarkCount: i ? i : 1284,
}))
const folders = [
  apiFolder({ ...folder, name: longFolder, _count: { bookmarks: 1284 } }),
  apiFolder({ ...folder, id: "22222222-2222-4222-8222-222222222222", name: "王秀英", parentId: folder.id }),
  apiFolder({ ...folder, id: "33333333-3333-4333-8333-333333333333", name: "Jo", access: "VIEWER" }),
]
const worst = titles.map((title, i) => apiBookmark({
  id: `stress-${i}`, type: i === 5 ? "NOTE" : "BOOKMARK", title,
  url: i === 5 ? undefined : `https://example.test/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved&ref=${i}`,
  description: i === 0 ? "Guidelines for inclusive onboarding with keyboard navigation and readable page layouts. ".repeat(11).trim() : null,
  imageUrl: i === 0 ? "https://images.test/missing.jpg" : i === 1 ? "https://images.test/panorama.svg" : i === 2 ? "https://images.test/tall.svg" : null,
  folderId: i % 2 ? null : folder.id,
  tags: i === 0 ? tags : [],
  access: i === 4 ? "viewer" : "owner",
  isFavorite: i === 0,
  createdAt: ["2025-12-31T23:30:00-08:00", "2099-01-01T00:00:00Z", "1970-01-01T00:00:00Z"][i % 3],
}))
const many = Array.from({ length: 1284 }, (_, i) => ({
  ...worst[i % worst.length], id: `stress-${i}`,
}))

export function stressResponse(url, mode) {
  const { pathname, searchParams } = new URL(url)
  if (mode === "demo") return cabinetResponse(url)
  if (pathname.endsWith("/auth/me")) return {
    ...cabinetResponse(url), name: mode === "one" ? "J" : mode === "empty" ? null : "👩🏽‍💻 Aleksandra Wiśniewska-Kowalczyk",
    email: mode === "one" ? "a@b.test" : longEmail, avatarUrl: "https://images.test/missing.jpg",
  }
  if (pathname.endsWith("/folders")) return mode === "empty" ? [] : mode === "one" ? folders.slice(0, 1) : folders
  if (pathname.endsWith("/tags")) return mode === "empty" ? [] : mode === "one" ? [{ ...tags[0], bookmarkCount: 1 }] : tags
  const items = mode === "many" ? many : mode === "empty" ? [] : mode === "one" ? worst.slice(0, 1) : worst
  if (pathname.endsWith("/health")) return { total: items.length, ok: items.length, broken: 0, redirected: 0, favorites: items.length ? 1 : 0, trash: 0 }
  if (pathname.endsWith("/bookmarks")) {
    const offset = Number(searchParams.get("cursor") ?? 0)
    const limit = Number(searchParams.get("limit") ?? 40)
    const next = offset + limit
    const hasMore = items.length > next
    return { items: items.slice(offset, next), totalCount: items.length, nextCursor: hasMore ? String(next) : null, hasMore }
  }
  return cabinetResponse(url)
}
