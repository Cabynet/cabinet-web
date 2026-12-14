import type { PickerTag } from "@/lib/organization-picker"
import type { Bookmark, CabinetFolder } from "@/lib/api-model"
import React from "react"
import dynamic from "next/dynamic"
import { useQuery } from "@tanstack/react-query"
import { getBookmark } from "@/lib/api-client"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty"
import { BookmarkSimple, Trash, LinkSimple, FileText, Scribble, VideoCamera, X, FilePdf, CaretLeft, MagnifyingGlass } from "@phosphor-icons/react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { BookmarkFormatDrawer } from "./bookmark-format-drawer"
import { isCabinetFormat, type CabinetFormat } from "@/lib/cabinet-url"
import { BookmarkListView } from "./bookmark-list-view"
import { BookmarkMoodboardView, MoodboardCard } from "./bookmark-moodboard-view"
import { BookmarkActionSheet } from "./bookmark-action-sheet"
import { BookmarkInspector, type BookmarkInspectorHandle } from "./bookmark-inspector"
import type { DisplayPreferences } from "./display-preferences"
import { adjacentPreviewBookmark, moodboardColumnCount, moodboardGap } from "@/lib/bookmark-view"
import { editorPath, isImageBookmark, isPdfBookmark } from "@/lib/bookmark-kind"
import { useIsMobile } from "@/hooks/use-mobile"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"

const BookmarkWebview = dynamic(() => import("./bookmark-webview").then((module) => module.BookmarkWebview), {
  loading: () => <div role="status" className="fixed inset-0 z-50 flex items-center justify-center bg-background/80">Loading preview…</div>,
})

// Module-level so memoized cards receive the same function on every render.
const getHostname = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return url || ""
  }
}

interface BookmarkListProps {
  title?: string
  intro?: React.ReactNode
  /** Phones: a ← to the screen this view was opened from (Folders, More or a parent folder). */
  back?: { label: string; onClick: () => void }
  searchQuery?: string
  onClearSearch?: () => void
  viewControls?: React.ReactNode
  onAddBookmark?: () => void
  canDragToFolders?: boolean
  reorderMode?: boolean
  onMoveToFolder?: (bookmark: Bookmark) => void
  sortableInParent?: boolean
  headerActions?: React.ReactNode
  accessDescription?: string
  onOpenSearch?: () => void
  displayPreferences: DisplayPreferences
  bookmarks: Bookmark[]
  isBookmarksLoading: boolean
  isBookmarksError?: boolean
  onRetryBookmarks?: () => void
  selectedFolderId?: string
  selectedTag?: string
  filterFavorite?: boolean
  filterArchived?: boolean
  folders: CabinetFolder[]
  availableTags?: PickerTag[]
  viewMode: "list" | "moodboard"
  listSelectionMode?: boolean
  selectedBookmarkIds: string[]
  onToggleSelect: (id: string) => void
  onSelectTag: (tagName: string) => void
  onTogglePin?: (bookmark: Bookmark) => void
  onToggleFavorite: (bookmark: Bookmark) => void
  onToggleArchive: (bookmark: Bookmark) => void
  onEditBookmark: (bookmark: Bookmark) => void
  onDeleteBookmark: (id: string) => void
  onDuplicateBookmark: (bookmark: Bookmark) => void
  isDuplicatesView?: boolean
  duplicateGroups?: Array<{ url: string; bookmarks: Bookmark[] }>
  onCleanDuplicates?: () => void
  totalBookmarks?: number
  onReorder?: (newOrder: Bookmark[]) => void
  isTrashView?: boolean
  onRestoreBookmark?: (id: string) => void
  onPermanentDeleteBookmark?: (id: string) => void
  onEmptyTrash?: () => void
  onUpdateBookmark?: (id: string, data: any) => Promise<any>
  formatFilter?: CabinetFormat
  onFormatFilterChange?: (format: CabinetFormat) => void
  isBrokenView?: boolean
  /** Lets the page open a preview from outside the list, such as the command menu. */
  previewBookmark?: Bookmark | null
  onPreviewBookmarkChange?: React.Dispatch<React.SetStateAction<Bookmark | null>>
}

export function BookmarkList({
  title,
  intro,
  back,
  searchQuery,
  onClearSearch,
  viewControls,
  onAddBookmark,
  sortableInParent = false,
  canDragToFolders, reorderMode, onMoveToFolder,
  headerActions,
  accessDescription,
  onOpenSearch,
  displayPreferences,
  bookmarks,
  isBookmarksLoading,
  isBookmarksError = false,
  onRetryBookmarks,
  selectedFolderId,
  selectedTag,
  filterFavorite,
  filterArchived,
  folders,
  availableTags,
  viewMode,
  listSelectionMode,
  selectedBookmarkIds,
  onToggleSelect: toggleSelect,
  onSelectTag,
  onToggleFavorite,
  onTogglePin,
  onToggleArchive,
  onEditBookmark,
  onDeleteBookmark,
  onDuplicateBookmark,
  isDuplicatesView,
  duplicateGroups,
  onCleanDuplicates,
  totalBookmarks,
  onReorder,
  isTrashView,
  onRestoreBookmark,
  onPermanentDeleteBookmark,
  onEmptyTrash,
  onUpdateBookmark,
  formatFilter = "all",
  onFormatFilterChange,
  isBrokenView,
  previewBookmark: controlledPreview,
  onPreviewBookmarkChange,
}: BookmarkListProps) {
  const onToggleSelect = (id: string) => {
    if (bookmarks.find((bookmark) => bookmark.id === id)?.canEdit !== false) toggleSelect(id)
  }
  const [localPreview, setLocalPreview] = React.useState<Bookmark | null>(null)
  const previewBookmark = onPreviewBookmarkChange ? controlledPreview ?? null : localPreview
  const setPreviewBookmark = onPreviewBookmarkChange ?? setLocalPreview
  const [showPreviewDetails, setShowPreviewDetails] = React.useState(true)
  const [mobileDetailsBookmarkId, setMobileDetailsBookmarkId] = React.useState<string | null>(null)
  const [closingDetailsId, setClosingDetailsId] = React.useState<string | null>(null)
  const isMobilePreview = useIsMobile(1024)
  const livePreview = bookmarks.find((item) => item.id === previewBookmark?.id) || previewBookmark
  const showMobileDetails = !!livePreview && (
    livePreview.id === mobileDetailsBookmarkId || (!isImageBookmark(livePreview) && !isPdfBookmark(livePreview))
  )
  const hasInspector = !!onUpdateBookmark && (!isMobilePreview || showMobileDetails)
  const previewDetails = useQuery({
    queryKey: ["bookmark-details", previewBookmark?.id],
    enabled: !!previewBookmark?.isSummary && hasInspector && (showPreviewDetails || isMobilePreview),
    gcTime: 0,
    queryFn: ({ signal }) => {
      if (!previewBookmark) throw new Error("No bookmark selected")
      return getBookmark(previewBookmark.id, signal)
    },
  })
  const fullPreview = previewBookmark?.isSummary ? previewDetails.data : previewBookmark
  const inspectorBookmark = fullPreview ? { ...fullPreview, ...livePreview, notes: fullPreview.notes, noteDocument: fullPreview.noteDocument, isSummary: false } : null
  const inspectorRef = React.useRef<BookmarkInspectorHandle>(null)
  const navigating = React.useRef(false)
  const navigatePreview = async (next: Bookmark | null) => {
    if (navigating.current) return
    navigating.current = true
    try {
      if (await inspectorRef.current?.flush() !== false) setPreviewBookmark(next)
    } finally { navigating.current = false }
  }
  const closeDetails = async () => {
    if (await inspectorRef.current?.flush() === false) return
    if (isMobilePreview) setPreviewBookmark(null)
    else setShowPreviewDetails(false)
  }
  const closePreview = async () => {
    if (!isMobilePreview || !hasInspector || !previewBookmark) {
      await navigatePreview(null)
      return
    }
    if (navigating.current || closingDetailsId === previewBookmark.id) return
    navigating.current = true
    try {
      if (await inspectorRef.current?.flush() !== false) setClosingDetailsId(previewBookmark.id)
    } finally {
      navigating.current = false
    }
  }
  const updatePreview = async (id: string, data: any) => {
    if (!onUpdateBookmark) throw new Error('Bookmark editing is unavailable')
    const result = await onUpdateBookmark(id, data)
    const saved = result?.data?.data ?? result?.data ?? result
    setPreviewBookmark((current) => current?.id !== id ? current : {
      ...current, ...(current.isSummary ? previewDetails.data : {}), ...data,
      isSummary: false,
      tags: data.tags?.map((name: string) => ({ name })) ?? current.tags,
      folder: folders.find((folder) => folder.id === data.folderId) || null,
      ...(saved?.id === id ? saved : {}),
    })
    return result
  }
  const openBookmark = React.useCallback((bookmark: Bookmark, requestMobileDetails = false) => {
    if (editorPath(bookmark) || !bookmark.url) {
      onEditBookmark(bookmark)
    } else {
      setMobileDetailsBookmarkId(requestMobileDetails ? bookmark.id : null)
      setPreviewBookmark(bookmark)
    }
  }, [onEditBookmark, setPreviewBookmark])
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = React.useState(0)
  const previewBookmarks = isDuplicatesView
    ? duplicateGroups?.flatMap((group) => group.bookmarks) ?? []
    : bookmarks
  const previousBookmark = previewBookmark && adjacentPreviewBookmark(previewBookmarks, previewBookmark.id, -1)
  const nextBookmark = previewBookmark && adjacentPreviewBookmark(previewBookmarks, previewBookmark.id, 1)
  const [actionSheetOpen, setActionSheetOpen] = React.useState(false)
  const [actionSheetBookmark, setActionSheetBookmark] = React.useState<
    Bookmark | null
  >(null)
  const openActionSheet = (bookmark: Bookmark) => {
    setActionSheetBookmark(bookmark)
    setActionSheetOpen(true)
  }


  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    setContainerWidth(container.getBoundingClientRect().width)
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(entry.contentRect.width)
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  const activeColumnCount = moodboardColumnCount(containerWidth, displayPreferences?.density)
  const activeGap = moodboardGap(containerWidth, displayPreferences?.density)

  const showTagFilter = !!selectedTag && title !== `#${selectedTag}`

  const getHeaderTitle = () => {
    if (isTrashView) {
      return "Trash"
    }
    if (selectedFolderId) {
      const folderName = folders.find(
        (f) => f.id === selectedFolderId
      )?.name
      return folderName || "Loading..."
    }
    if (selectedTag) {
      return `Tag: ${selectedTag}`
    }
    if (filterFavorite) {
      return "Favorites"
    }
    if (filterArchived) {
      return "Archive"
    }
    return "All items"
  }

  const formatNames = { links: "links", notes: "notes", drawings: "drawings", media: "videos or media", documents: "PDF documents" } as const
  const emptyState: { title: string; description: string; action?: React.ReactNode } = searchQuery
    ? {
        title: `No results for “${searchQuery}”`,
        description: "Try another word, or press ⌘K to search your whole library.",
        action: onClearSearch && <Button variant="outline" onClick={onClearSearch}>Clear search</Button>,
      }
    : isTrashView
      ? { title: "Trash is empty", description: "Items you delete stay here until you empty the trash." }
      : isDuplicatesView
        ? { title: "No duplicates", description: "Every saved link in your library is unique." }
        : isBrokenView
          ? { title: "No broken links", description: "Every checked link is working. Use the refresh button next to Health to check again." }
          : selectedTag
            ? {
                title: `Nothing tagged #${selectedTag} here`,
                description: "Remove the tag filter to see everything in this view.",
                action: <Button variant="outline" onClick={() => onSelectTag("")}>Clear tag filter</Button>,
              }
            : formatFilter !== "all"
              ? {
                  title: `No ${formatNames[formatFilter]} here`,
                  description: "Switch back to all formats to see everything in this view.",
                  action: onFormatFilterChange && <Button variant="outline" onClick={() => onFormatFilterChange("all")}>Show all formats</Button>,
                }
              : filterFavorite
                ? { title: "No favorites yet", description: "Star an item to keep it here for quick access." }
                : filterArchived
                  ? { title: "Archive is empty", description: "Archive items you want to keep but do not need every day." }
                  : selectedFolderId
                    ? {
                        title: intro ? "No items in this folder" : "This folder is empty",
                        description: "Add a bookmark here, or drag items onto this folder in the sidebar.",
                        action: onAddBookmark && <Button onClick={onAddBookmark}><BookmarkSimple data-icon="inline-start" />Add bookmark</Button>,
                      }
                    : {
                        title: "Your library is empty",
                        description: "Save your first link, or press B to add one from anywhere.",
                        action: onAddBookmark && <Button onClick={onAddBookmark}><BookmarkSimple data-icon="inline-start" />Add bookmark</Button>,
                      }

  return (
    <div ref={containerRef} className="@container/collection flex min-w-0 flex-col gap-2 md:gap-4">
      <div className="contents">
        <div className="sticky top-0 z-30 -mx-4 isolate flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background px-4 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {back && (
              <button type="button" onClick={back.onClick} aria-label={back.label} title={back.label}
                className="-ml-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                <CaretLeft className="size-5" />
              </button>
            )}
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h1 className="min-w-0 [overflow-wrap:anywhere] text-2xl font-semibold leading-tight tracking-tight text-foreground">
                {isDuplicatesView ? "Duplicate Groups" : title || getHeaderTitle()}
              </h1>
              <p className="break-words text-sm leading-5 tabular-nums text-muted-foreground" aria-live="polite">
                {isBookmarksLoading ? "Loading your collection…" : isBookmarksError ? "Collection unavailable" : isDuplicatesView
                  ? `${duplicateGroups?.length || 0} duplicate URL groups`
                  : `${(totalBookmarks ?? bookmarks.length).toLocaleString()} ${(totalBookmarks ?? bookmarks.length) === 1 ? "item" : "items"}${searchQuery ? ` matching “${searchQuery}”` : ""}`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onOpenSearch && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-11 gap-1.5 rounded-full px-3 text-sm font-medium md:hidden"
                onClick={onOpenSearch}
                aria-label="Search all bookmarks"
              >
                <MagnifyingGlass className="size-4" aria-hidden="true" />
                Search
              </Button>
            )}
            {isTrashView && bookmarks.length > 0 && onEmptyTrash && <Button variant="outline" size="sm" onClick={onEmptyTrash}><Trash data-icon="inline-start" />Empty Trash</Button>}
          </div>
        </div>

        {!isDuplicatesView ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {onFormatFilterChange && !isTrashView && (
              <div className="max-w-full shrink-0">
                <BookmarkFormatDrawer value={formatFilter} onChange={onFormatFilterChange} className="md:@min-[42rem]/collection:hidden" />
              <ToggleGroup
                type="single"
                value={formatFilter}
                onValueChange={(val) => {
                  if (isCabinetFormat(val)) onFormatFilterChange(val)
                }}
                spacing={1}
                className="hidden w-max rounded-full bg-secondary p-1 [&_[data-slot=toggle-group-item]]:rounded-full [&_[data-slot=toggle-group-item]]:sm:h-7 [&_[data-state=on]]:bg-background [&_[data-state=on]]:text-foreground [&_[data-state=on]]:hover:bg-background md:@min-[42rem]/collection:flex"
                aria-label="Filter by format"
              >
                <ToggleGroupItem value="all" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="All formats">
                  All
                </ToggleGroupItem>
                <ToggleGroupItem value="links" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="Links only">
                  <LinkSimple className="size-3.5" data-icon="inline-start" />
                  <span>Links</span>
                </ToggleGroupItem>
                <ToggleGroupItem value="notes" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="Notes only">
                  <FileText className="size-3.5" data-icon="inline-start" />
                  <span>Notes</span>
                </ToggleGroupItem>
                <ToggleGroupItem value="drawings" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="Drawings only">
                  <Scribble className="size-3.5" data-icon="inline-start" />
                  <span>Drawings</span>
                </ToggleGroupItem>
                <ToggleGroupItem value="media" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="Media only">
                  <VideoCamera className="size-3.5" data-icon="inline-start" />
                  <span>Media</span>
                </ToggleGroupItem>
                <ToggleGroupItem value="documents" className="h-11 px-3 text-sm font-medium sm:h-8 sm:px-2.5 sm:text-xs" aria-label="PDFs and documents only">
                  <FilePdf className="size-3.5" data-icon="inline-start" />
                  <span>PDFs</span>
                </ToggleGroupItem>
              </ToggleGroup>
              </div>
            )}

            <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">
              {viewControls}
              {headerActions}
            </div>
          </div>
        ) : (
          (viewControls || headerActions) && (
            <div className="ml-auto flex items-center gap-2">
              {viewControls}
              {headerActions}
            </div>
          )
        )}

        {accessDescription && <p className="min-w-0 [overflow-wrap:anywhere] text-xs leading-relaxed text-muted-foreground">{accessDescription}</p>}

        {(showTagFilter || searchQuery) && (
          <div className="flex flex-wrap items-center gap-2 pt-1" aria-label="Active filters">
            <span className="text-xs text-muted-foreground">Filtered by:</span>
            {showTagFilter && (
              <Badge
                variant="outline"
                className="flex items-center gap-1.5 rounded-md border-library-olive/30 bg-library-highlight px-2 py-0.5 text-xs text-library-olive"
              >
                <span>#{selectedTag}</span>
                <button
                  type="button"
                  onClick={() => onSelectTag("")}
                  className="cursor-pointer hover:opacity-80"
                  aria-label={`Clear #${selectedTag} filter`}
                  title="Clear tag filter"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {searchQuery && (
              <Badge
                variant="outline"
                className="flex items-center gap-1.5 rounded-md border-border bg-muted/40 px-2 py-0.5 text-xs text-foreground"
              >
                <span>“{searchQuery}”</span>
                {onClearSearch && (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="cursor-pointer hover:opacity-80"
                    aria-label="Clear search query"
                    title="Clear search"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </Badge>
            )}
          </div>
        )}
      </div>

      {intro}
      {intro && (
        <h2 className="flex min-h-11 items-center border-t border-border px-1 text-sm font-medium text-muted-foreground">
          Bookmarks
        </h2>
      )}
      {isBookmarksLoading ? (
        <div role="status" aria-label="Loading bookmarks">
          <span className="sr-only">Loading bookmarks...</span>
          <Skeleton
            aria-hidden="true"
            className={
              viewMode === "list"
                ? "divide-y divide-border rounded-lg border border-border bg-transparent motion-reduce:animate-none"
                : "grid gap-3 bg-transparent motion-reduce:animate-none"
            }
            style={
              viewMode === "moodboard"
                ? {
                    gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))`,
                  }
                : undefined
            }
          >
            {Array.from({ length: 6 }, (_, index) =>
              viewMode === "list" ? (
                <div key={index} className="flex h-11 items-center gap-3 px-3">
                  <div className="size-4 shrink-0 bg-muted" />
                  <div className="h-3 w-1/2 bg-muted" />
                  <div className="ml-auto hidden h-3 w-20 bg-muted sm:block" />
                  <div className="size-5 shrink-0 bg-muted" />
                </div>
              ) : (
                <div
                  key={index}
                  className="flex flex-col overflow-hidden rounded-lg border border-border"
                >
                  <div className="aspect-[4/3] bg-muted" />
                  <div className="flex flex-col gap-3 p-4">
                    <div className="h-3 w-3/4 bg-muted" />
                    <div className="h-3 w-full bg-muted" />
                    <div className="h-3 w-1/2 bg-muted" />
                  </div>
                </div>
              )
            )}
          </Skeleton>
        </div>
      ) : isBookmarksError ? (
        <Empty role="alert" className="rounded-lg border border-border bg-card p-10">
          <EmptyHeader>
            <EmptyTitle role="heading" aria-level={2}>Could not load bookmarks</EmptyTitle>
            <EmptyDescription>
              Your bookmarks could not be loaded. Please try again.
            </EmptyDescription>
          </EmptyHeader>
          {onRetryBookmarks && <Button variant="outline" onClick={onRetryBookmarks}>Try again</Button>}
        </Empty>
      ) : (isDuplicatesView ? !duplicateGroups?.length : bookmarks.length === 0) ? (
        <Empty className="rounded-lg border border-dashed border-border bg-card p-10">
          <EmptyHeader>
            <EmptyTitle role="heading" aria-level={2}>{emptyState.title}</EmptyTitle>
            <EmptyDescription>{emptyState.description}</EmptyDescription>
          </EmptyHeader>
          {emptyState.action}
        </Empty>
      ) : isDuplicatesView ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between border border-brand-border bg-brand-charcoal/5 p-3.5">
            <span className="text-sm text-foreground">
              Found {duplicateGroups?.length || 0} duplicate URL groups.
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={onCleanDuplicates}
              className="hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            >
              Auto-Clean Duplicates
            </Button>
          </div>

          {duplicateGroups?.map((group, index) => (
            <Card
              key={index}
              className="flex flex-col gap-4 p-4 shadow-none"
            >
              <div className="flex items-center justify-between border-b border-brand-border pb-2">
                <span className="max-w-xl truncate text-xs text-muted-foreground">
                  URL: {group.url}
                </span>
                <Badge
                  variant="outline"
                  className="shrink-0 border-none bg-muted text-xs"
                >
                  {group.bookmarks.length} instances
                </Badge>
              </div>
              {viewMode === "moodboard" ? (
                <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))` }}>
                  {group.bookmarks.map((bookmark) => (
                    <MoodboardCard
                      onTogglePin={onTogglePin}
                      displayPreferences={displayPreferences}
                      key={bookmark.id}
                      bookmark={bookmark}
                      folders={folders}
                      onSelectTag={onSelectTag}
                      onToggleFavorite={onToggleFavorite}
                      onToggleArchive={onToggleArchive}
                      onEditBookmark={onEditBookmark}
                      onDeleteBookmark={onDeleteBookmark}
                      onDuplicateBookmark={onDuplicateBookmark}
                      getHostname={getHostname}
                      onInspectBookmark={openBookmark}
                      hasSelectedItems={selectedBookmarkIds.length > 0}
                      isSelected={selectedBookmarkIds.includes(bookmark.id)}
                      onToggleSelect={() => onToggleSelect(bookmark.id)}
                    />
                  ))}
                </div>
              ) : (
                <BookmarkListView
                  onTogglePin={onTogglePin}
                  displayPreferences={displayPreferences}
                  bookmarks={group.bookmarks}
                  onInspectBookmark={openBookmark}
                  selectedBookmarkIds={selectedBookmarkIds}
                  onToggleSelect={onToggleSelect}
                  onSelectTag={onSelectTag}
                  onToggleFavorite={onToggleFavorite}
                  onToggleArchive={onToggleArchive}
                  onEditBookmark={onEditBookmark}
                  onDeleteBookmark={onDeleteBookmark}
                  onDuplicateBookmark={onDuplicateBookmark}
                  getHostname={getHostname}
                />
              )}
            </Card>
          ))}
        </div>
      ) : (
        <div>
          {viewMode === "list" ? (
            <BookmarkListView
              sortableInParent={sortableInParent}
              canDragToFolders={canDragToFolders}
              reorderMode={reorderMode}
              onMoveToFolder={onMoveToFolder}
              onTogglePin={onTogglePin}
              displayPreferences={displayPreferences}
              bookmarks={bookmarks}
              selectedBookmarkIds={selectedBookmarkIds}
              selectionMode={listSelectionMode}
              onToggleSelect={onToggleSelect}
              onSelectTag={onSelectTag}
              onToggleFavorite={onToggleFavorite}
              onToggleArchive={onToggleArchive}
              onEditBookmark={onEditBookmark}
              onDeleteBookmark={onDeleteBookmark}
              onDuplicateBookmark={onDuplicateBookmark}
              getHostname={getHostname}
              onReorder={onReorder}
              isTrashView={isTrashView}
              onRestoreBookmark={onRestoreBookmark}
              onPermanentDeleteBookmark={onPermanentDeleteBookmark}
              onOpenActionSheet={reorderMode ? undefined : openActionSheet}
              onInspectBookmark={openBookmark}
            />
          ) : (
            <BookmarkMoodboardView
              selectionMode={listSelectionMode}
              onTogglePin={onTogglePin}
              contextFolderId={selectedFolderId}
              gap={activeGap}
              sortableInParent={sortableInParent}
              canDragToFolders={canDragToFolders}
              reorderMode={reorderMode}
              onMoveToFolder={onMoveToFolder}
              displayPreferences={displayPreferences}
              bookmarks={bookmarks}
              folders={folders}
              activeColumnCount={activeColumnCount}
              selectedBookmarkIds={selectedBookmarkIds}
              onToggleSelect={onToggleSelect}
              onSelectTag={onSelectTag}
              onToggleFavorite={onToggleFavorite}
              onToggleArchive={onToggleArchive}
              onEditBookmark={onEditBookmark}
              onDeleteBookmark={onDeleteBookmark}
              onDuplicateBookmark={onDuplicateBookmark}
              getHostname={getHostname}
              onReorder={onReorder}
              isTrashView={isTrashView}
              onRestoreBookmark={onRestoreBookmark}
              onPermanentDeleteBookmark={onPermanentDeleteBookmark}
              onOpenActionSheet={reorderMode ? undefined : openActionSheet}
              onInspectBookmark={openBookmark}
            />
          )}
        </div>
      )}

      {previewBookmark?.url && (
        <BookmarkWebview
          key={previewBookmark.id}
          bookmark={{ ...previewBookmark, ...livePreview, url: livePreview?.url ?? previewBookmark.url }}
          onClose={() => void closePreview()}
          detailsClosing={closingDetailsId === previewBookmark.id}
          onDetailsClosed={() => {
            setClosingDetailsId(null)
            setMobileDetailsBookmarkId(null)
            setPreviewBookmark((current) => current?.id === previewBookmark.id ? null : current)
          }}
          showDetails={showPreviewDetails}
          onToggleDetails={() => { if (showPreviewDetails) void closeDetails(); else setShowPreviewDetails(true) }}
          inspector={hasInspector ? inspectorBookmark ? (
            <BookmarkInspector
              ref={inspectorRef}
              key={previewBookmark.id}
              bookmark={inspectorBookmark}
              folders={folders}
              availableTags={availableTags}
              onCloseWithDraft={() => {
                if (isMobilePreview) setClosingDetailsId(previewBookmark.id)
                else setPreviewBookmark(null)
              }}
              onUpdateBookmark={updatePreview}
              onDeleteBookmark={(id) => {
                setMobileDetailsBookmarkId(null)
                setPreviewBookmark(null)
                onDeleteBookmark(id)
              }}
              onToggleFavorite={onToggleFavorite}
              onTogglePin={onTogglePin}
              onToggleArchive={onToggleArchive}
              className="h-full w-full border-0 lg:w-96 lg:shrink-0"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-5 lg:w-96 lg:shrink-0" role="status">
              {previewDetails.isError ? <><p>Details could not be loaded.</p><Button variant="outline" onClick={() => void previewDetails.refetch()}>Retry</Button></> : <p>Loading details…</p>}
            </div>
          ) : undefined}
          onPrevious={previousBookmark ? () => void navigatePreview(previousBookmark) : undefined}
          onNext={nextBookmark ? () => void navigatePreview(nextBookmark) : undefined}
        />
      )}

      {/* Mobile Native Bottom Action Sheet for Bookmark Actions */}
      <BookmarkActionSheet
        onMoveToFolder={onMoveToFolder}
        onSelectBookmark={(bookmark) => onToggleSelect(bookmark.id)}
        onInspectBookmark={(bookmark) => openBookmark(bookmark, true)}
        onToggleFavorite={onToggleFavorite}
        onTogglePin={onTogglePin}
        open={actionSheetOpen}
        onOpenChange={setActionSheetOpen}
        onAfterClose={() => setActionSheetBookmark(null)}
        bookmark={bookmarks.find((b) => b.id === actionSheetBookmark?.id) || actionSheetBookmark}
        onEditBookmark={onEditBookmark}
        onDuplicateBookmark={onDuplicateBookmark}
        onToggleArchive={onToggleArchive}
        onDeleteBookmark={onDeleteBookmark}
        isTrashView={isTrashView}
        onRestoreBookmark={onRestoreBookmark}
        onPermanentDeleteBookmark={onPermanentDeleteBookmark}
      />
    </div>
  )
}
