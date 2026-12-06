"use client"

import {
  BookmarkSimple,
  FileText,
  Folder,
  HouseSimple,
  Scribble,
  UserCircle,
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

export type MobileTab = "all" | "folders" | "add" | "library"

interface MobileBottomNavProps {
  activeTab: MobileTab
  onSelectTab: (tab: MobileTab) => void
  addOpen: boolean
  onAddOpenChange: (open: boolean) => void
  onOpenAdd: () => void
  onCreateNote: () => void
  onCreateDrawing?: () => void
}

/** One icon-only destination in the floating mobile dock. */
function NavTab({ label, icon: TabIcon, active, onClick }: { label: string; icon: Icon; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-2xl bg-card text-muted-foreground shadow-md shadow-black/20 transition-[background-color,color,transform] duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:size-14",
        active ? "text-foreground" : "hover:text-foreground",
      )}
    >
      <TabIcon aria-hidden="true" className="size-6" weight={active ? "fill" : "regular"} />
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

/** Phone navigation: a floating icon dock with three destinations. */
export function MobileBottomNav({
  activeTab,
  onSelectTab,
  addOpen,
  onAddOpenChange,
  onOpenAdd,
  onCreateNote,
  onCreateDrawing,
}: MobileBottomNavProps) {
  // Close the sheet first so the next screen or dialog takes focus.
  const add = (action: () => void) => () => {
    onAddOpenChange(false)
    action()
  }

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 flex justify-center px-2 md:hidden"
      >
        <div className="flex max-w-full items-center gap-2">
          <NavTab label="All" icon={HouseSimple} active={activeTab === "all"} onClick={() => onSelectTab("all")} />
          <NavTab label="Folders" icon={Folder} active={activeTab === "folders"} onClick={() => onSelectTab("folders")} />
          <NavTab label="More" icon={UserCircle} active={activeTab === "library"} onClick={() => onSelectTab("library")} />
        </div>
      </nav>

      <Drawer open={addOpen} onOpenChange={onAddOpenChange}>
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
