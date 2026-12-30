"use client"

import { useInvalidate } from "./hooks/use-invalidate"
import React, { useEffect, useState, ViewTransition } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  useFoldersControllerFindAll,
  useFoldersControllerCreate,
  useFoldersControllerUpdate,
  useFoldersControllerRemove,
  useBookmarksControllerFindAllInfinite,
  useBookmarksControllerCreate,
  useBookmarksControllerUpdate,
  useBookmarksControllerRemove,
  useTagsControllerFindAll,
  useTagsControllerRemove,
  useBookmarksControllerGetHealthSummary,
  useBookmarksControllerGetDuplicates,
  useBookmarksControllerCleanDuplicates,
  useBookmarksControllerTriggerHealthCheck,
  useBookmarksControllerReorder,
} from "@/lib/api-client"
import { authClient } from "@/lib/auth-client"
import { useConfirm } from "@/hooks/use-confirm"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { toast } from "@/components/ui/sonner"
import { WorkspaceHeader } from "@/components/workspace-header"
import { Sidebar, SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar"
import { CabinetContainer } from "@/components/cabinet-container"
import { CabinetSidebarFilters } from "./components/cabinet-sidebar-filters"
import { Toolbar, BookmarkViewControls } from "./components/toolbar"
import { SearchQueryContext } from "./components/search-highlight"
import { ShareFolderDialog } from "./components/share-folder-dialog"
import { RequestAccess } from "./components/request-access"
import { FolderRows, FoldersScreen, MoreScreen, type FolderRowActions } from "./components/mobile-screens"
import { FolderDialog } from "./components/folder-dialog"
import { canAddToFolder, describeFolderAccess, folderAccess } from "@/lib/folder-roles"
import { editorPath } from "@/lib/bookmark-kind"
import { useBookmarkEnrichment } from "./hooks/use-bookmark-enrichment"
import { BookmarkList } from "./components/bookmark-list"
import { Sortable } from "@/components/ui/sortable"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { bookmarkCollisionDetection, bookmarkTouchDragActivation, masonrySortingStrategy, reorderOnMove } from "@/lib/bookmark-sortable"
import { folderCollisionDetection, folderKeyboardCoordinates, planFolderMove, type FolderDrop } from "@/lib/folder-sortable"
import { Archive, Trash, ArrowCounterClockwise, Hash as TagIcon } from "@phosphor-icons/react"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { CabinetSkeleton } from "./components/cabinet-skeleton"
import { isRateLimited } from "@/lib/api-client"
import { FolderPicker } from "./components/folder-picker"
import {
  ActionBar,
  ActionBarSelection,
  ActionBarGroup,
  ActionBarItem,
  ActionBarSeparator,
} from "@/components/ui/action-bar"
import { MobileBottomNav, type MobileTab } from "./components/mobile-bottom-nav"
import { UploadFileDialog } from "./components/upload-file-dialog"
import { MobileAddBookmarkDrawer } from "./components/mobile-add-bookmark-drawer"
import { CommandMenu } from "./components/command-menu"
import { BulkActionsSheet, BulkTagForm } from "./components/bulk-actions-sheet"
import { useCabinetFilters } from "./hooks/use-cabinet-filters"
import { useBookmarkMutations } from "./hooks/use-bookmark-mutations"
import { useClipboardPaste } from "./hooks/use-clipboard-paste"
import { useFinderFileDrop } from "./hooks/use-finder-file-drop"
import { FileDropOverlay } from "./components/file-drop-overlay"
import { useCabinetForms } from "./hooks/use-cabinet-forms"
import { useCabinetShortcuts } from "./hooks/use-cabinet-shortcuts"

export const dynamic = "force-dynamic"

import { bookmarkFromApi, type Bookmark } from "@/lib/api-model"
function normalizeBookmark(item: Parameters<typeof bookmarkFromApi>[0]) {
  return { ...bookmarkFromApi(item), isSummary: true }
}

export function CabinetDashboard() {
  const [open, setOpen] = useState(true)
  useEffect(() => {
    try {
      const collapsed = localStorage.getItem("cabinet_sidebar_collapsed")
      setOpen(collapsed === null ? window.matchMedia("(min-width: 1024px)").matches : collapsed !== "true")
    } catch {
      // Local storage may be blocked or unavailable in private browsing.
      return
    }
  }, [])
  return (
    <SidebarProvider
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        try {
          localStorage.setItem("cabinet_sidebar_collapsed", String(!value))
        } catch {
          // Local storage may be blocked or unavailable in private browsing.
          return
        }
      }}
      className="min-h-dvh w-full overflow-x-clip md:h-dvh md:min-h-0 md:overflow-hidden"
    >
      <CabinetWorkspace />
    </SidebarProvider>
  )
}

function CabinetWorkspace() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: session, isPending: isMeLoading } = authClient.useSession()
  const user = session?.user
  const confirm = useConfirm()
  const [isLoading, setIsLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  // Fetch Folders & Tags early
  const { data: foldersData } = useFoldersControllerFindAll({
    query: { enabled: !isMeLoading && !!user },
  })
  const [folderMove, setFolderMove] = useState<ReturnType<typeof planFolderMove> | null>(null)
  const savingFolderMove = React.useRef(false)
  const folders = React.useMemo(() => {
    if (!folderMove) return foldersData || []
    const changes = new Map(folderMove.map(({ id, data }) => [id, data]))
    return (foldersData || []).map((folder) => ({ ...folder, ...changes.get(folder.id) }))
      .sort((a, b) => a.position - b.position)
  }, [foldersData, folderMove])

  const { data: tagsData } = useTagsControllerFindAll({
    query: { enabled: !isMeLoading && !!user },
  })
  const tags = React.useMemo(() => tagsData || [], [tagsData])

  // Modular filters & preferences
  const {
    selectedFolderId,
    setSelectedFolderId,
    filterFavorite,
    setFilterFavorite,
    filterUnsorted,
    setFilterUnsorted,
    filterArchived,
    setFilterArchived,
    selectedTag,
    setSelectedTag,
    searchQuery,
    setSearchQuery,
    searchDebounced,
    domain,
    addedAfter,
    addedBefore,
    preferredViewMode,
    handleViewModeChange,
    sort,
    handleSortChange,
    filterBroken,
    setFilterBroken,
    filterDuplicates,
    setFilterDuplicates,
    filterTrash,
    setFilterTrash,
    displayPreferences,
    handleDisplayPreferencesChange,
    mobileScreen,
    currentView,
    filterType,
    setFilterType,
    filterContentType,
    setFilterContentType,
    formatFilter,
    handleFormatFilterChange,
    activeMobileTab,
    handleSelectMobileTab: rawHandleSelectMobileTab,
    activeFilterLabel,
    showView,
  } = useCabinetFilters(folders)

  const bookmarkTagFilter = selectedTag
    ? tags.find((tag) => tag.name === selectedTag || tag.slug === selectedTag)?.id ?? selectedTag
    : undefined

  const selectedFolder = folders.find(
    (folder) => folder.id === selectedFolderId
  )
  // Folders shared as view only cannot receive new or moved items.
  const writableFolders = folders.filter((folder) => canAddToFolder(folder))
  const canAddHere = canAddToFolder(selectedFolder)
  const addTargetFolderId = canAddHere ? selectedFolderId : undefined

  const [selectedBookmarkIds, setSelectedBookmarkIds] = useState<string[]>([])
  const [isTagPopoverOpen, setIsTagPopoverOpen] = useState(false)
  const { isMobile, setOpenMobile } = useSidebar()
  const viewMode = preferredViewMode ?? "moodboard"
  const [isMobileAddOpen, setIsMobileAddOpen] = useState(false)
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false)
  const [isMobileUploadOpen, setIsMobileUploadOpen] = useState(false)
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false)
  const [isSearchOnly, setIsSearchOnly] = useState(false)
  const handleCommandMenuOpenChange = React.useCallback((nextOpen: boolean) => {
    if (nextOpen) setIsSearchOnly(false)
    setIsCommandMenuOpen(nextOpen)
  }, [])
  const [isBulkSheetOpen, setIsBulkSheetOpen] = useState(false)
  const [previewBookmark, setPreviewBookmark] = useState<Bookmark | null>(null)

  // Mutations
  const createFolderMutation = useFoldersControllerCreate()
  const updateFolderMutation = useFoldersControllerUpdate()
  const removeFolderMutation = useFoldersControllerRemove()

  const createBookmarkMutation = useBookmarksControllerCreate()
  const updateBookmarkMutation = useBookmarksControllerUpdate()
  const removeBookmarkMutation = useBookmarksControllerRemove()
  const removeTagMutation = useTagsControllerRemove()

  const scanHealthMutation = useBookmarksControllerTriggerHealthCheck()
  const cleanDuplicatesMutation = useBookmarksControllerCleanDuplicates()

  const { invalidateBookmarks, invalidateFolders, invalidateTags } = useInvalidate()

  const invalidateDuplicates = React.useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/duplicates"] }),
        queryClient.invalidateQueries({ queryKey: ["infinite", "/v1/bookmarks"] }),
        queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/health"] }),
      ]),
    [queryClient]
  )

  const invalidateAllQueries = React.useCallback(() => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks"] }),
    queryClient.invalidateQueries({ queryKey: ["infinite", "/v1/bookmarks"] }),
    queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/health"] }),
    queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/duplicates"] }),
    queryClient.invalidateQueries({ queryKey: ["/v1/folders"] }),
    queryClient.invalidateQueries({ queryKey: ["/v1/tags"] }),
  ]), [queryClient])

  const {
    folderForm,
    folderToEdit,
    isFolderModalOpen,
    setIsFolderModalOpen,
    resetFolderForm,
    handleEditFolder,
    handleDeleteFolder,
    handleLeaveFolder,
    handleCreateSubfolder,
    bookmarkForm,
    bookmarkToEdit,
    isBookmarkModalOpen,
    setIsBookmarkModalOpen,
    resetBookmarkForm,
    handleEditBookmark,
    handleCreateNote,
    handleCreateDrawing,
  } = useCabinetForms({
    updateFolderMutation,
    createFolderMutation,
    removeFolderMutation,
    updateBookmarkMutation,
    createBookmarkMutation,
    invalidateAllQueries,
    selectedFolderId,
    setSelectedFolderId,
    addTargetFolderId,
    setIsMobileAddOpen,
  })

  const handleSelectMobileTab = (tab: MobileTab) => {
    rawHandleSelectMobileTab(tab, () => {
      resetBookmarkForm()
      setIsMobileAddOpen(true)
    })
  }

  const reorderMutation = useBookmarksControllerReorder({
    mutation: { scope: { id: "bookmark-order" } },
  })

  const {
    data: bookmarksInfiniteData,
    isLoading: isBookmarksLoading,
    isError: isBookmarksError,
    refetch: refetchBookmarks,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetching: isFetchingBookmarks,
    isFetchNextPageError,
  } = useBookmarksControllerFindAllInfinite(
    {
      folderId: filterTrash ? undefined : selectedFolderId,
      isFavorite: filterTrash ? undefined : filterFavorite,
      unsorted: filterTrash || !filterUnsorted ? undefined : true,
      isArchived: filterTrash ? undefined : filterArchived,
      isTrash: filterTrash,
      tag: filterTrash ? undefined : bookmarkTagFilter,
      type: filterTrash ? undefined : filterType,
      contentType: filterTrash ? undefined : filterContentType,
      search: searchDebounced || undefined,
      domain: domain || undefined,
      addedAfter: addedAfter || undefined,
      addedBefore: addedBefore || undefined,
      limit: 20,
      summary: true,
      sort,
      status: filterBroken ? "BROKEN" : undefined,
    },
    {
      query: {
        enabled: !isMeLoading && !!user,
        initialPageParam: undefined,
        // Enrichment uses the lightweight previews endpoint instead of refetching every page.
        refetchInterval: () =>
          selectedFolderId && !filterTrash && !reorderMutation.isPending && !isRateLimited() ? 15000 : false,
        getNextPageParam: (lastPage) =>
          lastPage?.nextCursor ?? undefined,
      },
    }
  )
  useBookmarkEnrichment(bookmarksInfiniteData, user?.id, filterTrash || reorderMutation.isPending)
  const bookmarkScrollRef = React.useRef<HTMLElement>(null)
  const loadMoreRef = React.useRef<HTMLDivElement>(null)

  useIsomorphicLayoutEffect(() => {
    if (!isMobile || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const animation = bookmarkScrollRef.current?.animate(
      [{ opacity: 0.85 }, { opacity: 1 }],
      { duration: 120, easing: "ease-out" },
    )
    return () => animation?.cancel()
  }, [isMobile, currentView, selectedFolderId, selectedTag, formatFilter])

  React.useEffect(() => {
    const root = isMobile ? null : bookmarkScrollRef.current
    const target = loadMoreRef.current
    if ((!isMobile && !root) || !target || filterDuplicates || !hasNextPage || isFetchingBookmarks || isFetchNextPageError) return

    let active = true
    const observer = new IntersectionObserver((entries) => {
      if (active && entries.some((entry) => entry.isIntersecting)) {
        active = false
        observer.disconnect()
        void fetchNextPage({ cancelRefetch: false })
      }
    }, { root, rootMargin: "0px 0px 300px 0px" })
    observer.observe(target)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [mounted, isLoading, user, isMobile, filterDuplicates, hasNextPage, isFetchingBookmarks, isFetchNextPageError, fetchNextPage, bookmarksInfiniteData])

  const bookmarks = React.useMemo(() => {
    const folderById = new Map(folders.map((folder) => [folder.id, folder]))
    const unique = new Map<string, Bookmark>()
    for (const page of bookmarksInfiniteData?.pages ?? []) {
      for (const item of page?.items ?? []) unique.set(item.id, normalizeBookmark(item))
    }
    return Array.from(unique.values(), (item) => ({ ...item, folder: (item.folderId ? folderById.get(item.folderId) : undefined) ?? null }))
  }, [bookmarksInfiniteData, folders])

  const [optimisticOrder, setOptimisticOrder] = React.useState<string[] | null>(
    null
  )

  const [draftOrder, setDraftOrder] = React.useState<string[] | null>(null)
  const [movingBookmark, setMovingBookmark] = React.useState<Bookmark | null>(null)

  React.useEffect(() => {
    setDraftOrder(null)
  }, [isMobile, currentView, selectedFolderId, selectedTag, formatFilter, sort, searchDebounced, domain, addedAfter, addedBefore])

  // Drop the optimistic order once the server's order arrives, but not from a
  // refetch that started before the reorder was saved.
  React.useEffect(() => {
    if (!reorderMutation.isPending) setOptimisticOrder(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarksInfiniteData])

  const handleReorder = React.useCallback(
    (newOrder: Bookmark[]) => {
      if (sort !== "custom" || filterTrash) return
      const newIds = newOrder.filter((b) => !b.isPinned).map((b) => b.id)
      setOptimisticOrder(newOrder.map((b) => b.id))
      reorderMutation.mutate(
        { data: { ids: newIds } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({
              queryKey: ["infinite", "/v1/bookmarks"],
            })
            queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks"] })
          },
          onError: () => {
            setOptimisticOrder(null)
            toast.error("Failed to save bookmark order")
          },
        }
      )
    },
    [reorderMutation, queryClient, sort, filterTrash]
  )

  const filteredBookmarks = React.useMemo(() => {
    const order = draftOrder ?? optimisticOrder
    if (sort !== "custom" || !order?.length) return bookmarks
    const itemMap = new Map(bookmarks.map((b) => [b.id, b]))
    const ordered: Bookmark[] = []
    order.forEach((id) => {
      const item = itemMap.get(id)
      if (item) {
        ordered.push(item)
        itemMap.delete(id)
      }
    })
    itemMap.forEach((item) => ordered.push(item))
    return ordered
  }, [bookmarks, draftOrder, optimisticOrder, sort])

  // Health and Duplicates Queries
  const { data: healthSummaryData } = useBookmarksControllerGetHealthSummary({
    query: { enabled: !isMeLoading && !!user },
  })
  const healthSummary = (healthSummaryData as any)?.data || healthSummaryData

  const {
    data: duplicatesData,
    isLoading: isDuplicatesLoading,
    isError: isDuplicatesError,
    refetch: refetchDuplicates,
  } = useBookmarksControllerGetDuplicates({
    query: { enabled: !isMeLoading && !!user && !!filterDuplicates },
  })
  const duplicateGroups = (duplicatesData as any)?.data || duplicatesData || []

  // Sync mount status
  useEffect(() => {
    setMounted(true)
    if (new URLSearchParams(window.location.search).has("error")) {
      toast.error(
        "Account linking failed. Use the same verified email and try again."
      )
    }
  }, [])

  useEffect(() => {
    if (!isMeLoading) {
      if (!user) router.replace("/login")
      setIsLoading(false)
    }
  }, [user, isMeLoading, router])

  useClipboardPaste({
    createBookmarkMutation,
    invalidateAllQueries,
    selectedFolderId: addTargetFolderId,
    isModalOpen: isBookmarkModalOpen || isFolderModalOpen || isMobileAddOpen || isCommandMenuOpen,
    onEditBookmark: (bookmark) => handleEditBookmark(bookmark),
  })

  const { isDraggingOver } = useFinderFileDrop({
    enabled: !(isBookmarkModalOpen || isFolderModalOpen || isMobileAddOpen || isCommandMenuOpen),
    targetFolderId: addTargetFolderId,
    targetFolderName: canAddHere ? selectedFolder?.name : undefined,
    onUploadSuccess: invalidateBookmarks,
  })

  const {
    toggleFavorite,
    togglePin,
    toggleArchive,
    handleDeleteBookmark,
    handleRestoreBookmark,
    handlePermanentDeleteBookmark,
    handleDuplicateBookmark,
    handleEmptyTrash,
    handleBulkRestore,
    handleBulkPermanentDelete,
    handleBulkTrash,
    handleBulkArchive,
    handleBulkMove,
    handleBulkAddTags,
    moveBookmarks,
  } = useBookmarkMutations({
    updateBookmarkMutation,
    createBookmarkMutation,
    removeBookmarkMutation,
    selectedBookmarkIds,
    setSelectedBookmarkIds,
    getBookmark: (id) =>
      bookmarks.find((item) => item.id === id) ??
      duplicateGroups.flatMap((group: { bookmarks: Bookmark[] }) => group.bookmarks).find((item: Bookmark) => item.id === id),
  })

  const addTagsToSelection = async (names: string[]) => {
    setIsTagPopoverOpen(false)
    await handleBulkAddTags(names)
  }

  const handleLogout = async () => {
    try {
      const { error } = await authClient.signOut()
      if (error) throw new Error(error.message || "Sign-out failed")
      queryClient.clear()
      router.replace("/login")
    } catch {
      toast.error("Sign-out failed. Try again.")
    }
  }

  const handleScan = async () => {
    try {
      await scanHealthMutation.mutateAsync()
      await queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/health"] })
      toast.success("Link check queued")
    } catch {
      toast.error("Failed to start link status scan.")
    }
  }

  const handleCleanDuplicates = async () => {
    const confirmed = await confirm({
      title: "Clean Duplicate Bookmarks?",
      description:
        "This will automatically delete duplicate bookmark copies and keep the single oldest instance per URL.",
    })
    if (confirmed) {
      try {
        await cleanDuplicatesMutation.mutateAsync()
        await invalidateDuplicates()
        toast.success("Duplicate bookmarks successfully cleaned!")
      } catch {
        toast.error("Failed to clean duplicate bookmarks.")
      }
    }
  }

  const handleDeleteTag = async (id: string) => {
    try {
      const tagToDelete = tags.find((t) => t.id === id)
      await removeTagMutation.mutateAsync({ id })
      await Promise.all([invalidateTags(), invalidateBookmarks()])
      toast.success(tagToDelete ? `Deleted #${tagToDelete.name}` : "Tag deleted")
      if (tagToDelete && selectedTag === tagToDelete.name) {
        setSelectedTag(undefined)
      }
    } catch {
      toast.error("Failed to delete tag")
    }
  }

  const handleClearSelection = () => {
    setSelectedBookmarkIds([])
    setIsTagPopoverOpen(false)
  }

  // Keyboard Shortcuts (N: new note, D: new drawing, B: new bookmark, /: focus search, Esc: clear selection)
  useCabinetShortcuts({
    onNewNote: handleCreateNote,
    onNewDrawing: handleCreateDrawing,
    onNewBookmark: () => {
      resetBookmarkForm()
      setIsBookmarkModalOpen(true)
    },
    onEscape: selectedBookmarkIds.length > 0 ? handleClearSelection : undefined,
    isAnyModalOpen: isBookmarkModalOpen || isFolderModalOpen || isMobileAddOpen,
  })

  const handleToggleSelectBookmark = React.useCallback((id: string) => {
    setSelectedBookmarkIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }, [])
  const handleSelectTag = React.useCallback((tag: string) => setSelectedTag(tag || undefined), [setSelectedTag])

  const listSelectionMode = selectedBookmarkIds.length > 0

  const isAllSelected =
    !hasNextPage &&
    filteredBookmarks.length > 0 &&
    filteredBookmarks.every((b) => b.canEdit === false || selectedBookmarkIds.includes(b.id))

  const handleSelectAll = async () => {
    if (isAllSelected) {
      setSelectedBookmarkIds([])
      return
    }

    let currentBookmarks = filteredBookmarks

    if (hasNextPage) {
      const toastId = toast.loading("Loading all items…")
      try {
        let result = await fetchNextPage()
        while (result.hasNextPage) {
          result = await result.fetchNextPage()
        }
        const allPages = result.data?.pages || []
        const loadedBookmarks = Array.from(
          new Map(
            allPages
              .flatMap((page) => {
                return (page?.items ?? []).map(normalizeBookmark)
              })
              .map((b) => [b.id, b])
          ).values()
        )
        currentBookmarks = loadedBookmarks
        toast.dismiss(toastId)
      } catch {
        toast.error("Failed to load all items", { id: toastId })
      }
    }

    const allIds = currentBookmarks.filter((b) => b.canEdit !== false).map((b) => b.id)
    setSelectedBookmarkIds(allIds)
  }

  const handleDropBookmarkToFolder = (folderId: string, bookmarkIds: string[]) => {
    const targetFolder = folders.find((f) => f.id === folderId)
    if (!canAddToFolder(targetFolder)) {
      toast.error(`You can only view "${targetFolder?.name ?? "this folder"}"`)
      return
    }
    void moveBookmarks(bookmarkIds, folderId, targetFolder?.name)
  }

  const handleMoveFolder = async (id: string, drop: FolderDrop) => {
    if (savingFolderMove.current) return
    const changes = planFolderMove(folders, id, drop)
    if (!changes.length) return

    savingFolderMove.current = true
    setFolderMove(changes)
    try {
      for (const change of changes) await updateFolderMutation.mutateAsync(change)
    } catch {
      toast.error("Could not move folder. Try again.")
    } finally {
      try {
        await invalidateFolders()
      } finally {
        savingFolderMove.current = false
        setFolderMove(null)
      }
    }
  }

  // Cards can always be dragged onto a folder; reordering needs the custom, unfiltered order.
  const canReorder = !filterDuplicates && sort === "custom" && !searchDebounced && !domain && !addedAfter && !addedBefore && !filterTrash && !bookmarks.some((item) => item.canEdit === false)

  const reorderMode = isMobile && canReorder && draftOrder !== null
  const reorder = isMobile
    ? reorderMode ? (items: Bookmark[]) => setDraftOrder(items.map((item) => item.id)) : undefined
    : canReorder ? handleReorder : undefined

  // Phone screens: Folders and More are pages, and the views under them get a ← back to them.
  const folderRowActions: FolderRowActions = {
    onOpenFolder: (id) => showView({ folderId: id }),
    onEditFolder: handleEditFolder,
    onDeleteFolder: handleDeleteFolder,
    onCreateSubfolder: handleCreateSubfolder,
    onLeaveFolder: handleLeaveFolder,
  }
  const subfolders = selectedFolderId ? folders.filter((folder) => folder.parentId === selectedFolderId) : []
  const parentFolder = selectedFolder?.parentId ? folders.find((folder) => folder.id === selectedFolder.parentId) : undefined
  const mobileBack = !isMobile ? undefined
    : parentFolder ? { label: `Back to ${parentFolder.name}`, onClick: () => showView({ folderId: parentFolder.id }) }
    : selectedFolderId || selectedTag ? { label: "Back to Folders", onClick: () => showView({ view: "folders" }) }
    : filterFavorite || filterUnsorted || filterArchived || filterTrash || filterBroken || filterDuplicates ? { label: "Back to More", onClick: () => showView({ view: "more" }) }
    : undefined

  const handleOpenFromCommandMenu = (bookmark: Bookmark) => {
    const path = editorPath(bookmark)
    if (path) router.push(path)
    else if (bookmark.url) setPreviewBookmark(bookmark)
  }

  // Rendering Loader
  if (!mounted || isLoading || !user) {
    return <CabinetSkeleton viewMode={viewMode} />
  }

  return (
    <Sortable
      value={filteredBookmarks}
      getItemValue={(bookmark) => bookmark.id}
      onMove={reorderOnMove(filteredBookmarks, reorder)}
      orientation="mixed"
      strategy={masonrySortingStrategy}
      collisionDetection={(args) => args.active.data.current?.type === "move-folder"
        ? folderCollisionDetection(args) : bookmarkCollisionDetection(args)}
      keyboardCoordinates={(event, options) => options.context.active?.data.current?.type === "move-folder"
        ? folderKeyboardCoordinates(event, options) : sortableKeyboardCoordinates(event, options)}
      touchActivationConstraint={reorderMode ? { delay: 180, tolerance: 8 } : bookmarkTouchDragActivation}
      onDragEnd={({ active, over }) => {
        if (active.data.current?.type === "move-folder") return
        const folderId = over?.data.current?.folderId
        if (!isMobile && !filterTrash && folderId) {
          const id = String(active.id)
          const ids = selectedBookmarkIds.includes(id) ? selectedBookmarkIds : [id]
          void handleDropBookmarkToFolder(folderId, ids)
        }
      }}
    >
      <Sidebar variant="floating" collapsible="offcanvas">
              <CabinetSidebarFilters
                user={user}
                page={mobileScreen}
                onOpenPage={(view) => showView({ view })}
                onLogout={handleLogout}
                selectedFolderId={selectedFolderId}
                onSelectFolder={setSelectedFolderId}
                selectedTag={selectedTag}
                onSelectTag={(tag) => tag ? showView({ tag }) : setSelectedTag(undefined)}
                filterFavorite={filterFavorite}
                onSelectFavorite={setFilterFavorite}
                filterUnsorted={filterUnsorted}
                onSelectUnsorted={setFilterUnsorted}
                filterArchived={filterArchived}
                onSelectArchived={setFilterArchived}
                folders={folders}
                tags={tags}
                onDeleteTag={handleDeleteTag}
                setIsFolderModalOpen={setIsFolderModalOpen}
                onEditFolder={handleEditFolder}
                onMoveFolder={handleMoveFolder}
                savingFolderMove={!!folderMove}
                onDeleteFolder={handleDeleteFolder}
                onLeaveFolder={handleLeaveFolder}
                onCreateSubfolder={handleCreateSubfolder}
                filterBroken={filterBroken}
                onSelectBroken={(val) => {
                  setFilterBroken(val)
                  if (val) {
                    setSelectedFolderId(undefined)
                    setSelectedTag(undefined)
                    setFilterFavorite(undefined)
                    setFilterArchived(undefined)
                    setFilterDuplicates(undefined)
                    setFilterTrash(undefined)
                  }
                }}
                filterDuplicates={filterDuplicates}
                onSelectDuplicates={(val) => {
                  setFilterDuplicates(val)
                  if (val) {
                    setSelectedFolderId(undefined)
                    setSelectedTag(undefined)
                    setFilterFavorite(undefined)
                    setFilterArchived(undefined)
                    setFilterBroken(undefined)
                    setFilterTrash(undefined)
                  }
                }}
                filterTrash={filterTrash}
                onSelectTrash={(val) => {
                  setFilterTrash(val)
                  if (val) {
                    setSelectedFolderId(undefined)
                    setSelectedTag(undefined)
                    setFilterFavorite(undefined)
                    setFilterArchived(undefined)
                    setFilterBroken(undefined)
                    setFilterDuplicates(undefined)
                    setFilterType(undefined)
                    setFilterContentType(undefined)
                  }
                }}
                onSelectType={(val) => {
                  setFilterType(val)
                  if (val) {
                    setSelectedFolderId(undefined)
                    setSelectedTag(undefined)
                    setFilterFavorite(undefined)
                    setFilterArchived(undefined)
                    setFilterBroken(undefined)
                    setFilterDuplicates(undefined)
                    setFilterTrash(undefined)
                    setFilterContentType(undefined)
                  }
                }}
                onSelectContentType={(val) => {
                  setFilterContentType(val)
                  if (val) {
                    setSelectedFolderId(undefined)
                    setSelectedTag(undefined)
                    setFilterFavorite(undefined)
                    setFilterArchived(undefined)
                    setFilterBroken(undefined)
                    setFilterDuplicates(undefined)
                    setFilterTrash(undefined)
                    setFilterType(undefined)
                  }
                }}
                healthSummary={healthSummary}
                resetFolderForm={resetFolderForm}
                onDropBookmarkToFolder={handleDropBookmarkToFolder}
                onItemSelect={() => setOpenMobile(false)}
              />
      </Sidebar>
      <SidebarInset className="min-h-dvh min-w-0 overflow-x-clip md:h-dvh md:min-h-0 md:overflow-hidden">
        <CabinetContainer className="sticky top-0 z-30 bg-background md:static hidden md:block">
          <WorkspaceHeader>
            <Toolbar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}

              isBookmarkModalOpen={isBookmarkModalOpen}
              setIsBookmarkModalOpen={setIsBookmarkModalOpen}
              bookmarkToEdit={bookmarkToEdit}
              bookmarkForm={bookmarkForm}
              folders={writableFolders}
              tags={tags}
              resetBookmarkForm={resetBookmarkForm}
              onCreateDrawing={handleCreateDrawing}
              onOpenCommandMenu={() => { setIsSearchOnly(false); setIsCommandMenuOpen(true) }}
            />
          </WorkspaceHeader>
        </CabinetContainer>
        <div className="flex-1 pt-2 sm:pt-4 md:min-h-0 md:overflow-hidden">
          <CabinetContainer className="md:h-full">
            <div className="flex min-w-0 md:h-full">

            {/* Keep mobile navigation tappable by fading the live content instead of a snapshot. */}
            <ViewTransition default="none" update={{ "cabinet-page": isMobile ? "none" : "cabinet-tab", default: "none" }}>
            <section ref={bookmarkScrollRef} className="min-w-0 flex-1 space-y-5 pr-0 pb-[calc(env(safe-area-inset-bottom)+5rem)] sm:pr-1 md:h-full md:overflow-y-auto md:overscroll-contain md:pb-8">
              {/* Bookmarks Grid / List */}
              <SearchQueryContext.Provider value={searchDebounced}>
              {mobileScreen === "folders" ? (
                <FoldersScreen
                  folders={folders}
                  tags={tags}
                  actions={folderRowActions}
                  onCreateFolder={() => { resetFolderForm(); setIsFolderModalOpen(true) }}
                  onOpenTag={(name) => showView({ tag: name })}
                  onDeleteTag={handleDeleteTag}
                />
              ) : mobileScreen === "more" ? (
                <MoreScreen user={user} trashCount={healthSummary?.trash} onOpenView={(view) => showView({ view })} onLogout={handleLogout} />
              ) : /* A folder link the person isn't in yet, like Google Drive's "You need access". */
              selectedFolderId && foldersData && !selectedFolder ? <RequestAccess folderId={selectedFolderId} /> : <BookmarkList
                back={mobileBack}
                intro={reorderMode ? (
                  <div className="flex justify-end rounded-lg bg-muted px-3 py-2">
                    <div className="flex gap-1">
                      <Button variant="ghost" onClick={() => setDraftOrder(null)}>Cancel</Button>
                      <Button onClick={() => {
                        handleReorder(filteredBookmarks)
                        setDraftOrder(null)
                      }}>Done</Button>
                    </div>
                  </div>
                ) : subfolders.length > 0 && (
                  <section key={selectedFolderId} aria-labelledby="subfolders-heading" className="flex min-w-0 flex-col gap-1">
                    <h2 id="subfolders-heading" className="flex min-h-11 items-center px-1 text-sm font-medium text-muted-foreground">Subfolders</h2>
                    <ul aria-labelledby="subfolders-heading" className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 [&>li]:w-[min(10rem,45%)] [&>li]:shrink-0 [&>li]:snap-start">
                      <FolderRows folders={subfolders} all={folders} actions={folderRowActions} tiles />
                    </ul>
                  </section>
                )}
                title={activeFilterLabel}
                searchQuery={searchQuery}
                onClearSearch={() => setSearchQuery("")}
                onOpenSearch={() => { setIsSearchOnly(true); setIsCommandMenuOpen(true) }}
                onAddBookmark={canAddHere ? () => { resetBookmarkForm(); setIsBookmarkModalOpen(true) } : undefined}
                viewControls={<BookmarkViewControls
                  sort={searchDebounced && sort === "custom" ? "relevance" : sort}
                  onSortChange={(value) => {
                    setOptimisticOrder(null)
                    setSelectedBookmarkIds([])
                    if (isMobile) window.scrollTo({ top: 0 })
                    else bookmarkScrollRef.current?.scrollTo({ top: 0 })
                    handleSortChange(value)
                  }}
                  sortDisabled={!!filterDuplicates || reorderMode}
                  onStartReorder={isMobile && canReorder && filteredBookmarks.filter((item) => !item.isPinned).length > 1 && !reorderMode ? () => {
                    setSelectedBookmarkIds([])
                    setDraftOrder(filteredBookmarks.map((item) => item.id))
                  } : undefined}
                  displayPreferences={displayPreferences}
                  onDisplayPreferencesChange={handleDisplayPreferencesChange}
                  viewMode={viewMode}
                  onViewModeChange={filterDuplicates ? undefined : (mode) => {
                    handleViewModeChange(mode)
                  }}
                />}
                headerActions={selectedFolder && !filterTrash && folderAccess(selectedFolder) === "OWNER"
                  ? <ShareFolderDialog key={selectedFolder.id} folder={selectedFolder} />
                  : undefined}
                accessDescription={selectedFolder && !filterTrash && folderAccess(selectedFolder) !== "OWNER"
                  ? describeFolderAccess(folderAccess(selectedFolder))
                  : undefined}
                sortableInParent
                canDragToFolders={!isMobile}
                reorderMode={reorderMode}
                onMoveToFolder={isMobile ? setMovingBookmark : undefined}
                displayPreferences={displayPreferences}
                bookmarks={filteredBookmarks}
                isBookmarksLoading={
                  filterDuplicates ? isDuplicatesLoading : isBookmarksLoading
                }
                isBookmarksError={filterDuplicates ? isDuplicatesError : isBookmarksError && !isFetchNextPageError}
                onRetryBookmarks={() => {
                  void (filterDuplicates ? refetchDuplicates() : refetchBookmarks())
                }}
                totalBookmarks={
                  bookmarksInfiniteData?.pages?.[0]?.totalCount
                }
                selectedFolderId={selectedFolderId}
                selectedTag={selectedTag}
                filterFavorite={filterFavorite}
                filterArchived={filterArchived}
                formatFilter={formatFilter}
                onFormatFilterChange={handleFormatFilterChange}
                availableTags={tags}
                folders={folders}
                viewMode={viewMode}
                listSelectionMode={listSelectionMode}
                selectedBookmarkIds={selectedBookmarkIds}
                onToggleSelect={handleToggleSelectBookmark}
                onSelectTag={handleSelectTag}
                onToggleFavorite={toggleFavorite}
                onTogglePin={togglePin}
                onToggleArchive={toggleArchive}
                onEditBookmark={handleEditBookmark}
                onDeleteBookmark={handleDeleteBookmark}
                onDuplicateBookmark={handleDuplicateBookmark}
                isDuplicatesView={filterDuplicates}
                duplicateGroups={duplicateGroups}
                onCleanDuplicates={handleCleanDuplicates}
                onReorder={reorder}
                isTrashView={filterTrash}
                onRestoreBookmark={handleRestoreBookmark}
                onPermanentDeleteBookmark={handlePermanentDeleteBookmark}
                onEmptyTrash={handleEmptyTrash}
                isBrokenView={filterBroken}
                previewBookmark={previewBookmark}
                onPreviewBookmarkChange={setPreviewBookmark}
                onUpdateBookmark={async (id, data) => {
                  const result = await updateBookmarkMutation.mutateAsync({ id, data })
                  await invalidateBookmarks()
                  if (data.tags) await invalidateTags()
                  if (data.folderId !== undefined) await invalidateFolders()
                  return result
                }}
              />}
              </SearchQueryContext.Provider>

              {!filterDuplicates && hasNextPage && (
                <div ref={loadMoreRef} className="flex min-h-12 items-center justify-center py-4" aria-live="polite">
                  {isFetchingNextPage ? (
                    <span role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Spinner /> Loading more bookmarks...
                    </span>
                  ) : isFetchNextPageError ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>Could not load more bookmarks.</span>
                      <Button variant="outline" size="sm" disabled={isFetchingBookmarks} onClick={() => fetchNextPage({ cancelRefetch: false })}>
                        Try again
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}
            </section>
            </ViewTransition>

          </div>
        </CabinetContainer>
      </div>
      </SidebarInset>

      {/* Global Command Menu ⌘K */}
      <CommandMenu
        open={isCommandMenuOpen}
        onOpenChange={handleCommandMenuOpenChange}
        searchOnly={isSearchOnly}
        folders={folders}
        tags={tags}
        bookmarks={filteredBookmarks}
        onSelectFolder={(id) => showView({ folderId: id })}
        onSelectTag={(name) => showView({ tag: name })}
        onFilterFavorite={() => showView({ view: "favorites" })}
        onFilterArchived={() => showView({ view: "archive" })}
        onFilterTrash={() => showView({ view: "trash" })}
        onFilterVideo={() => showView({ format: "media" })}
        onFilterNotes={() => showView({ format: "notes" })}
        onShowAll={() => showView()}
        onOpenBookmark={handleOpenFromCommandMenu}
        onOpenAddBookmark={() => {
          resetBookmarkForm()
          setIsBookmarkModalOpen(true)
        }}
        onOpenAddFolder={() => {
          resetFolderForm()
          setIsFolderModalOpen(true)
        }}
        onScanHealth={handleScan}
        onCreateNote={handleCreateNote}
        onCreateDrawing={handleCreateDrawing}
      />

      <ActionBar
        open={selectedBookmarkIds.length > 0}
        align="center"
        className="bottom-[calc(env(safe-area-inset-bottom)+5rem)] max-w-[calc(100vw-1.5rem)] gap-1.5 rounded-full border border-border bg-card p-1.5 shadow-sm md:bottom-6"
      >
        <ActionBarSelection
          role="status"
          className="min-h-8 shrink-0 justify-center whitespace-nowrap rounded-full border-0 bg-secondary px-2.5 py-0 text-xs font-medium tabular-nums text-secondary-foreground"
        >
          {selectedBookmarkIds.length.toLocaleString()} selected
        </ActionBarSelection>
        <ActionBarSeparator />
        <ActionBarGroup className="gap-1.5">
          <ActionBarItem onClick={handleSelectAll} variant="outline" size="default">
            {isAllSelected ? "Deselect all" : "Select all"}
          </ActionBarItem>

          {isMobile ? (
            <ActionBarItem onClick={() => setIsBulkSheetOpen(true)} size="default">
              Actions
            </ActionBarItem>
          ) : filterTrash ? (
            <>
              <ActionBarItem onClick={handleBulkRestore} variant="outline" size="default">
                <ArrowCounterClockwise data-icon="inline-start" />
                Restore
              </ActionBarItem>
              <ActionBarItem onClick={handleBulkPermanentDelete} variant="destructive" size="default">
                <Trash data-icon="inline-start" />
                Delete permanently
              </ActionBarItem>
            </>
          ) : (
            <>
              <FolderPicker
                id="bulk-move-folder"
                aria-label="Move selected items to folder"
                placeholder="Move to folder…"
                folders={writableFolders}
                value={null}
                onChange={(id) => handleBulkMove(id || null, writableFolders.find((folder) => folder.id === id)?.name)}
                className="h-9 w-auto"
              />

              <Popover open={isTagPopoverOpen && selectedBookmarkIds.length > 0} onOpenChange={setIsTagPopoverOpen}>
                <PopoverTrigger asChild>
                  <ActionBarItem variant="outline" size="default">
                    <TagIcon data-icon="inline-start" />
                    Tag
                  </ActionBarItem>
                </PopoverTrigger>
                <PopoverContent align="center" className="w-64 p-3">
                  <BulkTagForm tags={tags} count={selectedBookmarkIds.length} onAddTags={addTagsToSelection} />
                </PopoverContent>
              </Popover>

              <ActionBarItem onClick={() => void handleBulkArchive(true)} variant="outline" size="default">
                <Archive data-icon="inline-start" />
                Archive
              </ActionBarItem>

              <ActionBarItem onClick={() => void handleBulkTrash()} variant="destructive" size="default">
                <Trash data-icon="inline-start" />
                Move to Trash
              </ActionBarItem>
            </>
          )}

          <ActionBarSeparator />

          <Button variant="ghost" size="default" onClick={handleClearSelection} title="Clear selection (Esc)">
            Cancel
          </Button>
        </ActionBarGroup>
      </ActionBar>

      <Drawer open={!!movingBookmark} onOpenChange={(open) => { if (!open) setMovingBookmark(null) }}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Move to folder</DrawerTitle>
            <DrawerDescription>Choose a destination for this item.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="px-4 pb-4">
            <FolderPicker
              id="bookmark-move-destination"
              aria-label="Destination folder"
              placeholder="Choose folder…"
              folders={writableFolders}
              value={movingBookmark?.folderId ?? null}
              onChange={(id) => {
                if (!movingBookmark) return
                setMovingBookmark(null)
                void moveBookmarks([movingBookmark.id], id || null, writableFolders.find((folder) => folder.id === id)?.name)
              }}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <BulkActionsSheet
        open={isMobile && isBulkSheetOpen && selectedBookmarkIds.length > 0}
        onOpenChange={setIsBulkSheetOpen}
        count={selectedBookmarkIds.length}
        isTrashView={!!filterTrash}
        folders={writableFolders}
        onMove={(folderId, folderName) => handleBulkMove(folderId, folderName)}
        onArchive={() => handleBulkArchive(true)}
        onTrash={handleBulkTrash}
        onRestore={handleBulkRestore}
        onPermanentDelete={handleBulkPermanentDelete}
        tagForm={<BulkTagForm tags={tags} count={selectedBookmarkIds.length} onAddTags={addTagsToSelection} />}
      />

      {/* Mobile Add Bookmark Drawer */}
      <MobileAddBookmarkDrawer
        open={isMobileAddOpen}
        onOpenChange={setIsMobileAddOpen}
        bookmarkForm={bookmarkForm}
        bookmarkToEdit={bookmarkToEdit}
        folders={writableFolders}
        tags={tags}
      />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeMobileTab}
        onSelectTab={handleSelectMobileTab}
        addOpen={isAddMenuOpen}
        onAddOpenChange={setIsAddMenuOpen}
        onOpenAdd={() => {
          resetBookmarkForm()
          setIsMobileAddOpen(true)
        }}
        onOpenUpload={() => setIsMobileUploadOpen(true)}
        onCreateNote={handleCreateNote}
        onCreateDrawing={handleCreateDrawing}
      />

      <UploadFileDialog
        isOpen={isMobileUploadOpen}
        onOpenChange={setIsMobileUploadOpen}
        folders={writableFolders}
        availableTags={tags}
        selectedFolderId={addTargetFolderId}
      />

      {/* Rendered here, not in the sidebar, so phone screens (where the sidebar isn't mounted) can open it. */}
      <FolderDialog
        isOpen={isFolderModalOpen}
        onOpenChange={setIsFolderModalOpen}
        folderToEdit={folderToEdit}
        folderForm={folderForm}
        folders={folders}
        onClose={() => setIsFolderModalOpen(false)}
      />


      {/* Drag & Drop File Upload Overlay from Finder */}
      <FileDropOverlay
        isDraggingOver={isDraggingOver}
        targetFolderName={canAddHere ? selectedFolder?.name : undefined}
      />
    </Sortable>
  )
}
