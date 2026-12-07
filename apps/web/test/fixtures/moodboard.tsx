import React from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import { BookmarkViewControls } from "../../src/app/cabinet/components/toolbar"
import { useCabinetFilters } from "../../src/app/cabinet/hooks/use-cabinet-filters"
import { BookmarkMoodboardView } from "../../src/app/cabinet/components/bookmark-moodboard-view"
import { BookmarkListView } from "../../src/app/cabinet/components/bookmark-list-view"
import { FolderTree } from "../../src/app/cabinet/components/folder-tree"
import { Sortable } from "../../src/components/ui/sortable"
import { TooltipProvider } from "../../src/components/ui/tooltip"
import { SidebarProvider } from "../../src/components/ui/sidebar"
import { bookmarkCollisionDetection, masonrySortingStrategy, reorderOnMove } from "../../src/lib/bookmark-sortable"

const thumbnail = (height: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="${height}"><rect width="320" height="${height}" fill="#ddd"/></svg>`)}`
const initial = Array.from({ length: 24 }, (_, i) => ({
  id: `b${i}`, title: `Bookmark ${i}`, url: `https://example.com/${i}`,
  imageUrl: thumbnail(100 + (i % 3) * 90), faviconUrl: thumbnail(16),
  description: i % 2 ? "A description for this bookmark." : "",
  tags: [], isPinned: false,
}))
const worst = initial.slice(0, 4).map((item, i) => ({
  ...item,
  title: ["Internationalization and accessibility guidelines for enterprise onboarding across multiple regions", "Benachrichtigungseinstellungen", "J", "نور الهدى عبد الرحمن 👩🏽‍💻"][i]!,
  url: i === 1 ? "https://sub.department.region.example.test/workspaces/project/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved" : item.url,
  description: i === 0 ? "A practical guide to accessibility, localization, keyboard navigation, and responsive layouts for teams working across multiple time zones." : "",
  tags: i === 2 ? [{ id: "long", name: "customer-feedback-from-enterprise-onboarding" }] : [],
  imageUrl: i === 3 ? "" : item.imageUrl,
}))
const datasets = { demo: initial, worst, empty: [], one: worst.slice(0, 1), large: Array.from({ length: 1000 }, (_, i) => ({ ...worst[i % worst.length]!, id: `stress-${i}` })) }
type Dataset = keyof typeof datasets
const datasetFromUrl = (): Dataset => {
  const value = new URLSearchParams(window.location.search).get("data")
  return value && value in datasets ? value as Dataset : "demo"
}
const noop = () => {}
const queryClient = new QueryClient()
const router = { push: noop, replace: noop, back: noop, forward: noop, refresh: noop, hmrRefresh: noop, prefetch: async () => {} } satisfies AppRouterInstance

function Fixture() {
  const [dataset, setDataset] = React.useState<Dataset>(datasetFromUrl)
  const [bookmarks, setBookmarks] = React.useState(() => datasets[datasetFromUrl()])
  const { sort, handleSortChange } = useCabinetFilters([])
  const [columns, setColumns] = React.useState(() => window.innerWidth <= 480 ? 2 : 3)
  const [trash, setTrash] = React.useState(false)
  const [list, setList] = React.useState(false)
  const [selected, setSelected] = React.useState<string[]>([])
  const [drop, setDrop] = React.useState("")
  const [inspections, setInspections] = React.useState(0)
  return (
    <QueryClientProvider client={queryClient}><AppRouterContext.Provider value={router}>
    <SidebarProvider style={{ display: "block" }}><TooltipProvider>
      <div aria-label="Test data" style={{ position: "fixed", bottom: 8, left: "50%", transform: "translateX(-50%)", zIndex: 9999, display: "flex", background: "#ddd", padding: 4, borderRadius: 8, font: "12px system-ui" }}>
        {(Object.keys(datasets) as Dataset[]).map((key) => <button key={key} type="button" aria-pressed={dataset === key} style={{ padding: "6px 8px", background: dataset === key ? "white" : "transparent", borderRadius: 5 }} onClick={() => {
          setDataset(key)
          setBookmarks(datasets[key])
          setSelected([])
          const url = new URL(window.location.href)
          url.searchParams.set("data", key)
          window.history.replaceState(null, "", url)
        }}>{key === "demo" ? "Demo data" : key === "worst" ? "Worst case" : key === "large" ? "1,000 rows" : key === "one" ? "One" : "Empty"}</button>)}
      </div>
      <BookmarkViewControls sort={sort} onSortChange={handleSortChange} viewMode="moodboard" onViewModeChange={noop} />
      <output id="sort">{sort}</output>
      <button onClick={() => { setBookmarks(initial); setDrop(""); setSelected([]) }}>Reset</button>
      <button onClick={() => setColumns((n) => n === 3 ? 2 : 3)}>Columns</button>
      <button onClick={() => setTrash((v) => !v)}>Trash view</button>
      <button onClick={() => setList((v) => !v)}>List view</button>
      <button onClick={() => setBookmarks((items) => items.slice(1))}>Remove first</button>
      <button onClick={() => setBookmarks((items) => items.map((item, i) => i === 0 ? { ...item, imageUrl: "/late.svg" } : item))}>Resize thumbnail</button>
      <button onClick={() => setBookmarks((items) => [...items, { ...initial[0]!, id: "extra", title: "Extra" }])}>Append</button>
      <button onClick={() => setBookmarks(Array.from({ length: 300 }, (_, i) => ({ ...initial[0]!, id: `b${i}`, title: `Bookmark ${i}`, imageUrl: `/thumb/${i}.svg` })))}>Load large library</button>
      <button onClick={() => setBookmarks((items) => items.map((item, i) => i === 0 ? { ...item, imageUrl: "", faviconUrl: `${window.location.origin}/site-icon.svg` } : item))}>Remove preview</button>
      <output id="order">{bookmarks.map((b) => b.id).join(",")}</output>
      <output id="drop">{drop}</output>
      <output id="inspections">{inspections}</output>
      <Sortable
        value={bookmarks} getItemValue={(b) => b.id} onMove={reorderOnMove(bookmarks, sort === "custom" && !trash ? setBookmarks : undefined)}
        orientation="mixed" strategy={masonrySortingStrategy} collisionDetection={bookmarkCollisionDetection}
        onDragEnd={({ active, over }) => {
          if (over?.data.current?.folderId) {
            setDrop(`${over.data.current.folderId}:${selected.includes(String(active.id)) ? selected.join(",") : active.id}`)
          }
        }}
      >
        <div style={{ display: "flex", gap: 24 }}>
          <aside data-bookmark-sidebar style={{ width: 180, flexShrink: 0 }}>
            <FolderTree folders={[{ id: "design", name: "Design", parentId: null }]} onSelectFolder={noop} onEditFolder={noop} onDeleteFolder={noop} onDropBookmarkToFolder={noop} />
          </aside>
          <main id="panel" style={{ height: 600, overflow: "auto", flex: 1 }}>
            {list ? <BookmarkListView
              sortableInParent bookmarks={bookmarks} selectedBookmarkIds={selected}
              onToggleSelect={(id) => setSelected((ids) => ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id])}
              onSelectTag={noop} onToggleFavorite={noop} onToggleArchive={noop}
              onEditBookmark={noop} onDeleteBookmark={noop} onDuplicateBookmark={noop}
              getHostname={() => "example.com"} onReorder={sort === "custom" ? setBookmarks : undefined}
            /> : <BookmarkMoodboardView
              sortableInParent bookmarks={bookmarks} activeColumnCount={columns}
              selectedBookmarkIds={selected} isTrashView={trash}
              onToggleSelect={(id) => setSelected((ids) => ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id])}
              onSelectTag={noop} onToggleFavorite={noop} onToggleArchive={noop}
              onEditBookmark={noop} onDeleteBookmark={noop} onDuplicateBookmark={noop}
              onRestoreBookmark={noop} onPermanentDeleteBookmark={noop}
              getHostname={() => "example.com"} getPastelColor={() => ({ bg: "", text: "" })}
              onTogglePin={(bookmark) => setBookmarks((items) => items.map((item) => item.id === bookmark.id ? { ...item, isPinned: !item.isPinned } : item).sort((a, b) => Number(b.isPinned) - Number(a.isPinned)))}
              onReorder={sort === "custom" ? setBookmarks : undefined} onInspectBookmark={() => setInspections((n) => n + 1)}
            />}
          </main>
        </div>
      </Sortable>
    </TooltipProvider></SidebarProvider>
    </AppRouterContext.Provider></QueryClientProvider>
  )
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><Fixture /></React.StrictMode>)
