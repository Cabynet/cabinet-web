import type { CabinetFolder } from "@/lib/api-model"

import React from "react"
import { createPortal } from "react-dom"
import { DragOverlay, useDndContext, useDndMonitor, useDraggable, useDroppable } from "@dnd-kit/core"
import { FolderSimple, PencilSimple, Trash, Plus, SignOut } from "@phosphor-icons/react"
import { SidebarItemActionsButton } from "./sidebar-item-actions"
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useComposedRefs } from "@/lib/compose-refs"
import { useSidebar } from "@/components/ui/sidebar"
import { canAddToFolder } from "@/lib/folder-roles"
import type { FolderDrop } from "@/lib/folder-sortable"

function FolderPosition({ drop, label, blockedIds, className, indicator }: {
  drop: FolderDrop
  label: string
  blockedIds?: string[]
  className: string
  indicator: string
}) {
  const id = React.useId()
  const { active } = useDndContext()
  const { setNodeRef, isOver } = useDroppable({
    id,
    disabled: !!active && active.data.current?.type !== "move-folder",
    data: { type: "folder-position", drop, label, blockedIds },
  })
  return <span ref={setNodeRef} aria-hidden="true" data-folder-position={drop.placement}
    className={cn("pointer-events-none absolute", className, isOver && indicator)} />
}

function FolderRowButton({ folder, ancestors, selected, onSelect, dragInstructionsId, saving }: {
  folder: CabinetFolder
  ancestors: string[]
  selected: boolean
  onSelect: (id: string) => void
  dragInstructionsId?: string
  saving?: boolean
}) {
  const canDrag = !!dragInstructionsId && !saving
  const { setNodeRef, setActivatorNodeRef, listeners, isDragging } = useDraggable({
    id: `move-folder:${folder.id}`,
    disabled: !canDrag,
    data: { type: "move-folder", folder, label: folder.name },
  })
  const dragRef = useComposedRefs<HTMLButtonElement>(setNodeRef, setActivatorNodeRef)
  const blockedIds = [...ancestors, folder.id].map((id) => `move-folder:${id}`)
  return (
    <>
      <button
        {...listeners}
        ref={dragInstructionsId ? dragRef : undefined}
        type="button"
        aria-current={selected ? "page" : undefined}
        aria-describedby={canDrag ? dragInstructionsId : undefined}
        aria-keyshortcuts={canDrag ? "Shift+Space" : undefined}
        data-dragging={isDragging ? "" : undefined}
        title={folder.name}
        onClick={() => onSelect(folder.id)}
        onKeyDown={(event) => {
          if (event.code === "Space" && event.shiftKey && !event.repeat) listeners?.onKeyDown?.(event)
        }}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring md:min-h-8",
          canDrag && "cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]",
          isDragging && "cursor-grabbing opacity-40",
        )}
      >
        <FolderSimple className="size-3.5 shrink-0" style={folder.color ? { color: folder.color } : undefined} />
        <span className="truncate">{folder.name}</span>
        {(folder.pendingRequests ?? 0) > 0 && (
          <span
            title={`${folder.pendingRequests} access ${folder.pendingRequests === 1 ? "request" : "requests"}`}
            className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-xs leading-4 font-semibold text-primary-foreground tabular-nums"
          >
            {folder.pendingRequests}
            <span className="sr-only"> access requests</span>
          </span>
        )}
      </button>
      {dragInstructionsId && (
        <>
          <FolderPosition drop={{ placement: "before", folderId: folder.id }} blockedIds={blockedIds}
            label={`Before ${folder.name}`} className="inset-x-0 top-0 h-1/4"
            indicator="before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:rounded-full before:bg-primary" />
          <FolderPosition drop={{ placement: "inside", folderId: folder.id }} blockedIds={blockedIds}
            label={`Inside ${folder.name}`} className="inset-x-0 inset-y-1/4"
            indicator="before:absolute before:inset-x-0 before:-inset-y-1/2 before:rounded-md before:ring-2 before:ring-inset before:ring-primary before:bg-primary/10" />
          <FolderPosition drop={{ placement: "after", folderId: folder.id }} blockedIds={blockedIds}
            label={`After ${folder.name}`} className="inset-x-0 bottom-0 h-1/4"
            indicator="after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" />
        </>
      )}
    </>
  )
}

function FolderDropTarget({ folderId, disabled, className, ...props }: React.ComponentProps<"div"> & {
  folderId: string
  disabled: boolean
}) {
  const instanceId = React.useId()
  const { setNodeRef, isOver } = useDroppable({
    id: `folder:${folderId}:${instanceId}`,
    data: { type: "folder", folderId },
    disabled,
  })
  return <div {...props} ref={setNodeRef} data-folder-drop={folderId} className={cn(
    className,
    isOver && "bg-primary text-primary-foreground ring-2 ring-primary/40",
  )} />
}

interface FolderTreeProps {
  folders: CabinetFolder[]
  selectedFolderId?: string
  onSelectFolder: (id: string) => void
  onEditFolder: (folder: CabinetFolder) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder?: (parentId: string) => void
  onDropBookmarkToFolder?: (folderId: string, bookmarkIds: string[]) => void
  /** Leave a folder someone else shared with you. */
  onLeaveFolder?: (folder: CabinetFolder) => void
  onMoveFolder?: (id: string, drop: FolderDrop) => void
  savingFolderMove?: boolean
}

function FolderActions({ folder, onEditFolder, onDeleteFolder, onCreateSubfolder, onLeaveFolder }: {
  folder: CabinetFolder
  onEditFolder: (folder: CabinetFolder) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder?: (parentId: string) => void
  onLeaveFolder?: (folder: CabinetFolder) => void
}) {
  const { isMobile } = useSidebar()
  if (folder.isOwner === false) {
    if (!onLeaveFolder) return null
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarItemActionsButton
            label={`Actions for ${folder.name}`}
            className="md:group-hover/folder:opacity-100 md:group-focus-within/folder:opacity-100"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side={isMobile ? "bottom" : "right"} className="w-44">
          <DropdownMenuItem variant="destructive" onSelect={() => onLeaveFolder(folder)}>
            <SignOut />Leave folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarItemActionsButton
          label={`Actions for ${folder.name}`}
          className="md:group-hover/folder:opacity-100 md:group-focus-within/folder:opacity-100"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={isMobile ? "bottom" : "right"} className="w-44">
        <DropdownMenuGroup>
          {onCreateSubfolder && (
            <DropdownMenuItem onSelect={() => onCreateSubfolder(folder.id)}>
              <Plus />New subfolder
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => onEditFolder(folder)}>
            <PencilSimple />Rename or edit
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDeleteFolder(folder.id)}>
          <Trash />Delete folder
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function FolderTree(props: FolderTreeProps) {
  const [expanded, setExpanded] = React.useState<string[]>([])
  const dragInstructionsId = React.useId()
  const { active } = useDndContext()
  const moving = props.onMoveFolder && active?.data.current?.type === "move-folder"
    ? active.data.current.folder as CabinetFolder : null
  useDndMonitor({
    onDragEnd({ active, over }) {
      if (!props.onMoveFolder || active.data.current?.type !== "move-folder" || over?.data.current?.type !== "folder-position") return
      const drop: FolderDrop = over.data.current.drop
      props.onMoveFolder(active.data.current.folder.id, drop)
      if (drop.placement === "inside") {
        setExpanded((current) => current.includes(drop.folderId) ? current : [...current, drop.folderId])
      }
    },
  })
  return (
    <>
      {props.onMoveFolder && (
        <>
          <span id={dragInstructionsId} className="sr-only">
            Press Shift and Space to pick up the folder. Use the up and down arrow keys to choose where it goes, Space to drop, or Escape to cancel.
          </span>
          <FolderPosition drop={{ placement: "root" }} label="At the top level of My folders"
            blockedIds={props.folders.filter((folder) => !folder.parentId).map((folder) => `move-folder:${folder.id}`)}
            className="top-2 left-2 right-10 h-8 rounded-md"
            indicator="bg-primary/10 ring-2 ring-inset ring-primary" />
        </>
      )}
      <FolderBranch {...props} ancestors={[]} expanded={expanded} setExpanded={setExpanded}
        dragInstructionsId={props.onMoveFolder ? dragInstructionsId : undefined} />
      {props.onMoveFolder && moving && createPortal(
        <DragOverlay dropAnimation={null}>
          <div className="pointer-events-none flex h-full items-center gap-2 rounded-md border bg-popover px-2 text-sm text-popover-foreground shadow-sm">
            <FolderSimple className="size-3.5 shrink-0" style={moving.color ? { color: moving.color } : undefined} />
            <span className="truncate">{moving.name}</span>
          </div>
        </DragOverlay>, document.body,
      )}
    </>
  )
}

function FolderBranch({
  folders,
  selectedFolderId,
  onSelectFolder,
  onEditFolder,
  onDeleteFolder,
  onCreateSubfolder,
  onDropBookmarkToFolder,
  onLeaveFolder,
  savingFolderMove,
  dragInstructionsId,
  ancestors,
  expanded,
  setExpanded,
}: FolderTreeProps & {
  ancestors: string[]
  dragInstructionsId?: string
  expanded: string[]
  setExpanded: React.Dispatch<React.SetStateAction<string[]>>
}) {
  const [dragOverFolderId, setDragOverFolderId] = React.useState<string | null>(null)
  const parentId = ancestors.at(-1) ?? null
  const list = folders.filter((f: CabinetFolder) => f.parentId === parentId)
  if (list.length === 0) return null

  const handleDragOver = (e: React.DragEvent, folderId: string) => {
    if (!canAddToFolder(folders.find((f: CabinetFolder) => f.id === folderId))) return
    if (e.dataTransfer.types.includes("application/json") || e.dataTransfer.types.includes("text/plain")) {
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = "move"
      setDragOverFolderId(folderId)
    }
  }

  const handleDragLeave = (e: React.DragEvent, folderId: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (dragOverFolderId === folderId) setDragOverFolderId(null)
  }

  const handleDrop = (e: React.DragEvent, folderId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverFolderId(null)
    try {
      const rawData = e.dataTransfer.getData("application/json") || e.dataTransfer.getData("text/plain")
      if (rawData) {
        const parsed = JSON.parse(rawData)
        const ids = Array.isArray(parsed) ? parsed : parsed.bookmarkIds || [parsed.id]
        if (ids && ids.length > 0) onDropBookmarkToFolder?.(folderId, ids)
      }
    } catch (err) {
      console.error("Drop failed parsing data:", err)
    }
  }

  const renderRow = (folder: CabinetFolder, toggle?: React.ReactNode) => {
    const isSelected = selectedFolderId === folder.id
    return (
      <FolderDropTarget
        folderId={folder.id}
        disabled={!onDropBookmarkToFolder || !canAddToFolder(folder)}
        onDragOver={(e) => handleDragOver(e, folder.id)}
        onDragLeave={(e) => handleDragLeave(e, folder.id)}
        onDrop={(e) => handleDrop(e, folder.id)}
        style={{ paddingLeft: `${ancestors.length * 12 + 8}px` }}
        className={cn(
          "group/folder relative flex w-full items-center justify-between gap-1 rounded-md pr-1 text-left text-sm transition-colors",
          dragOverFolderId === folder.id
            ? "bg-primary pl-3 font-semibold text-primary-foreground ring-2 ring-primary/40"
            : isSelected
              ? "bg-foreground/10 font-semibold text-foreground"
              : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
        )}
      >
        <FolderRowButton folder={folder} ancestors={ancestors} selected={isSelected} onSelect={onSelectFolder}
          dragInstructionsId={dragInstructionsId} saving={savingFolderMove} />
        <FolderActions
          folder={folder}
          onEditFolder={onEditFolder}
          onDeleteFolder={onDeleteFolder}
          onCreateSubfolder={onCreateSubfolder}
          onLeaveFolder={onLeaveFolder}
        />
        {toggle}
      </FolderDropTarget>
    )
  }

  return (
    <Accordion type="multiple" className="flex flex-col gap-0.5" value={expanded}
      onValueChange={(next) => setExpanded((current) => [...current.filter((id) => !list.some((folder) => folder.id === id)), ...next.filter((id) => list.some((folder) => folder.id === id))])}>
      {list.map((folder: CabinetFolder) => {
        const hasChildren = folders.some((f: CabinetFolder) => f.parentId === folder.id)
        if (!hasChildren) return <div key={folder.id}>{renderRow(folder)}</div>

        return (
          <AccordionItem key={folder.id} value={folder.id} className="border-none">
            {renderRow(
              folder,
              <AccordionTrigger
                aria-label={`Show subfolders of ${folder.name}`}
                className="flex size-9 shrink-0 items-center justify-center p-0 after:hidden hover:bg-foreground/5 hover:no-underline md:size-6"
                onClick={(e) => e.stopPropagation()}
              />
            )}
            <AccordionContent className="pt-0.5 pb-0">
              <FolderBranch
                folders={folders}
                selectedFolderId={selectedFolderId}
                onSelectFolder={onSelectFolder}
                onEditFolder={onEditFolder}
                onDeleteFolder={onDeleteFolder}
                onCreateSubfolder={onCreateSubfolder}
                onDropBookmarkToFolder={onDropBookmarkToFolder}
                onLeaveFolder={onLeaveFolder}
                dragInstructionsId={dragInstructionsId}
                savingFolderMove={savingFolderMove}
                ancestors={[...ancestors, folder.id]}
                expanded={expanded}
                setExpanded={setExpanded}
              />
            </AccordionContent>
          </AccordionItem>
        )
      })}
    </Accordion>
  )
}
