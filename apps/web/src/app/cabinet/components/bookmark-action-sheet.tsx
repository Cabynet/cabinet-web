"use client"

import type { Bookmark } from "@/lib/api-model"
import React from "react"
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  useDrawerCloseAction,
  DrawerDescription,
} from "@/components/ui/drawer"
import {
  ArrowSquareOut,
  LinkSimple,
  Copy,
  Archive,
  PushPin,
  Trash,
  ArrowCounterClockwise,
  Star,
  CheckSquare,
  Eye,
} from "@phosphor-icons/react"
import { toast } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"
import { isDrawingBookmark, isNoteBookmark, itemAccess } from "@/lib/bookmark-kind"

interface BookmarkActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAfterClose?: () => void
  bookmark: Bookmark | null
  onEditBookmark: (bookmark: Bookmark) => void
  onDuplicateBookmark: (bookmark: Bookmark) => void
  onTogglePin?: (bookmark: Bookmark) => void
  onToggleFavorite?: (bookmark: Bookmark) => void
  onSelectBookmark?: (bookmark: Bookmark) => void
  onInspectBookmark?: (bookmark: Bookmark) => void
  onToggleArchive: (bookmark: Bookmark) => void
  onDeleteBookmark: (id: string) => void
  isTrashView?: boolean
  onRestoreBookmark?: (id: string) => void
  onPermanentDeleteBookmark?: (id: string) => void
}

export function BookmarkActionSheet({
  open,
  onOpenChange,
  onAfterClose,
  bookmark,
  onEditBookmark,
  onDuplicateBookmark,
  onToggleArchive,
  onTogglePin,
  onToggleFavorite,
  onSelectBookmark,
  onInspectBookmark,
  onDeleteBookmark,
  isTrashView,
  onRestoreBookmark,
  onPermanentDeleteBookmark,
}: BookmarkActionSheetProps) {
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => onOpenChange(false))
  if (!bookmark) return null

  // Notes and drawings have no outside page to open or link to copy.
  const isNote = isNoteBookmark(bookmark) || isDrawingBookmark(bookmark)
  const isDrawing = isDrawingBookmark(bookmark)
  // Others' items in a folder you edit: content edits and Trash only.
  const own = itemAccess(bookmark) === "owner"

  const getHostname = (url: string) => {
    try {
      return new URL(url).hostname
    } catch {
      return url
    }
  }

  const hostname = getHostname(bookmark.url ?? "")
  const isStorageHost = /\.(?:r2\.dev|r2\.cloudflarestorage\.com)$/i.test(hostname)
  const showSource = hostname && !isNote && bookmark.type !== "FILE" && !isStorageHost
  const title = bookmark.title || (showSource ? hostname : isDrawing ? "Untitled drawing" : isNote ? "Untitled note" : "Untitled file")

  const handleCopy = () => {
    if (!bookmark.url) return
    navigator.clipboard?.writeText(bookmark.url)
    toast.success("Link copied")
    onOpenChange(false)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent onCloseAutoFocus={() => { onAfterClose?.(); runAfterClose() }} className="overflow-clip border-border bg-card pb-[calc(env(safe-area-inset-bottom)+1rem)] data-[vaul-drawer-direction=bottom]:max-h-[90dvh]">
        {/* Bookmark Meta Header */}
        <DrawerHeader className="shrink-0 border-b border-brand-border px-5 py-3.5 text-left">
          {showSource && <div className="flex items-center gap-2">
            <img
              src={`https://www.google.com/s2/favicons?domain=${hostname}&sz=32`}
              alt=""
              className="size-4 shrink-0 rounded-sm object-contain"
              onError={(e) => {
                ;(e.target as HTMLElement).style.display = "none"
              }}
            />
            <span className="text-xs text-muted-foreground">
              {hostname}
            </span>
          </div>}
          <DrawerTitle className={cn("line-clamp-2 text-left text-base font-medium text-foreground", showSource && "mt-1")}>
            {title}
          </DrawerTitle>
          <DrawerDescription className="sr-only">
            Actions for bookmark {title}
          </DrawerDescription>
        </DrawerHeader>

        {/* Action List */}
        <DrawerBody className="flex flex-col gap-1 p-2 [&>*]:shrink-0 [&>a]:rounded-md [&>button]:rounded-md">

          {/* Open Link */}
          {!isNote && (
            <a
              href={bookmark.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpenChange(false)}
              className="flex h-12 items-center gap-3 px-5 text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
            >
              <ArrowSquareOut className="size-4 text-brand-muted" />
              <span>Open original</span>
            </a>
          )}

          {/* Copy Link */}
          {!isNote && <button
            type="button"
            onClick={handleCopy}
            className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
          >
            <LinkSimple className="size-4 text-brand-muted" />
            <span>Copy link</span>
          </button>}

          <button
            type="button"
            onClick={() => {
              closeThen(() => (onInspectBookmark ?? onEditBookmark)(bookmark))
            }}
            className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
          >
            <Eye className="size-4 text-brand-muted" />
            <span>View details</span>
          </button>

          {onSelectBookmark && own && <button type="button" onClick={() => closeThen(() => onSelectBookmark(bookmark))} className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium hover:bg-muted"><CheckSquare className="size-4" /><span>Select</span></button>}
          {isTrashView ? (
            <>
              {/* Restore */}
              <button
                type="button"
                onClick={() => {
                  closeThen(() => onRestoreBookmark?.(bookmark.id))
                }}
                className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
              >
                <ArrowCounterClockwise className="size-4 text-brand-charcoal" />
                <span>Restore</span>
              </button>

              {/* Delete Permanently */}
              <button
                type="button"
                onClick={() => {
                  closeThen(() => onPermanentDeleteBookmark?.(bookmark.id))
                }}
                className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 active:bg-destructive/20"
              >
                <Trash className="size-4 text-destructive" />
                <span>Delete permanently</span>
              </button>
            </>
          ) : (
            <>
              {onToggleFavorite && own && <button type="button" onClick={() => closeThen(() => onToggleFavorite(bookmark))} className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium hover:bg-muted">
                <Star className={cn("size-4", bookmark.isFavorite ? "text-amber-500 dark:text-amber-400" : undefined)} weight={bookmark.isFavorite ? "fill" : "regular"} />
                <span>{bookmark.isFavorite ? "Remove from favorites" : "Add to favorites"}</span>
              </button>}
              {/* Duplicate (a drawing's scene is not in the list, so it cannot be copied from here) */}
              {!isDrawing && <button
                type="button"
                onClick={() => {
                  closeThen(() => onDuplicateBookmark(bookmark))
                }}
                className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
              >
                <Copy className="size-4 text-brand-muted" />
                <span>Duplicate</span>
              </button>}

              {onTogglePin && own && (
                <button type="button"
                  onClick={() => closeThen(() => onTogglePin(bookmark))}
                  className="flex h-12 w-full items-center gap-3 px-5 text-left text-sm hover:bg-muted"
                >
                  <PushPin className="size-4" weight={bookmark.isPinned ? "fill" : "regular"} />
                  <span>{bookmark.isPinned ? "Unpin bookmark" : "Pin to top"}</span>
                </button>
              )}
              {/* Archive / Unarchive */}
              {own && <button
                type="button"
                onClick={() => {
                  closeThen(() => onToggleArchive(bookmark))
                }}
                className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-brand-charcoal transition-colors hover:bg-brand-canvas active:bg-brand-charcoal/5"
              >
                <Archive className="size-4 text-brand-muted" />
                <span>{bookmark.isArchived ? "Unarchive" : "Archive"}</span>
              </button>}

              <div className="my-1 border-t border-brand-border" />

              {/* Move to Trash */}
              <button
                type="button"
                onClick={() => {
                  closeThen(() => onDeleteBookmark(bookmark.id))
                }}
                className="flex h-12 items-center gap-3 px-5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 active:bg-destructive/20"
              >
                <Trash className="size-4 text-destructive" />
                <span>Move to Trash</span>
              </button>
            </>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
