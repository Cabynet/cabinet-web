import { closestCenter, pointerWithin, type CollisionDetection, type Modifiers } from "@dnd-kit/core"
import { arrayMove, type SortingStrategy } from "@dnd-kit/sortable"
import { getEventCoordinates } from "@dnd-kit/utilities"

export const bookmarkTouchDragActivation = { delay: 1000, tolerance: 5 }

export const bookmarkOverlayModifiers: Modifiers = [
  ({ over, activatorEvent, activeNodeRect, transform }) => {
    if (over?.data.current?.type !== "folder" || !activatorEvent || !activeNodeRect) return transform
    const pickup = getEventCoordinates(activatorEvent)
    if (!pickup) return transform

    // The compact preview follows the pointer instead of the original card's top-left corner.
    return {
      ...transform,
      x: transform.x + pickup.x - activeNodeRect.left + 12,
      y: transform.y + pickup.y - activeNodeRect.top + 12,
    }
  },
]

// Masonry owns variable-height positioning; grid slot transforms would overlap cards.
export const masonrySortingStrategy: SortingStrategy = () => null

/**
 * Cards stay draggable under every sort so they can reach the sidebar folders;
 * a drop on another card only reorders when `onReorder` is given and the dragged card isn't pinned.
 */
export function reorderOnMove<T extends { isPinned?: boolean }>(items: T[], onReorder: ((items: T[]) => void) | undefined) {
  return ({ activeIndex, overIndex }: { activeIndex: number; overIndex: number }) => {
    if (!onReorder || items[activeIndex]?.isPinned) return
    onReorder(arrayMove(items, activeIndex, overIndex))
  }
}

export const bookmarkCollisionDetection: CollisionDetection = (context) => {
  const args = { ...context, droppableContainers: context.droppableContainers.filter(({ data }) => data.current?.type !== "folder-position") }
  if (!args.pointerCoordinates) return closestCenter(args)
  const hits = pointerWithin(args)
  if (hits.length) return hits

  const cards = args.droppableContainers.filter((item) => item.data.current?.type !== "folder")
  const rects = cards.flatMap((item) => {
    const rect = args.droppableRects.get(item.id)
    return rect ? [rect] : []
  })
  const { x, y } = args.pointerCoordinates
  if (!rects.length || x < Math.min(...rects.map((r) => r.left)) ||
    x > Math.max(...rects.map((r) => r.right)) ||
    y < Math.min(...rects.map((r) => r.top)) || y > Math.max(...rects.map((r) => r.bottom))) return []
  return closestCenter({ ...args, droppableContainers: cards })
}
