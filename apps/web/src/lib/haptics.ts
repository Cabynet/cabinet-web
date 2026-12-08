import { hapticTrigger } from "ios-haptics"

function isAppleTouchBrowser() {
  if (typeof navigator === "undefined") return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

export function triggerHapticFeedback(duration = 10) {
  if (typeof navigator === "undefined" || isAppleTouchBrowser() || typeof navigator.vibrate !== "function") return false
  return navigator.vibrate(duration)
}

export function prepareIOSHapticTrigger(element: HTMLElement) {
  if (!isAppleTouchBrowser()) return () => {}
  const originalPosition = element.style.position
  hapticTrigger(element)

  return () => {
    element.querySelector(":scope > [data-haptic-trigger]")?.remove()
    if (!originalPosition && element.style.position === "relative") element.style.removeProperty("position")
    else if (originalPosition) element.style.position = originalPosition
  }
}
