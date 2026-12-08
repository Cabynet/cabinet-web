"use client"

import * as React from "react"
import { bookmarkTouchDragActivation } from "@/lib/bookmark-sortable"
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

  React.useEffect(() => () => {
    cleanupRef.current?.()
  }, [])

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    lastPointerTypeRef.current = event.pointerType
    if (!enabled || event.pointerType !== "touch" || event.button !== 0) return

    const target = event.target
    if (target instanceof Element && target.closest(
      "[data-bookmark-actions], input, textarea, select, [contenteditable='true'], [role='checkbox']",
    )) return

    cleanupRef.current?.()
    const pointerId = event.pointerId
    const feedbackTarget = event.currentTarget
    feedbackTarget.setAttribute("data-hold-pressing", "")
    const startX = event.clientX
    const startY = event.clientY
    let timer: number | null = null
    let holdReady = false

    const cleanup = () => {
      if (timer !== null) window.clearTimeout(timer)
      feedbackTarget.removeAttribute("data-hold-pressing")
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onEnd)
      window.removeEventListener("pointercancel", onEnd)
      if (cleanupRef.current === cleanup) cleanupRef.current = null
    }
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (!holdReady && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > MOVEMENT_TOLERANCE) {
        cleanup()
      }
    }
    const onEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return
      cleanup()
      if (holdReady) window.setTimeout(() => { suppressClickRef.current = false }, 0)
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerup", onEnd)
    window.addEventListener("pointercancel", onEnd)
    timer = window.setTimeout(() => {
      holdReady = true
      feedbackTarget.removeAttribute("data-hold-pressing")
      suppressClickRef.current = true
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
      if (gesture.consumeSuppressedClick()) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
    }}
    onClick={(event) => {
      onClick(event)
    }}
  >{children}</div>
}
