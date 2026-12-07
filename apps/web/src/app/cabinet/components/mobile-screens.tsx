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
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, useDrawerCloseAction } from "@/components/ui/drawer"

const roleLabel = { VIEWER: "Viewer", CONTRIBUTOR: "Contributor", EDITOR: "Editor" } as const
const EMPTY_FOLDERS: CabinetFolder[] = []
type FolderProps = Partial<React.ComponentProps<typeof import("@/components/Folder").default>>
const Folder = dynamic<FolderProps>(() => import("@/components/Folder").then(({ default: Component }) => Component as React.ComponentType<FolderProps>), {
  ssr: false,
  loading: () => <span aria-hidden="true" className="block h-28 w-32 rounded-xl bg-muted" />,
})

function Section({ title, action, tiles, children }: { title: string; action?: React.ReactNode; tiles?: boolean; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <div className="flex min-h-11 items-center justify-between px-1">
        <h2 id={id} className="text-sm font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      <ul className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-border bg-card",
        tiles && "max-md:grid max-md:grid-cols-2 max-md:gap-3 max-md:overflow-visible max-md:border-0 max-md:bg-transparent min-[560px]:max-md:grid-cols-3",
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
  artwork?: React.ReactNode
}) {
  const suppressNextClick = React.useRef(false)
  const content = (
    <>
      {artwork}
      <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground", artwork && "max-md:hidden")}>
        <RowIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(
          "text-base font-medium [overflow-wrap:anywhere]",
          tone === "destructive" ? "text-destructive" : "text-foreground",
          artwork && "max-md:sr-only",
        )}>{title}</span>
        {detail && <span className={cn("truncate text-sm text-muted-foreground", artwork && "max-md:text-center max-md:text-xs max-md:whitespace-normal")}>{detail}</span>}
      </span>
      {artwork && badge ? <span className="max-md:absolute max-md:top-2 max-md:right-2">{badge}</span> : badge}
      {!actions && tone !== "destructive" && <CaretRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
    </>
  )
  const className = cn(
    "flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 px-3 py-2 text-left transition-colors duration-[var(--motion-duration-state)] ease-[var(--motion-ease-out)] active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    artwork && "max-md:select-none max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:rounded-xl max-md:p-0",
  )
  const trigger = href ? <Link href={href} className={className}>{content}</Link> : <button type="button" onClick={(event) => {
    if (suppressNextClick.current) {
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
      artwork && "max-md:relative max-md:min-w-0 max-md:items-stretch max-md:rounded-xl max-md:border-0",
    )}>
      {contextMenu ? (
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
function FolderPreview({ title, shared, theme, subfolders, onOpenFolder }: { title: string; shared: boolean; theme: "light" | "dark"; subfolders: CabinetFolder[]; onOpenFolder: (id: string) => void }) {
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => setDrawerOpen(false))
  const papers = React.useMemo(() => subfolders.slice(0, 6).map((folder) => ({ title: folder.name })), [subfolders])
  const openSubfolder = (id: string) => closeThen(() => onOpenFolder(id))
  return (
    <span className="flex flex-col items-center gap-1.5 md:hidden">
      <span onClick={(event) => {
        if (!subfolders.length || !(event.target instanceof Element) || !event.target.closest("[data-folder-item]")) return
        event.preventDefault()
        event.stopPropagation()
        setDrawerOpen(true)
      }}>
      <Folder
        items={papers}
        openOn="click"
        interactive={false}
        draggable={false}
        zoomOnClick={false}
        intro={false}
        peek
        size={0.56}
        color={shared ? "#7889b7" : "#3d8bff"}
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
              <DrawerDescription className="sr-only">Choose a subfolder to open.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody>
              <div className="flex justify-center overflow-visible py-14">
                <Folder items={papers} open onOpenChange={() => {}} onItemClick={(_item: unknown, index: number) => {
                  const selected = subfolders[index]
                  if (selected) openSubfolder(selected.id)
                }} draggable={false} zoomOnClick={false} intro={false} size={0.8} color={shared ? "#7889b7" : "#3d8bff"} paperColor="#ffffff" theme={theme} />
              </div>
              <ul aria-label="Subfolders" className="mx-4 divide-y divide-border rounded-xl border border-border bg-card p-1">
                {subfolders.map((folder) => (
                  <li key={folder.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto min-h-12 w-full justify-start gap-3 rounded-lg py-2 text-left"
                      onClick={() => openSubfolder(folder.id)}
                    >
                      <FolderSimple aria-hidden="true" className="size-5 text-muted-foreground" />
                      <span dir="auto" className="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">{folder.name}</span>
                      <CaretRight aria-hidden="true" className="size-4 text-muted-foreground" />
                    </Button>
                  </li>
                ))}
              </ul>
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
        artwork={tiles ? <FolderPreview title={folder.name} shared={access !== "OWNER"} theme={resolvedTheme === "dark" ? "dark" : "light"} subfolders={subfolders} onOpenFolder={actions.onOpenFolder} /> : undefined}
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
          <RowMenu label={`Actions for ${folder.name}`} className={tiles ? "max-md:hidden" : undefined}>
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
export function FoldersScreen({ folders, tags, actions, onCreateFolder, onOpenTag, onDeleteTag }: {
  folders: CabinetFolder[]
  tags: TagDto[]
  actions: FolderRowActions
  onCreateFolder: () => void
  onOpenTag: (name: string) => void
  onDeleteTag: (id: string) => void
}) {
  const [tagToRename, setTagToRename] = React.useState<TagDto | null>(null)
  const own = folders.filter((f) => folderAccess(f) === "OWNER" && !f.parentId)
  const shared = folders.filter((f) => folderAccess(f) !== "OWNER")
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold leading-7 tracking-tight sm:text-2xl">Folders</h1>
        <Button variant="outline" className="h-11 rounded-full" onClick={onCreateFolder}><FolderPlus data-icon="inline-start" />New folder</Button>
      </div>
      <Section title="My folders" tiles={own.length > 0}>
        {own.length ? <FolderRows folders={own} all={folders} actions={actions} tiles /> : (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">No folders yet. Create one to group your links and notes.</li>
        )}
      </Section>
      {shared.length > 0 && <Section title="Shared with me" tiles><FolderRows folders={shared} all={folders} actions={actions} tiles /></Section>}
      {tags.length > 0 && (
        <Section title="Tags">
          {tags.map((tag) => (
            <Row
              key={tag.id}
              icon={Hash}
              title={tag.name}
              onSelect={() => onOpenTag(tag.name)}
              badge={(tag.bookmarkCount ?? 0) > 0 && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{tag.bookmarkCount}</span>}
              actions={
                <RowMenu label={`Actions for #${tag.name}`}>
                  <DropdownMenuItem onSelect={() => setTagToRename(tag)}><PencilSimple />Rename</DropdownMenuItem>
                  <DropdownMenuSeparator className="mx-1 my-1" />
                  <DropdownMenuItem variant="destructive" onSelect={() => onDeleteTag(tag.id)}><Trash />Delete tag</DropdownMenuItem>
                </RowMenu>
              }
            />
          ))}
        </Section>
      )}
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
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold leading-7 tracking-tight sm:text-2xl">More</h1>
      <Section title="Library">
        <Row icon={Star} title="Favorites" onSelect={() => onOpenView("favorites")} />
        <Row icon={Tray} title="Unsorted" detail="Items not in a folder" onSelect={() => onOpenView("unsorted")} />
        <Row icon={Archive} title="Archive" onSelect={() => onOpenView("archive")} />
        <Row icon={Trash} title="Trash" onSelect={() => onOpenView("trash")}
          badge={!!trashCount && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{trashCount}</span>} />
      </Section>
      <Section title="Account">
        {user && (
          <li className="flex min-h-14 flex-col justify-center border-b border-border px-4 py-2">
            <span className="text-base font-medium [overflow-wrap:anywhere]">{user.name || "Your account"}</span>
            {user.email && <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{user.email}</span>}
          </li>
        )}
        <Row icon={Gear} title="Settings" href="/cabinet/settings" />
        <Row icon={PlugsConnected} title="Integrations & import" href="/cabinet/integrations" />
        <Row icon={ClockCounterClockwise} title="Activity" href="/cabinet/activity" />
      </Section>
      <div className="flex flex-col gap-2 px-1">
        <p id="more-theme" className="text-sm font-medium text-muted-foreground">Theme</p>
        <ToggleGroup type="single" variant="outline" aria-labelledby="more-theme" value={mounted ? theme || "system" : "system"} onValueChange={(value) => { if (value) setTheme(value) }} className="w-full">
          {([["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "System", Desktop]] as const).map(([value, label, ThemeIcon]) => (
            <ToggleGroupItem key={value} value={value} className="min-h-11 flex-1 gap-2"><ThemeIcon />{label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
        <Row icon={SignOut} title="Sign out" onSelect={onLogout} tone="destructive" />
      </ul>
    </div>
  )
}
