export function triggerHapticFeedback(duration = 10) {
  if (typeof navigator !== "undefined") navigator.vibrate?.(duration)
}
