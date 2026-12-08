"use client"

import * as React from "react"
import { bookmarkTouchDragActivation } from "@/lib/bookmark-sortable"
import { prepareIOSHapticTrigger, triggerHapticFeedback } from "@/lib/haptics"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { cn } from "@/lib/utils"

const HOLD_FEEDBACK_DELAY = 600
const MOVEMENT_TOLERANCE = bookmarkTouchDragActivation.tolerance
const ACTION_HOLD_MAX = bookmarkTouchDragActivation.delay - 50

export function useHoldActionGesture({ enabled, onHold }: {
  enabled: boolean
  onHold: (target: HTMLElement, x: number, y: number) => void
}) {
  const cleanupRef = React.useRef<(() => void) | null>(null)
  const suppressClickRef = React.useRef(false)
  const lastPointerTypeRef = React.useRef<React.PointerEvent["pointerType"]>("mouse")
  const holdFeedbackTriggeredRef = React.useRef(false)
  const feedbackTargetRef = React.useRef<HTMLElement | null>(null)
  const hapticCleanupRef = React.useRef<(() => void) | null>(null)

  const triggerHoldFeedback = () => {
    if (holdFeedbackTriggeredRef.current) return
    holdFeedbackTriggeredRef.current = true
    if (!triggerHapticFeedback()) feedbackTargetRef.current?.setAttribute("data-hold-ready", "")
  }

  React.useEffect(() => () => {
    cleanupRef.current?.()
    hapticCleanupRef.current?.()
  }, [])

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    lastPointerTypeRef.current = event.pointerType
    if (!enabled || event.pointerType !== "touch" || event.button !== 0) return
    holdFeedbackTriggeredRef.current = false

    const target = event.target
    if (target instanceof Element && target.closest(
      "[data-bookmark-actions], input, textarea, select, [contenteditable='true'], [role='checkbox']",
    )) return

    cleanupRef.current?.()
    const pointerId = event.pointerId
    const feedbackTarget = event.currentTarget
    feedbackTargetRef.current = feedbackTarget
    feedbackTarget.removeAttribute("data-hold-ready")
    hapticCleanupRef.current?.()
    hapticCleanupRef.current = prepareIOSHapticTrigger(feedbackTarget)
    const startX = event.clientX
    const startY = event.clientY
    const startedAt = performance.now()
    let timer: number | null = null
    let holdReady = false
    let cancelled = false

    const cleanup = (preserveTrustedClick = false) => {
      if (timer !== null) window.clearTimeout(timer)
      feedbackTarget.removeAttribute("data-hold-ready")
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onEnd)
      window.removeEventListener("pointercancel", onEnd)
      if (cleanupRef.current === cleanup) cleanupRef.current = null
      if (feedbackTargetRef.current === feedbackTarget) feedbackTargetRef.current = null
      const removeHapticTrigger = hapticCleanupRef.current
      hapticCleanupRef.current = null
      if (preserveTrustedClick) window.setTimeout(() => removeHapticTrigger?.(), 0)
      else removeHapticTrigger?.()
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
      const openActions = isRelease && holdReady && !cancelled && !suppressClickRef.current && heldFor < ACTION_HOLD_MAX
      cleanup(openActions)
      if (!openActions) return

      suppressClickRef.current = true
      window.setTimeout(() => onHold(feedbackTarget, startX, startY), 0)
      window.setTimeout(() => { suppressClickRef.current = false }, 700)
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerup", onEnd)
    window.addEventListener("pointercancel", onEnd)
    timer = window.setTimeout(() => {
      holdReady = true
      triggerHoldFeedback()
    }, HOLD_FEEDBACK_DELAY)
    cleanupRef.current = cleanup
  }

  const onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    if (!event.isTrusted) lastPointerTypeRef.current = "mouse"
    else if (lastPointerTypeRef.current === "touch") event.preventDefault()
  }

  const consumeSuppressedClick = () => {
    if (!suppressClickRef.current) return false
    suppressClickRef.current = false
    return true
  }

  return { onPointerDown, onContextMenu, lastPointerTypeRef, suppressClickRef, consumeSuppressedClick }
}

export function openHoldContextMenu(target: HTMLElement, x: number, y: number) {
  target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }))
}

export function HoldActionSurface({
  enabled,
  menu,
  onClick,
  className,
  children,
}: React.PropsWithChildren<{
  enabled: boolean
  menu: React.ReactNode
  onClick: React.MouseEventHandler<HTMLDivElement>
  className?: string
}>) {
  const gesture = useHoldActionGesture({ enabled, onHold: openHoldContextMenu })
  const [open, setOpen] = React.useState(false)
  return <ContextMenu modal={false} open={open} onOpenChange={(nextOpen) => {
    if (!nextOpen || gesture.lastPointerTypeRef.current !== "touch") setOpen(nextOpen)
  }}>
    <ContextMenuTrigger asChild disabled={!enabled}><div
    className={cn("transition-[transform,box-shadow] duration-150 data-[hold-ready]:scale-[0.99] data-[hold-ready]:ring-2 data-[hold-ready]:ring-primary/40", className)}
    onPointerDown={gesture.onPointerDown}
    onContextMenu={gesture.onContextMenu}
    onClickCapture={(event) => {
      if (event.target instanceof Element && event.target.closest("[data-haptic-trigger]")) return
      if (gesture.consumeSuppressedClick()) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
    }}
    onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("[data-haptic-trigger]")) return
      onClick(event)
    }}
  >{children}</div></ContextMenuTrigger>
    {menu}
  </ContextMenu>
}
