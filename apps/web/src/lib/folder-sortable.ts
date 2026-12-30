import { pointerWithin, type CollisionDetection, type KeyboardCoordinateGetter } from "@dnd-kit/core"
import type { CabinetFolder } from "./api-model"

export type FolderDrop = { placement: "root" } | { placement: "before" | "inside" | "after"; folderId: string }

export function planFolderMove(folders: CabinetFolder[], id: string, drop: FolderDrop) {
  const folder = folders.find((entry) => entry.id === id)
  if (!folder?.isOwner) return []

  const target = drop.placement === "root" ? undefined : folders.find((entry) => entry.id === drop.folderId)
  if (drop.placement !== "root" && !target?.isOwner) return []

  if (target?.id === id) return []
  const parentId = drop.placement === "inside" ? drop.folderId : target?.parentId ?? null
  for (let parent = parentId; parent; parent = folders.find((entry) => entry.id === parent)?.parentId ?? null) {
    if (parent === id) return []
  }

  const siblings = folders.filter((entry) => entry.isOwner && entry.parentId === parentId)
  const oldIndex = siblings.findIndex((entry) => entry.id === id)
  if (oldIndex !== -1) siblings.splice(oldIndex, 1)
  const index = drop.placement === "before" || drop.placement === "after"
    ? siblings.findIndex((entry) => entry.id === drop.folderId) + Number(drop.placement === "after")
    : siblings.length
  if (index === oldIndex) return []

  const previous = siblings[index - 1]
  const next = siblings[index]
  const position = previous ? previous.position + 1 : next ? next.position - 1 : 1
  const changes: { id: string; data: { position: number; parentId?: string | null } }[] = []
  // Make room only where needed. Update from the end to keep the other siblings in order.
  let nextPosition = position + 1
  for (const sibling of siblings.slice(index)) {
    if (sibling.position >= nextPosition) break
    changes.push({ id: sibling.id, data: { position: nextPosition++ } })
  }
  return [...changes.reverse(), { id, data: { parentId, position } }]
}

function acceptsFolder(source: string, data: { type?: string; blockedIds?: string[] } | undefined) {
  return data?.type === "folder-position" && !data.blockedIds?.includes(source)
}

export const folderCollisionDetection: CollisionDetection = (args) => {
  const rect = args.collisionRect
  return pointerWithin({
    ...args,
    pointerCoordinates: args.pointerCoordinates ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    droppableContainers: args.droppableContainers.filter(({ data }) => acceptsFolder(String(args.active.id), data.current)),
  })
}

export const folderKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, collisionRect, droppableContainers, droppableRects } = context
  const direction = event.code === "ArrowDown" ? 1 : event.code === "ArrowUp" ? -1 : 0
  if (!active || !collisionRect || !direction) return
  event.preventDefault()

  const center = collisionRect.top + collisionRect.height / 2
  let closest = Infinity
  let coordinates
  for (const { id, data } of droppableContainers.getEnabled()) {
    if (!acceptsFolder(String(active.id), data.current)) continue
    const rect = droppableRects.get(id)
    if (!rect?.height) continue
    const distance = direction * (rect.top + rect.height / 2 - center)
    if (distance < 1 || distance >= closest) continue
    closest = distance
    coordinates = {
      x: rect.left + (rect.width - collisionRect.width) / 2,
      y: rect.top + (rect.height - collisionRect.height) / 2,
    }
  }
  return coordinates
}
