"use client"

import type { Bookmark } from "@/lib/api-model"
import React from "react"
import { useDndContext } from "@dnd-kit/core"
import { Masonry, MasonryItem } from "@/components/ui/masonry"
import { bookmarkCollisionDetection, bookmarkOverlayModifiers, bookmarkTouchDragActivation, masonrySortingStrategy } from "@/lib/bookmark-sortable"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { type DisplayPreferences } from "./display-preferences"
import { Sortable, SortableContent, SortableItem, SortableOverlay } from "@/components/ui/sortable"
import { MoodboardCard } from "./moodboard-card"
import type { MoodboardCardProps } from "./moodboard-card"
export { MoodboardCard }

export function MoodboardDragPreview({ bookmark, count, children }: {
  bookmark: Bookmark
  count: number
  children: React.ReactNode
}) {
  const { over } = useDndContext()
  return (
    <div inert aria-hidden="true" className="pointer-events-none">
      {over?.data.current?.type === "folder" ? (
        <Badge variant="secondary" className="max-w-44">
          <span className="truncate">{count > 1 ? `${count} bookmarks` : bookmark.title || "Bookmark"}</span>
        </Badge>
      ) : children}
    </div>
  )
}

interface BookmarkMoodboardViewProps {
  /** Dashboard shares its drag context with sidebar folder targets. */
  canDragToFolders?: boolean
  reorderMode?: boolean
  onMoveToFolder?: (bookmark: Bookmark) => void
  sortableInParent?: boolean
  onTogglePin?: (bookmark: Bookmark) => void
  displayPreferences?: DisplayPreferences
  bookmarks: Bookmark[]
  folders?: NonNullable<Bookmark["folder"]>[]
  /** The folder being browsed; its name is redundant on its own cards. */
  contextFolderId?: string
  activeColumnCount: number
  /** Space between cards; defaults to the density's desktop spacing. */
  gap?: number
  selectedBookmarkIds: string[]
  selectionMode?: boolean
  onToggleSelect: (id: string) => void
  onSelectTag: (tagName: string) => void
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

const NO_SELECTION: string[] = []

type GridCardProps = Omit<MoodboardCardProps, "onToggleSelect"> & { onToggleSelect: (id: string) => void }

/** Re-renders only when its own bookmark, selection state or a (stable) handler changes. */
const GridCard = React.memo(function GridCard({ onToggleSelect, ...props }: GridCardProps) {
  const id = props.bookmark.id
  const toggle = React.useCallback(() => onToggleSelect(id), [onToggleSelect, id])
  return <MoodboardCard {...props} onToggleSelect={toggle} />
})

export function BookmarkMoodboardView({
  sortableInParent = false,
  onTogglePin,
  displayPreferences,
  bookmarks,
  folders,
  contextFolderId,
  activeColumnCount,
  gap,
  selectedBookmarkIds,
  selectionMode = false,
  onToggleSelect,
  onSelectTag,
  onToggleFavorite,
  onToggleArchive,
  onEditBookmark,
  onDeleteBookmark,
  onDuplicateBookmark,
  getHostname,
  onReorder,
  isTrashView,
  onRestoreBookmark,
  onPermanentDeleteBookmark,
  canDragToFolders = true, reorderMode, onMoveToFolder,
  onOpenActionSheet,
  onInspectBookmark,
}: BookmarkMoodboardViewProps) {
  const canSort = !isTrashView && !!onReorder
  // The dashboard's drag context includes the sidebar folders, so cards can be moved there under any sort.
  const canDragToFolder = sortableInParent && canDragToFolders && !isTrashView
  const hasSelectedItems = selectionMode || selectedBookmarkIds.length > 0
  const canDragBookmark = (bookmark: Bookmark) =>
    bookmark.canEdit !== false && (canDragToFolder || (canSort && !bookmark.isPinned))
  const renderCard = (bookmark: Bookmark) => {
    const isSelected = selectedBookmarkIds.includes(bookmark.id)
    return (
      <GridCard
        nativeDrag={false}
        onTogglePin={onTogglePin}
        displayPreferences={displayPreferences}
        bookmark={bookmark}
        folders={folders}
        contextFolderId={contextFolderId}
        onSelectTag={onSelectTag}
        onToggleFavorite={onToggleFavorite}
        onToggleArchive={onToggleArchive}
        onEditBookmark={onEditBookmark}
        onDeleteBookmark={onDeleteBookmark}
        onDuplicateBookmark={onDuplicateBookmark}
        getHostname={getHostname}
        isSelected={isSelected}
        hasSelectedItems={hasSelectedItems}
        // Only a selected card reads the selection (to drag the whole group), so the others keep a stable prop.
        selectedBookmarkIds={isSelected ? selectedBookmarkIds : NO_SELECTION}
        onToggleSelect={onToggleSelect}
        isTrashView={isTrashView}
        onRestoreBookmark={onRestoreBookmark}
        onPermanentDeleteBookmark={onPermanentDeleteBookmark}
        onOpenActionSheet={onOpenActionSheet}
        onMoveToFolder={onMoveToFolder}
        onInspectBookmark={onInspectBookmark}
      />
    )
  }
  const content = (
    <>
      <SortableContent withoutSlot>
        <Masonry columnCount={activeColumnCount} gap={gap ?? (displayPreferences?.density === "visual" ? 20 : 12)} linear virtualize={false}>
          {bookmarks.map((bookmark) => (
            <MasonryItem key={bookmark.id}>
              <SortableItem
                value={bookmark.id}
                asHandle={canDragBookmark(bookmark)}
                disabled={!canDragBookmark(bookmark)}
                onClickCapture={(event) => {
                  if (!reorderMode) return
                  event.preventDefault()
                  event.stopPropagation()
                }}
                aria-label={`Reorder ${bookmark.title || "bookmark"}`}
                className={cn("w-full rounded-md data-dragging:opacity-30", canSort && "data-sort-over:ring-2 data-sort-over:ring-primary")}
              >
                {renderCard(bookmark)}
              </SortableItem>
            </MasonryItem>
          ))}
        </Masonry>
      </SortableContent>
      <SortableOverlay dropAnimation={null} modifiers={bookmarkOverlayModifiers} style={{ pointerEvents: "none" }}>
        {({ value }) => {
          const bookmark = bookmarks.find((item) => item.id === value)
          return bookmark ? (
            <MoodboardDragPreview
              bookmark={bookmark}
              count={selectedBookmarkIds.includes(bookmark.id) ? selectedBookmarkIds.length : 1}
            >
              {renderCard(bookmark)}
            </MoodboardDragPreview>
          ) : null
        }}
      </SortableOverlay>
    </>
  )
  return sortableInParent ? content : (
    <Sortable
      value={bookmarks}
      onValueChange={onReorder}
      getItemValue={(item) => item.id}
      orientation="mixed"
      strategy={masonrySortingStrategy}
      collisionDetection={bookmarkCollisionDetection}
      touchActivationConstraint={bookmarkTouchDragActivation}
    >
      {content}
    </Sortable>
  )
}
