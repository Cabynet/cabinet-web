"use client"

import * as React from "react"
import { bookmarkTouchDragActivation } from "@/lib/bookmark-sortable"
import { triggerHapticFeedback } from "@/lib/haptics"

const HOLD_FEEDBACK_DELAY = 600
const MOVEMENT_TOLERANCE = bookmarkTouchDragActivation.tolerance
const ACTION_HOLD_MAX = bookmarkTouchDragActivation.delay - 50

export function useHoldActionGesture({ enabled, onHold }: {
  enabled: boolean
  onHold: () => void
}) {
  const cleanupRef = React.useRef<(() => void) | null>(null)
  const suppressClickRef = React.useRef(false)
  const lastPointerTypeRef = React.useRef<React.PointerEvent["pointerType"]>("mouse")

  React.useEffect(() => () => cleanupRef.current?.(), [])

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    lastPointerTypeRef.current = event.pointerType
    if (!enabled || event.pointerType !== "touch" || event.button !== 0) return

    const target = event.target
    if (target instanceof Element && target.closest(
      "[data-bookmark-actions], input, textarea, select, [contenteditable='true'], [role='checkbox']",
    )) return

    cleanupRef.current?.()
    const pointerId = event.pointerId
    const startX = event.clientX
    const startY = event.clientY
    const startedAt = performance.now()
    let timer: number | null = null
    let holdReady = false
    let cancelled = false

    const cleanup = () => {
      if (timer !== null) window.clearTimeout(timer)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onEnd)
      window.removeEventListener("pointercancel", onEnd)
      if (cleanupRef.current === cleanup) cleanupRef.current = null
    }
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > MOVEMENT_TOLERANCE) {
        cancelled = true
        cleanup()
      }
    }
    const onEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return
      const isRelease = endEvent.type === "pointerup"
      const heldFor = performance.now() - startedAt
      const openActions = isRelease && holdReady && !cancelled && heldFor < ACTION_HOLD_MAX
      cleanup()
      if (!openActions) return

      suppressClickRef.current = true
      onHold()
      window.setTimeout(() => { suppressClickRef.current = false }, 700)
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerup", onEnd)
    window.addEventListener("pointercancel", onEnd)
    timer = window.setTimeout(() => {
      holdReady = true
      triggerHapticFeedback()
    }, HOLD_FEEDBACK_DELAY)
    cleanupRef.current = cleanup
  }

  const onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    if (lastPointerTypeRef.current === "touch") event.preventDefault()
  }

  const consumeSuppressedClick = () => {
    if (!suppressClickRef.current) return false
    suppressClickRef.current = false
    return true
  }

  return { onPointerDown, onContextMenu, lastPointerTypeRef, suppressClickRef, consumeSuppressedClick }
}

export function HoldActionSurface({
  enabled,
  onHold,
  onClick,
  className,
  children,
}: React.PropsWithChildren<{
  enabled: boolean
  onHold: () => void
  onClick: React.MouseEventHandler<HTMLDivElement>
  className?: string
}>) {
  const gesture = useHoldActionGesture({ enabled, onHold })
  return <div
    className={className}
    onPointerDown={gesture.onPointerDown}
    onContextMenu={gesture.onContextMenu}
    onClickCapture={(event) => {
      if (gesture.consumeSuppressedClick()) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
    }}
    onClick={onClick}
  >{children}</div>
}
