import type { CabinetFolder } from "@/lib/api-model"
import type { TagDto } from "@cabinet/api-client"
import type { UserSession } from "@/lib/auth-client"
import React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { authClient } from "@/lib/auth-client"
import { useQueryClient } from "@tanstack/react-query"
import { TagDialog, useCreateTagDialog } from "./tag-dialog"
import {
  BookmarkSimple,
  ClockCounterClockwise,
  Star,
  Tray,
  Archive,
  FolderPlus,
  FolderSimple,
  Trash,
  Gear,
  PlugsConnected,
  CaretUpDown,
  Sun,
  Moon,
  Desktop,
  SignOut,
  X,
} from "@phosphor-icons/react"
import { toast } from "@/components/ui/sonner"
import { FolderTree } from "./folder-tree"
import type { FolderDrop } from "@/lib/folder-sortable"
import {
  SidebarHeader, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupLabel, SidebarGroupAction, SidebarGroupContent,
  SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarMenuBadge,
  useSidebar,
} from "@/components/ui/sidebar"
import { CabinetBrand } from "@/components/cabinet-brand"
import { SidebarTags } from "./sidebar-tags"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

interface SidebarFiltersProps {
  user?: UserSession["user"] | null
  onLogout?: () => void
  selectedFolderId?: string
  onSelectFolder: (id: string | undefined) => void
  selectedTag?: string
  onSelectTag: (tag: string | undefined) => void
  filterFavorite?: boolean
  onSelectFavorite: (fav: boolean | undefined) => void
  filterUnsorted?: boolean
  onSelectUnsorted?: (unsorted: boolean) => void
  filterArchived?: boolean
  onSelectArchived: (arch: boolean | undefined) => void
  folders: CabinetFolder[]
  tags: TagDto[]
  onDeleteTag: (id: string) => void
  onCreateTag?: (name: string) => Promise<void>
  page?: "folders" | "more" | null
  onOpenPage?: (page: "folders" | "more") => void
  setIsFolderModalOpen: (open: boolean) => void
  onEditFolder: (folder: CabinetFolder) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder?: (parentId: string) => void
  onMoveFolder: (id: string, drop: FolderDrop) => void
  savingFolderMove: boolean
  filterBroken?: boolean
  onSelectBroken: (broken: boolean | undefined) => void
  filterDuplicates?: boolean
  onSelectDuplicates: (dup: boolean | undefined) => void
  filterTrash?: boolean
  onSelectTrash?: (trash: boolean | undefined) => void
  onSelectType?: (type: "BOOKMARK" | "NOTE" | "DRAWING" | undefined) => void
  onSelectContentType?: (type: string | undefined) => void
  healthSummary?: { trash?: number }
  resetFolderForm: () => void
  onItemSelect?: () => void
  onDropBookmarkToFolder?: (folderId: string, bookmarkIds: string[]) => void
  onLeaveFolder?: (folder: CabinetFolder) => void
}

function WorkspaceSidebarGroup({ title, action, children, menu = false }: { title: string; action?: React.ReactNode; children: React.ReactNode; menu?: boolean }) {
  return <SidebarGroup>
    <SidebarGroupLabel>{title}</SidebarGroupLabel>
    {action && <SidebarGroupAction asChild>{action}</SidebarGroupAction>}
    <SidebarGroupContent>{menu ? <SidebarMenu>{children}</SidebarMenu> : children}</SidebarGroupContent>
  </SidebarGroup>
}

function WorkspaceSidebarItem({ icon, label, badge, ...props }: React.ComponentProps<typeof SidebarMenuButton> & { icon: React.ReactNode; label: string; badge?: React.ReactNode }) {
  return <SidebarMenuItem>
    <SidebarMenuButton {...props} aria-current={props.isActive ? "page" : undefined} tooltip={label} className="pr-8 data-[active=false]:text-muted-foreground">{icon}<span>{label}</span></SidebarMenuButton>
    {badge != null && <SidebarMenuBadge>{badge}</SidebarMenuBadge>}
  </SidebarMenuItem>
}

export function CabinetSidebarFilters({
  user: userProp,
  page,
  onOpenPage,
  onLogout: onLogoutProp,
  selectedFolderId,
  onSelectFolder,
  selectedTag,
  onSelectTag,
  filterFavorite,
  onSelectFavorite,
  filterUnsorted,
  onSelectUnsorted,
  filterArchived,
  onSelectArchived,
  folders,
  tags,
  onDeleteTag,
  onCreateTag,
  setIsFolderModalOpen,
  onEditFolder,
  onDeleteFolder,
  onCreateSubfolder,
  onMoveFolder,
  savingFolderMove,
  filterBroken,
  onSelectBroken,
  filterDuplicates,
  onSelectDuplicates,
  filterTrash,
  onSelectTrash,
  onSelectType,
  onSelectContentType,
  healthSummary,
  resetFolderForm,
  onItemSelect,
  onDropBookmarkToFolder,
  onLeaveFolder,
}: SidebarFiltersProps) {
  const router = useRouter()
  const { isMobile, setOpenMobile } = useSidebar()
  const { theme, setTheme } = useTheme()
  const { data: session } = authClient.useSession()
  const currentUser = userProp !== undefined ? userProp : session?.user
  // Like Google Drive: your own folders, then the ones other people shared with you.
  const ownFolders = folders.filter((folder) => folder.isOwner !== false)
  const sharedFolders = folders.filter((folder) => folder.isOwner === false)
  const selectFolder = (id: string) => {
    onSelectFolder(id)
    onSelectTag(undefined)
    onSelectFavorite(undefined)
    onSelectArchived(undefined)
    onSelectBroken(undefined)
    onSelectDuplicates(undefined)
    onSelectTrash?.(undefined)
    onItemSelect?.()
  }

  const handleLogout = async () => {
    if (onLogoutProp) {
      onLogoutProp()
      return
    }
    try {
      const { error } = await authClient.signOut()
      if (error) throw new Error(error.message || "Sign-out failed")
      queryClient.clear()
      toast.success("Logged out successfully")
      router.replace("/login")
    } catch {
      toast.error("Sign-out failed. Try again.")
    }
  }

  const queryClient = useQueryClient()
  const { isTagModalOpen, setIsTagModalOpen, isCreatingTag, tagForm, openTagDialog } = useCreateTagDialog(onCreateTag)

  return (
    <nav data-bookmark-sidebar aria-label="Library navigation" className="flex h-full min-h-0 w-full flex-col">
      <SidebarHeader className="flex min-h-16 flex-row items-center justify-between px-4 py-3">
        <CabinetBrand />
        {isMobile && (
          <button
            type="button"
            onClick={() => setOpenMobile(false)}
            aria-label="Close menu"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="size-5" />
          </button>
        )}
      </SidebarHeader>
      <SidebarContent className="gap-2 px-2 pb-4">
      {/* Quick Filters / Library Group */}
          <WorkspaceSidebarGroup title="Library" menu>
            <WorkspaceSidebarItem
              icon={<BookmarkSimple className="h-3.5 w-3.5" />}
              label="All items"
              isActive={
                selectedFolderId === undefined &&
                !page &&
                filterFavorite === undefined &&
                !filterUnsorted &&
                filterArchived === false &&
                selectedTag === undefined &&
                filterBroken === undefined &&
                filterDuplicates === undefined &&
                filterTrash === undefined
              }
              onClick={() => {
                onSelectFolder(undefined)
                onSelectTag(undefined)
                onSelectFavorite(undefined)
                onSelectArchived(false)
                onSelectBroken(undefined)
                onSelectDuplicates(undefined)
                onSelectTrash?.(undefined)
                onSelectType?.(undefined)
                onSelectContentType?.(undefined)
                onItemSelect?.()
              }}
            />

            <WorkspaceSidebarItem
              icon={<Star className="size-4" />}
              label="Favorites"
              isActive={filterFavorite === true}
              onClick={() => {
                onSelectFolder(undefined)
                onSelectTag(undefined)
                onSelectFavorite(true)
                onSelectArchived(false)
                onSelectBroken(undefined)
                onSelectDuplicates(undefined)
                onSelectTrash?.(undefined)
                onSelectType?.(undefined)
                onSelectContentType?.(undefined)
                onItemSelect?.()
              }}
            />

            {onSelectUnsorted && (
              <WorkspaceSidebarItem
                icon={<Tray className="size-4" />}
                label="Unsorted"
                isActive={!!filterUnsorted}
                onClick={() => {
                  onSelectFolder(undefined)
                  onSelectTag(undefined)
                  onSelectFavorite(undefined)
                  onSelectArchived(false)
                  onSelectBroken(undefined)
                  onSelectDuplicates(undefined)
                  onSelectTrash?.(undefined)
                  onSelectType?.(undefined)
                  onSelectContentType?.(undefined)
                  // After onSelectFolder, which clears Unsorted in the same batch.
                  onSelectUnsorted(true)
                  onItemSelect?.()
                }}
              />
            )}

            {onOpenPage && <WorkspaceSidebarItem
              icon={<FolderSimple className="size-4" />}
              label="Folders"
              isActive={page === "folders"}
              onClick={() => { onOpenPage("folders"); onItemSelect?.() }}
            />}
          </WorkspaceSidebarGroup>

      {/* Folders Group */}
          <WorkspaceSidebarGroup
            title="My folders"
            action={
              <button
                type="button"
                onClick={() => {
                  resetFolderForm()
                  setIsFolderModalOpen(true)
                }}
                className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                title="Create folder"
                aria-label="Create folder"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            }
          >
            <FolderTree
              folders={ownFolders}
              selectedFolderId={selectedFolderId}
              onSelectFolder={selectFolder}
              onEditFolder={onEditFolder}
              onDeleteFolder={onDeleteFolder}
              onCreateSubfolder={onCreateSubfolder}
              onMoveFolder={onMoveFolder}
              savingFolderMove={savingFolderMove}
              onDropBookmarkToFolder={onDropBookmarkToFolder}
            />
          </WorkspaceSidebarGroup>

          {sharedFolders.length > 0 && (
            <WorkspaceSidebarGroup title="Shared with me">
              <FolderTree
                folders={sharedFolders}
                selectedFolderId={selectedFolderId}
                onSelectFolder={selectFolder}
                onEditFolder={onEditFolder}
                onDeleteFolder={onDeleteFolder}
                onDropBookmarkToFolder={onDropBookmarkToFolder}
                onLeaveFolder={onLeaveFolder}
              />
            </WorkspaceSidebarGroup>
          )}


          <SidebarTags
            tags={tags}
            selectedTag={selectedTag}
            onSelectTag={onSelectTag}
            onCreateTag={openTagDialog}
            onDeleteTag={onDeleteTag}
            onItemSelect={onItemSelect}
          />

          <SidebarGroup className="border-t border-sidebar-border pt-3">
            <SidebarGroupContent>
              <SidebarMenu>
            <WorkspaceSidebarItem
              icon={<Archive className="h-3.5 w-3.5" />}
              label="Archive"
              isActive={filterArchived === true}
              onClick={() => {
                onSelectFolder(undefined)
                onSelectTag(undefined)
                onSelectFavorite(undefined)
                onSelectArchived(true)
                onSelectBroken(undefined)
                onSelectDuplicates(undefined)
                onSelectTrash?.(undefined)
                onSelectType?.(undefined)
                onSelectContentType?.(undefined)
                onItemSelect?.()
              }}
            />

            <WorkspaceSidebarItem
              icon={<Trash className="h-3.5 w-3.5" />}
              label="Trash"
              badge={healthSummary?.trash || undefined}
              isActive={filterTrash === true}
              onClick={() => {
                onSelectFolder(undefined)
                onSelectTag(undefined)
                onSelectFavorite(undefined)
                onSelectArchived(undefined)
                onSelectBroken(undefined)
                onSelectDuplicates(undefined)
                onSelectTrash?.(true)
                onSelectType?.(undefined)
                onSelectContentType?.(undefined)
                onItemSelect?.()
              }}
            />
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Settings" className="text-muted-foreground">
                    <Link href="/cabinet/settings" onClick={onItemSelect}><Gear className="size-4" /><span>Settings</span></Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* New tag dialog */}
          <TagDialog
            isOpen={isTagModalOpen}
            onOpenChange={setIsTagModalOpen}
            tagForm={tagForm}
            isCreatingTag={isCreatingTag}
            onClose={() => setIsTagModalOpen(false)}
          />
      </SidebarContent>

      {/* User Account & Settings Footer */}
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu><SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              type="button"
              size="lg"
              className="group/user flex min-h-14 w-full items-center justify-between gap-2.5 rounded-md p-2 text-left transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
              aria-label="User account and settings"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary font-medium text-foreground">
                  {currentUser?.name?.[0]?.toUpperCase() ||
                    currentUser?.email?.[0]?.toUpperCase() ||
                    "U"}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium leading-5 text-foreground">
                    {currentUser?.name || "Cabinet User"}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {currentUser?.email || "Signed in"}
                  </span>
                </div>
              </div>
              <CaretUpDown className="size-3.5 shrink-0 text-brand-muted group-hover/user:text-brand-charcoal" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
            className="w-56 rounded-xl"
          >
            <DropdownMenuGroup>
              <div className="border-b border-border px-3 py-2">
                <p className="truncate text-xs font-semibold text-foreground">
                  {currentUser?.name || "Cabinet User"}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {currentUser?.email}
                </p>
              </div>

              <DropdownMenuItem asChild>
                <Link href="/cabinet/activity" className="flex cursor-pointer items-center gap-2 text-xs"><ClockCounterClockwise className="size-3.5" /><span>Activity</span></Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/cabinet/settings"
                  className="flex cursor-pointer items-center gap-2 text-xs"
                >
                  <Gear className="size-3.5" />
                  <span>Settings</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  href="/cabinet/integrations"
                  className="flex cursor-pointer items-center gap-2 text-xs"
                >
                  <PlugsConnected className="size-3.5" />
                  <span>Integrations &amp; import</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="flex cursor-pointer items-center gap-2 text-xs">
                  {theme === "dark" ? (
                    <Moon className="size-3.5" />
                  ) : theme === "light" ? (
                    <Sun className="size-3.5" />
                  ) : (
                    <Desktop className="size-3.5" />
                  )}
                  <span>Theme</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-36 rounded-xl">
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={setTheme}
                  >
                    <DropdownMenuRadioItem value="light" className="text-xs">
                      <Sun className="mr-2 size-3.5" /> Light
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark" className="text-xs">
                      <Moon className="mr-2 size-3.5" /> Dark
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system" className="text-xs">
                      <Desktop className="mr-2 size-3.5" /> System
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                variant="destructive"
                onSelect={handleLogout}
                className="flex cursor-pointer items-center gap-2 text-xs"
              >
                <SignOut className="size-3.5" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        </SidebarMenuItem></SidebarMenu>
      </SidebarFooter>
    </nav>
  )
}
