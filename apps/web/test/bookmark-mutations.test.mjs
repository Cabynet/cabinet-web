import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { registerHooks } from "node:module"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { transformSync } from "esbuild"
import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query"

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/") || (specifier.startsWith(".") && context.parentURL?.startsWith("file:"))) {
      const path = specifier.startsWith("@/")
        ? new URL(`../src/${specifier.slice(2)}`, import.meta.url)
        : new URL(specifier, context.parentURL)
      for (const extension of [".tsx", ".ts"]) {
        try {
          readFileSync(new URL(path.href + extension))
          return { url: path.href + extension, shortCircuit: true }
        } catch {}
      }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith(".tsx") || url.endsWith(".ts")) {
      return { format: "module", shortCircuit: true, source: transformSync(readFileSync(new URL(url), "utf8"), {
        loader: url.endsWith(".tsx") ? "tsx" : "ts", jsx: "automatic", format: "esm",
      }).code }
    }
    return next(url, context)
  },
})

const { useBookmarkMutations } = await import("../src/app/cabinet/hooks/use-bookmark-mutations.ts")
const { ConfirmProvider } = await import("../src/hooks/use-confirm.tsx")
const item = { id: "qa", itemType: "NOTE", type: "NOTE", access: "owner", title: "QA", isFavorite: true, tags: [{ name: "qa-tag" }] }
const infinite = (items) => ({ pages: [{ items, totalCount: items.length, hasMore: false, nextCursor: null }], pageParams: [null] })
function harness(client, mutations) {
  let actions
  function Harness() {
    actions = useBookmarkMutations({ updateBookmarkMutation: {}, createBookmarkMutation: {}, removeBookmarkMutation: {},
      selectedBookmarkIds: [], setSelectedBookmarkIds() {}, ...mutations })
    return null
  }
  renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(ConfirmProvider, null, React.createElement(Harness))))
  return actions
}
function observe(client, key, queryFn) {
  const observer = new QueryObserver(client, { queryKey: key, queryFn, staleTime: Infinity })
  return observer.subscribe(() => {})
}

test("unfavoriting refreshes Favorites membership/count and retains All items", async () => {
  const client = new QueryClient()
  const favorites = ["infinite", "/v1/bookmarks", { isFavorite: true }]
  const all = ["infinite", "/v1/bookmarks", {}]
  let saved = item
  for (const key of [favorites, all]) client.setQueryData(key, infinite([item]))
  const unsubscribe = [observe(client, favorites, async () => infinite(saved.isFavorite ? [saved] : [])),
    observe(client, all, async () => infinite([saved]))]
  try {
    const actions = harness(client, { updateBookmarkMutation: { mutateAsync: async ({ data }) => { saved = { ...saved, ...data }; return saved } } })
    await actions.toggleFavorite(item)
    assert.equal(saved.isFavorite, false)
    assert.deepEqual(client.getQueryData(favorites).pages[0].items, [])
    assert.equal(client.getQueryData(favorites).pages[0].totalCount, 0)
    assert.equal(client.getQueryData(all).pages[0].items.length, 1)
    assert.equal(client.getQueryData(all).pages[0].items[0].isFavorite, false)
    await actions.toggleFavorite(saved)
    assert.equal(client.getQueryData(favorites).pages[0].items.length, 1)
    assert.equal(client.getQueryData(favorites).pages[0].totalCount, 1)
  } finally { unsubscribe.forEach((stop) => stop()); client.clear() }
})

test("failed unfavorite restores the flag and Favorites membership", async () => {
  const client = new QueryClient()
  const key = ["infinite", "/v1/bookmarks", { isFavorite: true }]
  client.setQueryData(key, infinite([item]))
  try {
    const actions = harness(client, { updateBookmarkMutation: { mutateAsync: async () => { throw new Error("Offline") } } })
    await actions.toggleFavorite(item)
    const page = client.getQueryData(key).pages[0]
    assert.equal(page.items[0].isFavorite, true)
    assert.equal(page.totalCount, 1)
  } finally { client.clear() }
})

test("duplicating a tagged note refreshes active tag counts on every copy", async () => {
  const client = new QueryClient()
  const key = ["/v1/tags"]
  let count = 1
  client.setQueryData(key, [{ name: "qa-tag", bookmarkCount: count }])
  const stop = observe(client, key, async () => [{ name: "qa-tag", bookmarkCount: count }])
  try {
    const actions = harness(client, { createBookmarkMutation: { mutateAsync: async ({ data }) => {
      assert.deepEqual(data.tags, ["qa-tag"])
      count++
      return { ...item, id: `copy-${count}` }
    } } })
    await actions.handleDuplicateBookmark(item)
    assert.equal(client.getQueryData(key)[0].bookmarkCount, 2)
    await actions.handleDuplicateBookmark(item)
    assert.equal(client.getQueryData(key)[0].bookmarkCount, 3)
  } finally { stop(); client.clear() }
})
