"use client"

import React from "react"
import {
  BookmarkSimple,
  DotsThreeOutline,
  FileText,
  Folder,
  Plus,
  Scribble,
  SquaresFour,
  Star,
  type Icon,
} from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"

export type MobileTab = "all" | "folders" | "add" | "favorites" | "library"

interface MobileBottomNavProps {
  activeTab: MobileTab
  onSelectTab: (tab: MobileTab) => void
  onOpenAdd: () => void
  onCreateNote: () => void
  onCreateDrawing?: () => void
}

/** One bottom-bar destination: icon in a pill that fills when active, label below. */
function NavTab({ label, icon: TabIcon, active, onClick }: { label: string; icon: Icon; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className="group flex min-h-14 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150 group-active:scale-95 motion-reduce:transition-none",
          active ? "bg-secondary text-foreground" : "text-muted-foreground",
        )}
      >
        <TabIcon className="size-5" weight={active ? "fill" : "regular"} />
      </span>
      <span className={cn("text-xs", active ? "font-semibold text-foreground" : "font-medium text-muted-foreground")}>{label}</span>
    </button>
  )
}

/** A large action-sheet row: icon, title and what it creates. */
function AddOption({ icon: OptionIcon, title, description, onSelect }: { icon: Icon; title: string; description: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-14 w-full touch-manipulation items-center gap-4 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted active:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
        <OptionIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-base font-medium text-foreground">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
    </button>
  )
}

/** Phone navigation: four destinations (each a page) and a centered Add. */
export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onOpenAdd,
  onCreateNote,
  onCreateDrawing,
}: MobileBottomNavProps) {
  const [addOpen, setAddOpen] = React.useState(false)
  // Close the sheet first so the next screen or dialog takes focus.
  const add = (action: () => void) => () => {
    setAddOpen(false)
    action()
  }

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-card/85 md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-stretch px-1">
          <NavTab label="All" icon={SquaresFour} active={activeTab === "all"} onClick={() => onSelectTab("all")} />
          <NavTab label="Folders" icon={Folder} active={activeTab === "folders"} onClick={() => onSelectTab("folders")} />
          <div className="flex flex-1 items-center justify-center">
            <button
              type="button"
              aria-label="Add to Cabinet"
              aria-haspopup="dialog"
              aria-expanded={addOpen}
              onClick={() => setAddOpen(true)}
              className="flex size-12 touch-manipulation items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
            >
              <Plus className="size-6" weight="bold" />
            </button>
          </div>
          <NavTab label="Favorites" icon={Star} active={activeTab === "favorites"} onClick={() => onSelectTab("favorites")} />
          <NavTab label="More" icon={DotsThreeOutline} active={activeTab === "library"} onClick={() => onSelectTab("library")} />
        </div>
      </nav>

      <Drawer open={addOpen} onOpenChange={setAddOpen}>
        <DrawerContent className="pb-[calc(env(safe-area-inset-bottom)+1rem)] md:hidden">
          <DrawerHeader className="text-left">
            <DrawerTitle>Add to Cabinet</DrawerTitle>
            <DrawerDescription>Save a link or start something new.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-1 px-2">
            <AddOption icon={BookmarkSimple} title="Bookmark" description="Save a link to read later" onSelect={add(onOpenAdd)} />
            <AddOption icon={FileText} title="Note" description="Write something in Cabinet" onSelect={add(onCreateNote)} />
            {onCreateDrawing && <AddOption icon={Scribble} title="Drawing" description="Sketch on a blank canvas" onSelect={add(onCreateDrawing)} />}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}
