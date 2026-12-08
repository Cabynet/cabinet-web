"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu"
import { SortAscending, MagnifyingGlass, Plus, CaretDown, BookmarkSimple, FileText, Scribble, X, Sliders, UploadSimple, ListNumbers, Sparkle, Clock, ClockCounterClockwise, TextAa, Globe, DotsSixVertical, ListBullets, SquaresFour, Rows, List, ImageSquare } from "@phosphor-icons/react"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { bookmarkSortOptions, isBookmarkSort, type BookmarkSort } from "@/lib/bookmark-order"
import { defaultDisplayPreferences, densityOptions, isDensity, type DisplayPreferences } from "./display-preferences"
import { BookmarkDialog } from "./bookmark-dialog"
import { UploadFileDialog } from "./upload-file-dialog"

const sortIcons = {
  custom: ListNumbers,
  relevance: Sparkle,
  newest: Clock,
  oldest: ClockCounterClockwise,
  title: TextAa,
  domain: Globe,
} satisfies Record<BookmarkSort, typeof SortAscending>

const densityIcons = {
  comfortable: Rows,
  compact: List,
  visual: ImageSquare,
} satisfies Record<DisplayPreferences["density"], typeof SortAscending>

interface ViewControlsProps {
  sort?: BookmarkSort
  onSortChange?: (sort: BookmarkSort) => void
  onStartReorder?: () => void
  sortDisabled?: boolean
  displayPreferences?: DisplayPreferences
  onDisplayPreferencesChange?: (preferences: DisplayPreferences) => void
  viewMode?: "list" | "moodboard"
  onViewModeChange?: (view: "list" | "moodboard") => void
}

export function BookmarkViewControls({
  sort = "newest", onSortChange, sortDisabled = false, onStartReorder,
  displayPreferences = defaultDisplayPreferences, onDisplayPreferencesChange,
  viewMode, onViewModeChange,
}: ViewControlsProps) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Collection display controls">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {/* Icon-only on phones so formats keep the row; the label returns from sm up. */}
          <Button variant="outline" size="icon" className="size-11 gap-1 rounded-full border-0 sm:h-9 sm:w-auto sm:px-2.5" disabled={sortDisabled} aria-label="Sort bookmarks">
            <SortAscending />
            <span className="hidden sm:inline lg:hidden">Sort</span><span className="hidden lg:inline">{sort === "custom" ? "Custom order" : bookmarkSortOptions.find((option) => option.value === sort)?.label}</span>
            <CaretDown className="hidden sm:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" collisionPadding={8} className="w-max max-w-(--radix-dropdown-menu-content-available-width)">
          <DropdownMenuRadioGroup value={sort} onValueChange={(value) => { if (isBookmarkSort(value)) onSortChange?.(value) }}>
            {bookmarkSortOptions.map(({ value, label }) => {
              const SortIcon = sortIcons[value]
              return (
                <DropdownMenuRadioItem key={value} value={value}>
                  <SortIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  {label}
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
          {onStartReorder && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={onStartReorder}><DotsSixVertical aria-hidden="true" className="size-4" />Reorder items</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>


      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="size-11 gap-1 rounded-full border-0 sm:h-9 sm:w-auto sm:pl-2.5 sm:pr-3" aria-label="Display options">
            <Sliders />
            <span className="hidden sm:inline">Display</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {onViewModeChange && <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Layout</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={viewMode} onValueChange={(value) => {
                if (value === "list" || value === "moodboard") onViewModeChange(value)
              }}>
                <DropdownMenuRadioItem value="list"><ListBullets aria-hidden="true" className="size-4 text-muted-foreground" />List</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="moodboard"><SquaresFour aria-hidden="true" className="size-4 text-muted-foreground" />Grid</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>}
          {viewMode !== "list" && <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Density</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={displayPreferences.density} onValueChange={(value) => { if (isDensity(value)) onDisplayPreferencesChange?.({ ...displayPreferences, density: value }) }}>
                {densityOptions.map(({ value, label }) => {
                  const DensityIcon = densityIcons[value]
                  return (
                    <DropdownMenuRadioItem key={value} value={value}>
                      <DensityIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                      {label}
                    </DropdownMenuRadioItem>
                  )
                })}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

interface ToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  isBookmarkModalOpen: boolean
  setIsBookmarkModalOpen: (open: boolean) => void
  isUploadModalOpen?: boolean
  setIsUploadModalOpen?: (open: boolean) => void
  bookmarkToEdit: any
  bookmarkForm: any
  folders: any[]
  tags?: any[]
  resetBookmarkForm: () => void
  onOpenCommandMenu?: () => void
  onCreateDrawing?: () => void
}

// The dashboard renders client-only, so the platform is known on first paint.
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

export function Toolbar({ searchQuery, onSearchChange, isBookmarkModalOpen, setIsBookmarkModalOpen, isUploadModalOpen, setIsUploadModalOpen, bookmarkToEdit, bookmarkForm, folders, tags = [], resetBookmarkForm, onOpenCommandMenu, onCreateDrawing }: ToolbarProps) {
  const router = useRouter()
  const [localUploadOpen, setLocalUploadOpen] = React.useState(false)
  const isUploadOpen = isUploadModalOpen ?? localUploadOpen
  const setUploadOpen = setIsUploadModalOpen ?? setLocalUploadOpen

  const handleCreate = (type: "BOOKMARK" | "NOTE") => {
    resetBookmarkForm()
    if (type === "NOTE") {
      setIsBookmarkModalOpen(false)
      const params = new URLSearchParams({ new: "1" })
      if (bookmarkForm.state.values.folderId) params.set("folder", bookmarkForm.state.values.folderId)
      router.push(`/cabinet/notes/${crypto.randomUUID()}?${params}`)
      return
    }
    setIsBookmarkModalOpen(true)
  }

  return (
    <div className="flex w-full min-w-0 items-center justify-between gap-3">
      <InputGroup className="hidden h-11 min-w-0 flex-1 rounded-md bg-card shadow-none md:flex md:h-9 md:max-w-xl">
        <InputGroupInput id="cabinet-search-input" type="search" aria-label="Search bookmarks" placeholder="Search your library…" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} className="text-base md:text-sm [&::-webkit-search-cancel-button]:appearance-none" />
        <InputGroupAddon align="inline-start"><MagnifyingGlass /></InputGroupAddon>
        <InputGroupAddon align="inline-end">
          {searchQuery && <Button type="button" variant="ghost" size="icon-xs" aria-label="Clear search" onClick={() => onSearchChange("")}><X /></Button>}
        </InputGroupAddon>
      </InputGroup>
      <div className="hidden shrink-0 items-center gap-3 sm:flex">
        {onOpenCommandMenu && (
          <Button variant="ghost" onClick={onOpenCommandMenu} aria-label="Open command menu" aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"} className="hidden gap-2 px-2.5 text-muted-foreground hover:text-foreground md:inline-flex">
            <span className="hidden lg:inline">Commands</span>
            <kbd className="rounded-sm border bg-background px-1.5 font-sans text-xs text-muted-foreground">{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </Button>
        )}
        <ButtonGroup aria-label="Add to Cabinet">
          <Button onClick={() => handleCreate("BOOKMARK")}><Plus data-icon="inline-start" /> Add bookmark</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button className="border-l border-primary-foreground/20" size="icon-lg" aria-label="Choose what to add"><CaretDown /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44"><DropdownMenuGroup>
              <DropdownMenuItem className="whitespace-nowrap" onSelect={() => handleCreate("BOOKMARK")}><BookmarkSimple /> Add bookmark</DropdownMenuItem>
              <DropdownMenuItem className="whitespace-nowrap" onSelect={() => handleCreate("NOTE")}><FileText /> Create note</DropdownMenuItem>
              {onCreateDrawing && <DropdownMenuItem className="whitespace-nowrap" onSelect={onCreateDrawing}><Scribble /> New drawing</DropdownMenuItem>}
              <DropdownMenuItem className="whitespace-nowrap" onSelect={() => setUploadOpen(true)}><UploadSimple /> Upload file</DropdownMenuItem>
            </DropdownMenuGroup></DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <BookmarkDialog isOpen={isBookmarkModalOpen} onOpenChange={setIsBookmarkModalOpen} bookmarkToEdit={bookmarkToEdit} bookmarkForm={bookmarkForm} folders={folders} tags={tags} onClose={() => setIsBookmarkModalOpen(false)} />
      <UploadFileDialog availableTags={tags ?? []} isOpen={isUploadOpen} onOpenChange={setUploadOpen} folders={folders} selectedFolderId={bookmarkForm?.state?.values?.folderId} />
    </div>
  )
}
