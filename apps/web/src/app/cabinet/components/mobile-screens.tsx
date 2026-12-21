"use client"

import type { CabinetFolder } from "@/lib/api-model"
import type { TagDto } from "@cabinet/api-client"
import React from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useTheme } from "next-themes"
import {
  Archive,
  CaretRight,
  ClockCounterClockwise,
  Desktop,
  DotsThree,
  FolderSimple,
  FolderPlus,
  Gear,
  Hash,
  Moon,
  PencilSimple,
  Plus,
  PlugsConnected,
  SignOut,
  Sun,
  Star,
  Trash,
  Tray,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { RenameTagDialog } from "./rename-tag-dialog"
import { TagDialog, useCreateTagDialog } from "./tag-dialog"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { folderAccess } from "@/lib/folder-roles"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { useHoldActionGesture } from "./hold-action-gesture"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, useDrawerCloseAction } from "@/components/ui/drawer"

const roleLabel = { VIEWER: "Viewer", CONTRIBUTOR: "Contributor", EDITOR: "Editor" } as const
const EMPTY_FOLDERS: CabinetFolder[] = []
type FolderProps = Partial<React.ComponentProps<typeof import("@/components/Folder").default>>
const Folder = dynamic<FolderProps>(() => import("@/components/Folder").then(({ default: Component }) => Component as React.ComponentType<FolderProps>), {
  ssr: false,
  loading: () => <span aria-hidden="true" className="block h-28 w-32 rounded-xl bg-muted" />,
})

function Section({ title, action, tiles, listClassName, children }: { title: string; action?: React.ReactNode; tiles?: boolean; listClassName?: string; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <div className="flex min-h-11 items-center justify-between px-1">
        <h2 id={id} className="text-sm font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      <ul className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-border bg-card",
        tiles && "grid grid-cols-2 gap-3 overflow-visible border-0 bg-transparent min-[560px]:grid-cols-3 md:grid-cols-[repeat(auto-fill,minmax(11rem,14rem))]",
        listClassName,
      )}>{children}</ul>
    </section>
  )
}

/** One tappable row: icon, title, optional detail, a trailing badge or chevron, and optional ⋯ actions. */
function Row({ icon: RowIcon, title, detail, badge, onSelect, href, actions, contextMenu, tone, artwork }: {
  icon: Icon
  title: string
  detail?: string
  badge?: React.ReactNode
  onSelect?: () => void
  href?: string
  actions?: React.ReactNode
  contextMenu?: React.ReactNode
  tone?: "destructive"
  artwork?: (open: boolean, setOpen: (open: boolean) => void) => React.ReactNode
}) {
  const suppressNextClick = React.useRef(false)
  const isMobile = useIsMobile()
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const hold = useHoldActionGesture({
    enabled: isMobile && !!artwork,
    onHold: () => setDrawerOpen(true),
  })
  const content = (
    <>
      {artwork?.(drawerOpen, setDrawerOpen)}
      <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground", artwork && "hidden")}>
        <RowIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(
          "text-base font-medium [overflow-wrap:anywhere]",
          tone === "destructive" ? "text-destructive" : "text-foreground",
          artwork && "sr-only",
        )}>{title}</span>
        {detail && <span className={cn("truncate text-sm text-muted-foreground", artwork && "text-center text-xs whitespace-normal")}>{detail}</span>}
      </span>
      {artwork && badge ? <span className="absolute top-2 left-2">{badge}</span> : badge}
      {!actions && tone !== "destructive" && <CaretRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
    </>
  )
  const className = cn(
    "flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 px-3 py-2 text-left transition-colors duration-[var(--motion-duration-state)] ease-[var(--motion-ease-out)] active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    artwork && "select-none flex-col items-stretch gap-2 rounded-md p-1 active:bg-transparent",
  )
  const trigger = href ? <Link href={href} className={className}>{content}</Link> : <button type="button" aria-haspopup={isMobile && artwork ? "dialog" : undefined}
    aria-expanded={isMobile && artwork ? drawerOpen : undefined}
    onKeyDown={(event) => {
      if (!isMobile || !artwork || (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))) return
      event.preventDefault()
      setDrawerOpen(true)
    }}
    onPointerDown={hold.onPointerDown}
    onContextMenu={isMobile && artwork ? (event) => {
      event.preventDefault()
      if (event.button === 2 && hold.lastPointerTypeRef.current !== "touch") setDrawerOpen(true)
    } : undefined}
    onClick={(event) => {
    if (hold.consumeSuppressedClick() || suppressNextClick.current) {
      event.preventDefault()
      event.stopPropagation()
      suppressNextClick.current = false
      return
    }
    onSelect?.()
  }} className={className}>{content}</button>
  return (
    <li className={cn(
      "flex items-center border-b border-border last:border-b-0",
      artwork && "group/folder-tile relative min-w-0 items-stretch border-0 bg-transparent p-2 md:pt-10",
    )}>
      {contextMenu && !isMobile ? (
        <ContextMenu modal={false} onOpenChange={(open) => {
          suppressNextClick.current = open
        }}>
          <ContextMenuTrigger asChild>
            {trigger}
          </ContextMenuTrigger>
          <ContextMenuContent className="w-52">{contextMenu}</ContextMenuContent>
        </ContextMenu>
      ) : trigger}
      {actions}
    </li>
  )
}

function RowMenu({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={cn("mr-1 size-11 shrink-0 text-muted-foreground", className)} aria-label={label}>
          <DotsThree className="size-5" weight="bold" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface FolderRowActions {
  onOpenFolder: (id: string) => void
  onEditFolder: (folder: CabinetFolder) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder: (parentId: string) => void
  onLeaveFolder: (folder: CabinetFolder) => void
}

/** React Bits folder animation; navigation and accessible name stay on the card. */
function subfolderColor(folder: CabinetFolder) {
  return folder.color || (folderAccess(folder) === "OWNER" ? "#3d8bff" : "#7889b7")
}

function FolderPreview({ folderId, title, shared, color, theme, subfolders, onOpenFolder, drawerOpen, setDrawerOpen, drawerActions }: {
  folderId: string
  title: string
  shared: boolean
  color?: string | null
  theme: "light" | "dark"
  subfolders: CabinetFolder[]
  onOpenFolder: (id: string) => void
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  drawerActions: { label: string; icon: Icon; onSelect: () => void; destructive?: boolean }[]
}) {
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => setDrawerOpen(false))
  const previewItems = React.useMemo(() => subfolders.map((folder) => ({
    type: "folder",
    title: folder.name,
    color: subfolderColor(folder),
  })), [subfolders])
  const openSubfolder = (id: string) => closeThen(() => onOpenFolder(id))
  const scrollPreview = subfolders.length > 3
  const createAction = drawerActions.find((action) => action.label === "New subfolder")
  const otherActions = drawerActions.filter((action) => action !== createAction)

  return (
    <span className="flex flex-col items-center gap-1.5">
      <span onClick={(event) => {
        if (window.matchMedia("(min-width: 768px)").matches) return
        if (!subfolders.length || !(event.target instanceof Element) || !event.target.closest("[data-folder-item]")) return
        event.preventDefault()
        event.stopPropagation()
        setDrawerOpen(true)
      }}>
      <Folder
        items={previewItems}
        openOn="click"
        interactive={false}
        draggable={false}
        zoomOnClick={false}
        intro={false}
        peek
        size={0.56}
        color={color || (shared ? "#7889b7" : "#3d8bff")}
        paperColor="#ffffff"
        theme={theme}
      />
      </span>
      <span aria-hidden="true" dir="auto" className="line-clamp-2 w-full text-center text-sm font-medium leading-5 text-foreground [overflow-wrap:anywhere]">{title}</span>
      {/* Portal clicks still bubble through React to the folder button. */}
      <span className="contents" onClick={(event) => event.stopPropagation()}>
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerContent onCloseAutoFocus={runAfterClose} className="pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <DrawerHeader className="shrink-0">
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription className="sr-only">Manage this folder or open a subfolder.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className={scrollPreview ? "touch-auto" : undefined}>
              <div
                role={scrollPreview ? "region" : undefined}
                aria-label={scrollPreview ? "Scrollable subfolder previews" : undefined}
                tabIndex={scrollPreview ? 0 : undefined}
                dir={scrollPreview ? "ltr" : undefined}
                className={cn(
                  "overflow-visible",
                  subfolders.length ? "pt-12 pb-5" : "py-4",
                  scrollPreview && "@container overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                )}
              >
                <div className="flex justify-center">
                  <Folder
                    items={previewItems}
                    layout={scrollPreview ? "scroll" : "spread"}
                    open
                    onOpenChange={() => {}}
                    onItemClick={(_item: unknown, index: number) => {
                      const selected = subfolders[index]
                      if (selected) openSubfolder(selected.id)
                    }}
                    draggable={false}
                    zoomOnClick={false}
                    intro={scrollPreview}
                    size={0.8}
                    color={color || (shared ? "#7889b7" : "#3d8bff")}
                    paperColor="#ffffff"
                    theme={theme}
                  />
                </div>
              </div>
              {scrollPreview && (
                <p className="pb-3 text-center text-xs text-muted-foreground">Swipe to see all {subfolders.length} subfolders</p>
              )}
              <div className="mx-4 mb-4 flex items-center gap-2" role="group" aria-label="Folder actions">
                <Button className="min-h-11 flex-1" onClick={() => closeThen(() => onOpenFolder(folderId))}>
                  Open folder
                </Button>
                {createAction && (
                  <Button variant="secondary" className="min-h-11" onClick={() => closeThen(createAction.onSelect)}>
                    <Plus data-icon="inline-start" />New subfolder
                  </Button>
                )}
              </div>
              {otherActions.length > 0 && (
                <div className="mx-4 flex flex-col border-t border-border pt-2">
                  {otherActions.map(({ label, icon: ActionIcon, onSelect, destructive }) => (
                    <Button key={label} variant="ghost"
                      className={cn("min-h-11 justify-start gap-2", destructive && "text-destructive hover:text-destructive")}
                      onClick={() => closeThen(onSelect)}
                    >
                      <ActionIcon data-icon="inline-start" />{label}
                    </Button>
                  ))}
                </div>
              )}
            </DrawerBody>
          </DrawerContent>
        </Drawer>
      </span>
    </span>
  )
}

/** Folder entries shared by the Folders screen and a folder's subfolders. */
export function FolderRows({ folders, all, actions, tiles }: { folders: CabinetFolder[]; all: CabinetFolder[]; actions: FolderRowActions; tiles?: boolean }) {
  const { resolvedTheme } = useTheme()
  const childrenByParent = React.useMemo(() => {
    const grouped = new Map<string, CabinetFolder[]>()
    for (const folder of all) {
      if (!folder.parentId) continue
      const children = grouped.get(folder.parentId) ?? []
      children.push(folder)
      grouped.set(folder.parentId, children)
    }
    return grouped
  }, [all])
  return folders.map((folder) => {
    const access = folderAccess(folder)
    const subfolders = childrenByParent.get(folder.id) ?? EMPTY_FOLDERS
    const children = subfolders.length
    const detail = access !== "OWNER"
      ? `Shared · ${roleLabel[access]}`
      : children ? `${children} ${children === 1 ? "subfolder" : "subfolders"}` : undefined
    return (
      <Row
        key={folder.id}
        icon={access === "OWNER" ? FolderSimple : UsersThree}
        title={folder.name}
        detail={detail}
        artwork={tiles ? (drawerOpen, setDrawerOpen) => (
          <FolderPreview folderId={folder.id} title={folder.name} shared={access !== "OWNER"} color={folder.color}
            theme={resolvedTheme === "dark" ? "dark" : "light"}
            subfolders={subfolders} onOpenFolder={actions.onOpenFolder}
            drawerOpen={drawerOpen} setDrawerOpen={setDrawerOpen}
            drawerActions={access === "OWNER" ? [
              { label: "New subfolder", icon: Plus, onSelect: () => actions.onCreateSubfolder(folder.id) },
              { label: "Rename or edit", icon: PencilSimple, onSelect: () => actions.onEditFolder(folder) },
              { label: "Delete folder", icon: Trash, destructive: true, onSelect: () => actions.onDeleteFolder(folder.id) },
            ] : [
              { label: "Leave folder", icon: SignOut, destructive: true, onSelect: () => actions.onLeaveFolder(folder) },
            ]}
          />
        ) : undefined}
        onSelect={() => actions.onOpenFolder(folder.id)}
        badge={(folder.pendingRequests ?? 0) > 0 && (
          <span title={`${folder.pendingRequests} access ${folder.pendingRequests === 1 ? "request" : "requests"}`} className="shrink-0 rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground tabular-nums">
            {folder.pendingRequests}<span className="sr-only"> access requests</span>
          </span>
        )}
        contextMenu={tiles ? (
          access === "OWNER" ? (
            <>
              <ContextMenuItem onSelect={() => actions.onCreateSubfolder(folder.id)}><Plus />New subfolder</ContextMenuItem>
              <ContextMenuItem onSelect={() => actions.onEditFolder(folder)}><PencilSimple />Rename or edit</ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem variant="destructive" onSelect={() => actions.onDeleteFolder(folder.id)}><Trash />Delete folder</ContextMenuItem>
            </>
          ) : (
            <ContextMenuItem variant="destructive" onSelect={() => actions.onLeaveFolder(folder)}><SignOut />Leave folder</ContextMenuItem>
          )
        ) : undefined}
        actions={(
          <RowMenu label={`Actions for ${folder.name}`} className={tiles ? "max-md:hidden md:absolute md:top-1 md:right-1 md:size-8 md:rounded-md md:opacity-0 md:group-hover/folder-tile:opacity-100 md:group-focus-within/folder-tile:opacity-100 md:data-[state=open]:opacity-100" : undefined}>
            {access === "OWNER" ? (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuItem onSelect={() => actions.onCreateSubfolder(folder.id)}><Plus />New subfolder</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => actions.onEditFolder(folder)}><PencilSimple />Rename or edit</DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => actions.onDeleteFolder(folder.id)}><Trash />Delete folder</DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem variant="destructive" onSelect={() => actions.onLeaveFolder(folder)}><SignOut />Leave folder</DropdownMenuItem>
            )}
          </RowMenu>
        )}
      />
    )
  })
}

/** The phone's Folders tab: a full screen like Google Drive's Files, not a side sheet. */
function TagChip({ tag, onOpen, onRename, onDelete }: {
  tag: TagDto
  onOpen: () => void
  onRename: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => setOpen(false))
  const hold = useHoldActionGesture({ enabled: !open, onHold: () => setOpen(true) })

  return (
    <li className="min-w-0 max-w-full">
      <button type="button" title={tag.name} aria-haspopup="dialog" aria-expanded={open}
        className="flex min-h-11 max-w-full touch-manipulation select-none items-center gap-2 rounded-full bg-secondary px-3 py-1 text-left text-sm font-medium text-secondary-foreground transition-[background-color,scale] duration-150 hover:bg-muted active:bg-muted focus-visible:outline-2 focus-visible:outline-ring md:min-h-9 md:gap-1.5 md:px-2 motion-safe:data-[hold-pressing]:scale-[0.96] motion-reduce:transition-none"
        style={{ WebkitTouchCallout: "none" }}
        onPointerDown={hold.onPointerDown}
        onContextMenu={(event) => {
          event.preventDefault()
          if (hold.lastPointerTypeRef.current !== "touch") setOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return
          event.preventDefault()
          setOpen(true)
        }}
        onClick={() => {
          if (!open && !hold.consumeSuppressedClick()) onOpen()
        }}
      >
        <Hash aria-hidden="true" className="size-4 shrink-0 text-muted-foreground md:size-3.5" />
        <span dir="auto" className="min-w-0 truncate">{tag.name}</span>
        {(tag.bookmarkCount ?? 0) > 0 && (
          <span className="shrink-0 rounded-full bg-background/70 px-1.5 text-xs tabular-nums text-muted-foreground md:px-1">
            {tag.bookmarkCount}<span className="sr-only"> items</span>
          </span>
        )}
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent onCloseAutoFocus={runAfterClose} className="pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <DrawerHeader>
            <DrawerTitle className="text-left [overflow-wrap:anywhere]">#{tag.name}</DrawerTitle>
            <DrawerDescription className="sr-only">Manage this tag.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-1 px-3">
            <Button variant="ghost" className="min-h-11 justify-start gap-3" onClick={() => closeThen(onRename)}>
              <PencilSimple aria-hidden="true" />Rename
            </Button>
            <Button variant="ghost" className="min-h-11 justify-start gap-3 text-destructive hover:text-destructive" onClick={() => closeThen(onDelete)}>
              <Trash aria-hidden="true" />Delete tag
            </Button>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </li>
  )
}

export function FoldersScreen({ folders, tags, actions, onCreateFolder, onOpenTag, onDeleteTag }: {
  folders: CabinetFolder[]
  tags: TagDto[]
  actions: FolderRowActions
  onCreateFolder: () => void
  onOpenTag: (name: string) => void
  onDeleteTag: (id: string) => void
}) {
  const [tagToRename, setTagToRename] = React.useState<TagDto | null>(null)
  const { isTagModalOpen, setIsTagModalOpen, isCreatingTag, tagForm, openTagDialog } = useCreateTagDialog()
  const own = folders.filter((f) => folderAccess(f) === "OWNER" && !f.parentId)
  const shared = folders.filter((f) => folderAccess(f) !== "OWNER")
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold leading-7 tracking-tight sm:text-2xl">Folders</h1>
        <Button variant="secondary" className="h-11 rounded-full md:h-9" onClick={onCreateFolder}><FolderPlus data-icon="inline-start" />New folder</Button>
      </div>
      <Section title="My folders" tiles={own.length > 0}>
        {own.length ? <FolderRows folders={own} all={folders} actions={actions} tiles /> : (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">No folders yet. Create one to group your links and notes.</li>
        )}
      </Section>
      {shared.length > 0 && <Section title="Shared with me" tiles><FolderRows folders={shared} all={folders} actions={actions} tiles /></Section>}
      <Section title="Tags" action={<Button type="button" variant="ghost" size="icon" className="size-11 md:size-9" aria-label="Create tag" onClick={openTagDialog}><Plus /></Button>} listClassName="flex-row flex-wrap gap-2 overflow-visible border-0 bg-transparent md:gap-1.5">
        {tags.map((tag) => (
          <TagChip key={tag.id} tag={tag}
            onOpen={() => onOpenTag(tag.name)}
            onRename={() => setTagToRename(tag)}
            onDelete={() => onDeleteTag(tag.id)}
          />
        ))}
        {tags.length === 0 && <li className="px-1 text-sm text-muted-foreground">No tags yet.</li>}
      </Section>
      <TagDialog isOpen={isTagModalOpen} onOpenChange={setIsTagModalOpen} tagForm={tagForm}
        isCreatingTag={isCreatingTag} onClose={() => setIsTagModalOpen(false)} />
      <RenameTagDialog tag={tagToRename} onOpenChange={(open) => { if (!open) setTagToRename(null) }} />
    </div>
  )
}

/** The phone's More tab: the rest of the library, then account and app settings. */
export function MoreScreen({ user, trashCount, onOpenView, onLogout }: {
  user?: { name?: string | null; email?: string | null }
  trashCount?: number
  onOpenView: (view: "favorites" | "unsorted" | "archive" | "trash") => void
  onLogout: () => void
}) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  const activeTheme = mounted && (theme === "light" || theme === "dark") ? theme : "system"
  const themeOffset = { light: "0%", dark: "100%", system: "200%" }[activeTheme]

  return (
    <div className="flex flex-col gap-4 pb-2">
      <h1 className="text-xl font-semibold leading-7 tracking-tight sm:text-2xl">More</h1>
      <Section title="Library" listClassName="grid grid-cols-2 gap-2 overflow-visible border-0 bg-transparent">
        {([
          { view: "favorites", title: "Favorites", icon: Star },
          { view: "unsorted", title: "Unsorted", icon: Tray },
          { view: "archive", title: "Archive", icon: Archive },
          { view: "trash", title: "Trash", icon: Trash },
        ] as const).map(({ view, title, icon: ShortcutIcon }) => (
          <li key={view} className="min-w-0">
            <button type="button" onClick={() => onOpenView(view)}
              className="flex min-h-20 w-full flex-col items-start justify-between gap-2 rounded-xl border border-border bg-card p-3 text-left text-sm font-medium transition-colors hover:bg-muted active:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="flex w-full items-center justify-between gap-1">
                <ShortcutIcon aria-hidden="true" className="size-5 text-muted-foreground" />
                {view === "trash" && !!trashCount && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                    {trashCount}<span className="sr-only"> items</span>
                  </span>
                )}
              </span>
              <span>{title}</span>
            </button>
          </li>
        ))}
      </Section>
      {user && (
        <Section title="Account">
          <li className="flex min-h-16 items-center gap-3 px-3 py-2">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold">
              {Array.from(user.name?.trim() || user.email?.trim() || "?")[0]?.toLocaleUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{user.name || "Your account"}</p>
              {user.email && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{user.email}</p>}
            </div>
          </li>
        </Section>
      )}
      <Section title="Preferences">
        <Row icon={Gear} title="Settings" href="/cabinet/settings" />
        <Row icon={PlugsConnected} title="Integrations & import" href="/cabinet/integrations" />
        <Row icon={ClockCounterClockwise} title="Activity" href="/cabinet/activity" />
      </Section>
      <div className="flex flex-col gap-2 px-1">
        <p id="more-theme" className="text-sm font-medium text-muted-foreground">Theme</p>
        <ToggleGroup
          type="single"
          aria-labelledby="more-theme"
          value={activeTheme}
          onValueChange={(value) => { if (value) setTheme(value) }}
          className="relative isolate grid w-full grid-cols-3 gap-0 rounded-full bg-muted p-1"
        >
          <span className="pointer-events-none absolute inset-1 grid grid-cols-3" aria-hidden="true">
            <span
              className="rounded-full bg-card shadow-xs transition-transform duration-200 ease-[var(--motion-ease-out)] motion-reduce:transition-none"
              style={{ transform: `translateX(${themeOffset})` }}
            />
          </span>
          {([["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "System", Desktop]] as const).map(([value, label, ThemeIcon]) => (
            <ToggleGroupItem key={value} value={value}
              className="relative min-h-11 min-w-0 gap-1.5 rounded-full px-1.5 text-muted-foreground data-[state=on]:bg-transparent data-[state=on]:text-foreground"
            >
              <ThemeIcon aria-hidden="true" />{label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="border-t border-border pt-2">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="ghost"
              className="min-h-11 justify-start gap-2 text-destructive hover:text-destructive"
            >
              <SignOut aria-hidden="true" /> Sign out
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sign out of Cabinet?</AlertDialogTitle>
              <AlertDialogDescription>You’ll need to sign in again to access your library.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onLogout}>Sign out</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
