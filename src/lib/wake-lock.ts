// Screen Wake Lock API: keeps the display on while playing, like video apps
// do. Feature-detected — silently no-ops where unsupported (e.g. Firefox
// desktop, older Safari). The browser only grants a lock while the document
// is visible, and auto-releases it when the page is hidden or the screen
// turns off; `onVisibilityChange` re-acquires it when the user returns while
// playback is still wanted.
let sentinel: WakeLockSentinel | null = null
let wanted = false
let listening = false

const onVisibilityChange = (): void => {
  if (wanted && document.visibilityState === "visible") {
    void acquireWakeLock()
  }
}

export const acquireWakeLock = async (): Promise<void> => {
  wanted = true

  if (!listening) {
    listening = true
    document.addEventListener("visibilitychange", onVisibilityChange)
  }

  if (!("wakeLock" in navigator) || sentinel !== null) {
    return
  }

  try {
    sentinel = await navigator.wakeLock.request("screen")
    sentinel.addEventListener("release", () => {
      sentinel = null
    })
  } catch {
    // Rejected when the document is hidden, the battery is critically low,
    // or the browser/OEM declines — playback continues regardless.
    sentinel = null
    if (process.env.NODE_ENV === "development") {
      console.warn("Could not acquire screen wake lock")
    }
  }
}

export const releaseWakeLock = async (): Promise<void> => {
  wanted = false
  if (sentinel === null) {
    return
  }
  const current = sentinel
  sentinel = null
  try {
    await current.release()
  } catch {
    // Already released by the browser — nothing to do.
  }
}
