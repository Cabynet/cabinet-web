"use client"

import * as React from "react"
import { bookmarkTouchDragActivation } from "@/lib/bookmark-sortable"
import { prepareIOSHapticTrigger, triggerHapticFeedback } from "@/lib/haptics"
import { cn } from "@/lib/utils"

const HOLD_FEEDBACK_DELAY = 600
const MOVEMENT_TOLERANCE = bookmarkTouchDragActivation.tolerance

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
    feedbackTarget.setAttribute("data-hold-pressing", "")
    feedbackTarget.removeAttribute("data-hold-ready")
    hapticCleanupRef.current?.()
    hapticCleanupRef.current = prepareIOSHapticTrigger(feedbackTarget)
    const startX = event.clientX
    const startY = event.clientY
    let timer: number | null = null
    let holdReady = false

    const cleanup = (preserveTrustedClick = false) => {
      if (timer !== null) window.clearTimeout(timer)
      feedbackTarget.removeAttribute("data-hold-pressing")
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
      if (!holdReady && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > MOVEMENT_TOLERANCE) {
        cleanup()
      }
    }
    const onEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return
      cleanup(endEvent.type === "pointerup" && holdReady)
      if (holdReady) window.setTimeout(() => { suppressClickRef.current = false }, 0)
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerup", onEnd)
    window.addEventListener("pointercancel", onEnd)
    timer = window.setTimeout(() => {
      holdReady = true
      feedbackTarget.removeAttribute("data-hold-pressing")
      suppressClickRef.current = true
      triggerHoldFeedback()
      onHold(feedbackTarget, startX, startY)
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
    className={cn("max-md:select-none max-md:[-webkit-touch-callout:none] transition-[scale,box-shadow] duration-150 motion-safe:data-[hold-pressing]:scale-[0.96] motion-reduce:transition-none data-[state=open]:ring-2 data-[state=open]:ring-primary/40", className)}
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
  >{children}</div>
}
