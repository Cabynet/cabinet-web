"use client"

import React from "react"
import Link from "next/link"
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
import { folderAccess } from "@/lib/folder-roles"

const roleLabel = { VIEWER: "Viewer", CONTRIBUTOR: "Contributor", EDITOR: "Editor" } as const

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <div className="flex min-h-11 items-center justify-between px-1">
        <h2 id={id} className="text-sm font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">{children}</ul>
    </section>
  )
}

/** One tappable row: icon, title, optional detail, a trailing badge or chevron, and optional ⋯ actions. */
function Row({ icon: RowIcon, title, detail, badge, onSelect, href, actions, tone }: {
  icon: Icon
  title: string
  detail?: string
  badge?: React.ReactNode
  onSelect?: () => void
  href?: string
  actions?: React.ReactNode
  tone?: "destructive"
}) {
  const content = (
    <>
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground">
        <RowIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={tone === "destructive" ? "text-base font-medium text-destructive [overflow-wrap:anywhere]" : "text-base font-medium text-foreground [overflow-wrap:anywhere]"}>{title}</span>
        {detail && <span className="truncate text-sm text-muted-foreground">{detail}</span>}
      </span>
      {badge}
      {!actions && tone !== "destructive" && <CaretRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
    </>
  )
  const className = "flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 px-3 py-2 text-left transition-colors active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
  return (
    <li className="flex items-center border-b border-border last:border-b-0">
      {href ? <Link href={href} className={className}>{content}</Link> : <button type="button" onClick={onSelect} className={className}>{content}</button>}
      {actions}
    </li>
  )
}

function RowMenu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="mr-1 size-11 shrink-0 text-muted-foreground" aria-label={label}>
          <DotsThree className="size-5" weight="bold" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface FolderRowActions {
  onOpenFolder: (id: string) => void
  onEditFolder: (folder: any) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder: (parentId: string) => void
  onLeaveFolder: (folder: any) => void
}

/** Folder rows shared by the Folders screen and a folder's subfolders. */
export function FolderRows({ folders, all, actions }: { folders: any[]; all: any[]; actions: FolderRowActions }) {
  return folders.map((folder) => {
    const access = folderAccess(folder)
    const children = all.filter((f) => f.parentId === folder.id).length
    const detail = access !== "OWNER"
      ? `Shared · ${roleLabel[access]}`
      : children ? `${children} ${children === 1 ? "subfolder" : "subfolders"}` : undefined
    return (
      <Row
        key={folder.id}
        icon={access === "OWNER" ? FolderSimple : UsersThree}
        title={folder.name}
        detail={detail}
        onSelect={() => actions.onOpenFolder(folder.id)}
        badge={folder.pendingRequests > 0 && (
          <span title={`${folder.pendingRequests} access ${folder.pendingRequests === 1 ? "request" : "requests"}`} className="shrink-0 rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground tabular-nums">
            {folder.pendingRequests}<span className="sr-only"> access requests</span>
          </span>
        )}
        actions={
          <RowMenu label={`Actions for ${folder.name}`}>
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
        }
      />
    )
  })
}

/** The phone's Folders tab: a full screen like Google Drive's Files, not a side sheet. */
export function FoldersScreen({ folders, tags, actions, onCreateFolder, onOpenTag, onDeleteTag }: {
  folders: any[]
  tags: any[]
  actions: FolderRowActions
  onCreateFolder: () => void
  onOpenTag: (name: string) => void
  onDeleteTag: (id: string) => void
}) {
  const [tagToRename, setTagToRename] = React.useState<any | null>(null)
  const own = folders.filter((f) => folderAccess(f) === "OWNER" && !f.parentId)
  const shared = folders.filter((f) => folderAccess(f) !== "OWNER")
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold leading-7 tracking-tight sm:text-2xl">Folders</h1>
        <Button variant="outline" className="h-11" onClick={onCreateFolder}><FolderPlus data-icon="inline-start" />New folder</Button>
      </div>
      <Section title="My folders">
        {own.length ? <FolderRows folders={own} all={folders} actions={actions} /> : (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">No folders yet. Create one to group your links and notes.</li>
        )}
      </Section>
      {shared.length > 0 && <Section title="Shared with me"><FolderRows folders={shared} all={folders} actions={actions} /></Section>}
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
                  <DropdownMenuSeparator />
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
