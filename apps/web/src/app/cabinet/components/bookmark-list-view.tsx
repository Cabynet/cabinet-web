import type { Bookmark } from "@/lib/api-model"
import React from "react"
import { SearchHighlight } from "./search-highlight"
import { cn } from "@/lib/utils"
import { startBookmarkDrag } from "@/lib/bookmark-drag"
import { bookmarkOverlayModifiers, bookmarkTouchDragActivation } from "@/lib/bookmark-sortable"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Star, PushPin, Archive, Trash, Copy, DotsThreeVertical, LinkSimple, ArrowCounterClockwise, ArrowSquareOut, CheckSquare, FileText, FilePdf, FolderSimple, Scribble, Eye } from "@phosphor-icons/react"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { toast } from "@/components/ui/sonner"
import { isDrawingBookmark, isNoteBookmark, isVideoBookmark, isPdfBookmark, itemAccess } from "@/lib/bookmark-kind"
import { activateBookmark, bookmarkOriginalHref } from "@/lib/bookmark-click"
import { defaultDisplayPreferences, effectiveDisplayPreferences, type DisplayPreferences } from "./display-preferences"
import { verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Sortable, SortableContent, SortableItem, SortableOverlay } from "@/components/ui/sortable"
import { MoodboardDragPreview } from "./bookmark-moodboard-view"
import { HoldActionSurface } from "./hold-action-gesture"

interface BookmarkListViewProps {
  /** Dashboard shares its drag context with sidebar folder targets. */
  canDragToFolders?: boolean
  reorderMode?: boolean
  onMoveToFolder?: (bookmark: Bookmark) => void
  sortableInParent?: boolean
  displayPreferences?: DisplayPreferences
  bookmarks: Bookmark[]
  selectedBookmarkIds: string[]
  selectionMode?: boolean
  onToggleSelect: (id: string) => void
  onSelectTag: (tagName: string) => void
  onTogglePin?: (bookmark: Bookmark) => void
  onToggleFavorite: (bookmark: Bookmark) => void
  onToggleArchive: (bookmark: Bookmark) => void
  onEditBookmark: (bookmark: Bookmark) => void
  onDeleteBookmark: (id: string) => void
  onDuplicateBookmark: (bookmark: Bookmark) => void
  getHostname: (url: string) => string
  onReorder?: (newOrder: Bookmark[]) => void
  isTrashView?: boolean
  onRestoreBookmark?: (id: string) => void
  onPermanentDeleteBookmark?: (id: string) => void
  onOpenActionSheet?: (bookmark: Bookmark) => void
  onInspectBookmark?: (bookmark: Bookmark) => void
}

export function BookmarkListView({
  sortableInParent = false, displayPreferences, bookmarks, selectedBookmarkIds, selectionMode = selectedBookmarkIds.length > 0, onToggleSelect, onSelectTag,
  onToggleFavorite, onTogglePin, onToggleArchive, onEditBookmark, onDeleteBookmark,
  onDuplicateBookmark, getHostname, onReorder, isTrashView, onRestoreBookmark,
  canDragToFolders = true, reorderMode, onMoveToFolder,
  onPermanentDeleteBookmark, onOpenActionSheet, onInspectBookmark,
}: BookmarkListViewProps) {
  const preferences = effectiveDisplayPreferences(displayPreferences ?? defaultDisplayPreferences)
  const handleCopyUrl = (url: string, event: React.MouseEvent) => {
    event.stopPropagation()
    navigator.clipboard?.writeText(url)
    toast.success("URL copied to clipboard")
  }

  const canSort = !isTrashView && !!onReorder
  // The dashboard's drag context includes the sidebar folders, so rows can be moved there under any sort.
  const canDragToFolder = sortableInParent && canDragToFolders && !isTrashView
  const canDragBookmark = (bookmark: Bookmark) =>
    bookmark.canEdit !== false && (canDragToFolder || (canSort && !bookmark.isPinned))

  const content = (
    <>
      <SortableContent strategy={sortableInParent ? verticalListSortingStrategy : undefined} className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
        {bookmarks.map((bookmark: Bookmark) => {
          const hostname = getHostname(bookmark.url ?? "")
          const isSelected = selectedBookmarkIds.includes(bookmark.id)
          const isNote = isNoteBookmark(bookmark)
          const isDrawing = isDrawingBookmark(bookmark)
          const isPdf = isPdfBookmark(bookmark)
          const inCabinet = isNote || isDrawing
          const isVideo = isVideoBookmark(bookmark)
          const access = itemAccess(bookmark)
          const own = access === "owner"
          const originalHref = bookmarkOriginalHref(bookmark)
          const activate = (event: React.MouseEvent) =>
            activateBookmark(event, {
              bookmark,
              selectionMode,
              onToggleSelect: () => onToggleSelect(bookmark.id),
              onOpen: () => (onInspectBookmark ?? onEditBookmark)(bookmark),
              openDirectly: preferences.openLinksDirectly,
            })
          const date = bookmark.createdAt ? new Date(bookmark.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""
          const renderActions = (Item: typeof DropdownMenuItem, Separator: typeof DropdownMenuSeparator) => <>
                          {!inCabinet && originalHref && <Item asChild><a href={originalHref} target="_blank" rel="noopener noreferrer"><ArrowSquareOut />Open original</a></Item>}
                          <Item onClick={() => (onInspectBookmark ?? onEditBookmark)(bookmark)}><Eye />View details</Item>
                          {!inCabinet && bookmark.url && <Item onClick={(event) => handleCopyUrl(bookmark.url ?? "", event)}><LinkSimple />Copy link</Item>}
                          {own && <Item onSelect={() => onToggleSelect(bookmark.id)}><CheckSquare />{isSelected ? "Deselect" : "Select"}</Item>}
                          {bookmark.canEdit !== false && onMoveToFolder && <Item onSelect={() => onMoveToFolder(bookmark)}><FolderSimple />Move to folder</Item>}
                          {own && onTogglePin && <Item onSelect={() => onTogglePin(bookmark)}><PushPin />{bookmark.isPinned ? "Unpin bookmark" : "Pin to top"}</Item>}
                          {!isDrawing && <Item onClick={() => onDuplicateBookmark(bookmark)}><Copy />Duplicate</Item>}
                          {own && <Item onClick={() => onToggleArchive(bookmark)}><Archive />{bookmark.isArchived ? "Unarchive" : "Archive"}</Item>}
                          <Separator />
                          <Item variant="destructive" onClick={() => onDeleteBookmark(bookmark.id)}><Trash />Move to Trash</Item>
          </>

          return (
            <SortableItem key={bookmark.id} value={bookmark.id}
              asHandle={canDragBookmark(bookmark)}
              disabled={!canDragBookmark(bookmark)}
                onClickCapture={(event) => {
                  if (!reorderMode) return
                  event.preventDefault()
                  event.stopPropagation()
                }}
              data-readonly={access === "viewer"}
              aria-label={`Reorder ${bookmark.title || "bookmark"}`}
              className={cn(
                "group/item flex items-center justify-between gap-3 bg-card px-4 transition-colors hover:bg-muted/30 data-dragging:opacity-50 [&[data-readonly=true]_[data-bookmark-actions]]:hidden",
                preferences.density === "compact" ? "min-h-14 py-2 text-sm" : "min-h-20 py-4 text-base",
                isSelected && "bg-library-highlight",
              )}
              // Outside the dashboard (e.g. duplicate groups) folders only accept native drags.
              draggable={!sortableInParent && bookmark.canEdit !== false}
              onDragStart={(event) => {
                const ids = isSelected && selectedBookmarkIds.length > 0 ? selectedBookmarkIds : [bookmark.id]
                startBookmarkDrag(event, ids, bookmark.title || hostname || "Bookmark")
              }}
            >
              <HoldActionSurface
                enabled={!!onOpenActionSheet}
                onHold={() => onOpenActionSheet?.(bookmark)}
                onClick={activate}
                className="flex w-full min-w-0 items-center justify-between gap-3"
              >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {own && selectionMode && <div data-bookmark-actions onClick={(event) => event.stopPropagation()} className="shrink-0">
                  <Checkbox checked={isSelected} onCheckedChange={() => onToggleSelect(bookmark.id)} aria-label={`Select ${bookmark.title || "bookmark"}`} />
                </div>}
                {preferences.showImage && <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
                  {isDrawing ? <Scribble /> : isNote ? <FileText /> : isPdf ? <FilePdf className="size-5 text-destructive" /> : <img src={bookmark.faviconUrl || `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`} alt="" loading="lazy" decoding="async" className="size-5 object-contain" onError={(event) => { event.currentTarget.style.visibility = "hidden" }} />}
                </span>}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {preferences.showTitle && (inCabinet ? <button type="button" onClick={activate} title={bookmark.title || (isDrawing ? "Untitled drawing" : "Untitled note")} className="text-left font-medium text-foreground [overflow-wrap:anywhere] hover:underline sm:truncate"><SearchHighlight text={bookmark.title || (isDrawing ? "Untitled drawing" : "Untitled note")} /></button> : <a href={originalHref || undefined} title={bookmark.title || bookmark.url || undefined} target="_blank" rel="noopener noreferrer" draggable={false} onClick={activate} className="font-medium text-foreground underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-ring sm:truncate"><SearchHighlight text={bookmark.title || bookmark.url} /></a>)}
                  {preferences.showDescription && (isNote ? bookmark.notes : bookmark.description) && <p className={cn("line-clamp-1 text-muted-foreground", preferences.density === "compact" ? "text-xs" : "text-sm")}>{isNote ? bookmark.notes : bookmark.description}</p>}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {preferences.showWebsite && hostname && <span className="max-w-full truncate">{hostname}</span>}
                    {preferences.showFolder && bookmark.folder && <span className="flex min-w-0 items-center gap-1"><FolderSimple className="size-3" /><span className="truncate">{bookmark.folder.name}</span></span>}
                    {bookmark.isFavorite && <span className="flex items-center gap-1 text-amber-500 dark:text-amber-400" title="Favorite"><Star className="size-3" weight="fill" /></span>}
                    {preferences.showDate && date && <time dateTime={bookmark.createdAt} title="Date added" className="tabular-nums md:hidden">{date}</time>}
                    {(inCabinet || isVideo || isPdf) && <Badge variant="secondary">{isDrawing ? "Drawing" : isNote ? "Note" : isPdf ? "PDF" : "Video"}</Badge>}
                    {bookmark.tags?.slice(0, 2).map((tag) => <button type="button" key={tag.id || tag.name} onClick={(event) => { event.stopPropagation(); onSelectTag(tag.name) }} className="hover:text-library-olive focus-visible:outline-2 focus-visible:outline-ring">#{tag.name}</button>)}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {preferences.showDate && date && <time dateTime={bookmark.createdAt} title="Date added" className="hidden text-xs tabular-nums text-muted-foreground md:inline-block">{date}</time>}
                <div data-bookmark-actions onClick={(event) => event.stopPropagation()} className={cn("flex items-center gap-0.5 transition-opacity sm:group-hover/item:opacity-100 sm:focus-within:opacity-100", !bookmark.isPinned && "sm:opacity-0")}>
                  {isTrashView ? <>
                    <Button onClick={() => onRestoreBookmark?.(bookmark.id)} variant="ghost" size="icon" title="Restore" aria-label="Restore"><ArrowCounterClockwise /></Button>
                    <Button onClick={() => onPermanentDeleteBookmark?.(bookmark.id)} variant="ghost" size="icon" title="Delete permanently" aria-label="Delete permanently"><Trash /></Button>
                  </> : <>
                    {own && <Button onClick={() => onToggleFavorite(bookmark)} variant="ghost" size="icon" className={cn("hidden sm:inline-flex", bookmark.isFavorite ? "opacity-100" : "sm:opacity-0 sm:group-hover/item:opacity-100 sm:focus-within:opacity-100")} title={bookmark.isFavorite ? "Unfavorite" : "Favorite"}><Star className={cn(bookmark.isFavorite && "text-amber-500 dark:text-amber-400")} weight={bookmark.isFavorite ? "fill" : "regular"} /></Button>}
                    {bookmark.isPinned && <PushPin role="img" aria-label="Pinned" weight="fill" className="size-4 shrink-0 text-library-olive" />}
                    {onOpenActionSheet && <Button type="button" onClick={() => onOpenActionSheet(bookmark)} variant="ghost" size="icon" className="ml-auto size-8 md:hidden" aria-label="Bookmark actions"><DotsThreeVertical /></Button>}
                    <div className={onOpenActionSheet ? "hidden md:inline-flex" : "inline-flex"}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" title="More actions" className="max-md:size-11"><DotsThreeVertical /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48"><DropdownMenuGroup>
                          {renderActions(DropdownMenuItem, DropdownMenuSeparator)}
                        </DropdownMenuGroup></DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </>}
                </div>
              </div>
              </HoldActionSurface>
            </SortableItem>
          )
        })}
      </SortableContent>
      {sortableInParent && (
        <SortableOverlay dropAnimation={null} modifiers={bookmarkOverlayModifiers} style={{ pointerEvents: "none" }}>
          {({ value }) => {
            const bookmark = bookmarks.find((item) => item.id === value)
            if (!bookmark) return null
            const count = selectedBookmarkIds.includes(bookmark.id) ? selectedBookmarkIds.length : 1
            return (
              <MoodboardDragPreview bookmark={bookmark} count={count}>
                <div className="flex max-w-md items-center gap-2 truncate rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium shadow-lg">
                  {count > 1 ? `${count} bookmarks` : bookmark.title || getHostname(bookmark.url ?? "") || "Bookmark"}
                </div>
              </MoodboardDragPreview>
            )
          }}
        </SortableOverlay>
      )}
    </>
  )
  return sortableInParent ? content : (
    <Sortable
      value={bookmarks}
      onValueChange={(items) => onReorder?.(items)}
      getItemValue={(item) => item.id}
      orientation="vertical"
      touchActivationConstraint={bookmarkTouchDragActivation}
    >
      {content}
    </Sortable>
  )
}
