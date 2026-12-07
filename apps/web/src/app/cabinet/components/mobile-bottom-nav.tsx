"use client"

import {
  BookmarkSimple,
  DotsThreeOutline,
  FileText,
  Folder,
  Plus,
  Scribble,
  SquaresFour,
  UploadSimple,
  type Icon,
} from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  useDrawerCloseAction,
} from "@/components/ui/drawer"

export type MobileTab = "all" | "folders" | "add" | "library"

interface MobileBottomNavProps {
  activeTab: MobileTab
  onSelectTab: (tab: MobileTab) => void
  addOpen: boolean
  onAddOpenChange: (open: boolean) => void
  onOpenAdd: () => void
  onOpenUpload: () => void
  onCreateNote: () => void
  onCreateDrawing?: () => void
}

function NavTab({ label, icon: TabIcon, active, onClick }: { label: string; icon: Icon; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex min-h-12 min-w-0 flex-1 touch-manipulation select-none flex-col items-center justify-center gap-0 rounded-full text-[0.6875rem]/4 font-medium transition-[background-color,scale] duration-150 ease-out active:scale-95 active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring min-[360px]:text-xs motion-reduce:transition-none",
        active ? "bg-muted text-foreground" : "text-foreground/85",
      )}
    >
      <TabIcon aria-hidden="true" className="size-[1.125rem]" weight={active ? "fill" : "regular"} />
      <span>{label}</span>
    </button>
  )
}

/** A large action-sheet row: icon, title and what it creates. */
function AddOption({ icon: OptionIcon, title, description, onSelect }: { icon: Icon; title: string; description: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-14 w-full touch-manipulation items-center gap-4 rounded-lg px-3 py-2 text-left transition-colors duration-[var(--motion-duration-state)] ease-[var(--motion-ease-out)] hover:bg-muted active:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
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

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  addOpen,
  onAddOpenChange,
  onOpenAdd,
  onOpenUpload,
  onCreateNote,
  onCreateDrawing,
}: MobileBottomNavProps) {
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => onAddOpenChange(false))
  const add = (action: () => void) => () => closeThen(action)

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 pt-4 pr-[max(0.75rem,env(safe-area-inset-right,0px))] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))] min-[360px]:pr-[max(1rem,env(safe-area-inset-right,0px))] min-[360px]:pl-[max(1rem,env(safe-area-inset-left,0px))] md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center gap-3 min-[360px]:gap-4">
          <div className="flex min-w-0 flex-1 items-center rounded-full bg-card p-1 shadow-[0_4px_16px_rgb(0_0_0/0.05)]">
            <NavTab label="All" icon={SquaresFour} active={activeTab === "all"} onClick={() => onSelectTab("all")} />
            <NavTab label="Folders" icon={Folder} active={activeTab === "folders"} onClick={() => onSelectTab("folders")} />
            <NavTab label="More" icon={DotsThreeOutline} active={activeTab === "library"} onClick={() => onSelectTab("library")} />
          </div>
          <button
            type="button"
            aria-label="Add to Cabinet"
            aria-haspopup="dialog"
            aria-expanded={addOpen}
            onClick={() => onAddOpenChange(true)}
            className="flex size-12 shrink-0 touch-manipulation select-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_4px_16px_rgb(0_0_0/0.10)] transition-transform duration-150 ease-out active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-[360px]:size-14 motion-reduce:transition-none"
          >
            <Plus aria-hidden="true" className="size-6" weight="bold" />
          </button>
        </div>
      </nav>

      <Drawer open={addOpen} onOpenChange={onAddOpenChange}>
        <DrawerContent onCloseAutoFocus={runAfterClose} className="pb-[calc(env(safe-area-inset-bottom)+1rem)] md:hidden">
          <DrawerHeader className="shrink-0 text-left">
            <DrawerTitle>Add to Cabinet</DrawerTitle>
            <DrawerDescription>Save a link or start something new.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-1 px-2">
            <AddOption icon={BookmarkSimple} title="Bookmark" description="Save a link to read later" onSelect={add(onOpenAdd)} />
            <AddOption icon={UploadSimple} title="Upload file" description="Save a PDF or image" onSelect={add(onOpenUpload)} />
            <AddOption icon={FileText} title="Note" description="Write something in Cabinet" onSelect={add(onCreateNote)} />
            {onCreateDrawing && <AddOption icon={Scribble} title="Drawing" description="Sketch on a blank canvas" onSelect={add(onCreateDrawing)} />}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  )
}
