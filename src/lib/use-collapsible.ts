import { useEffect, useRef } from "react"

const DURATION_MS = 250

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Animates an element's height between collapsed (display:none) and expanded
 * (height:auto) states. Returns a ref to attach to the collapsible element.
 *
 * Why JS-driven instead of pure CSS: a CSS max-height animation can't fully
 * hide flex content — the children keep rendering at their min-content size and
 * read as "visible" to Playwright's isVisible() and to assistive tech. By
 * animating real height and landing on display:none when closed, the collapsed
 * state is genuinely hidden.
 *
 * The element must start with a CSS rule that hides it when closed (e.g.
 * `display: none` without an `.is-active` class); this hook only runs the
 * transition between the two states. The animation uses the Web Animations
 * API rather than a CSS transition + `transitionend`: React commits the class
 * change before this effect runs (on close the element is already display:none,
 * so a transition would never fire), and a `transitionend` listener that never
 * fires would linger and close the menu again on the next open.
 */
export const useCollapsible = (isOpen: boolean) => {
  const ref = useRef<HTMLElement | null>(null)
  // Skip the animation on the initial render so a menu that starts open
  // doesn't play an expand animation on first paint.
  const isFirstRender = useRef(true)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (isFirstRender.current) {
      isFirstRender.current = false
      if (isOpen) return
    }

    // Inline display keeps the element rendered while it animates; cleared at
    // the end so the CSS class (is-active) decides the resting state.
    const settle = () => {
      el.style.display = ""
      el.style.height = ""
      el.style.overflow = ""
    }

    if (prefersReducedMotion() || typeof el.animate !== "function") {
      settle()
      return
    }

    // Expanding: measure at height:auto, then animate 0 → resting height.
    // Collapsing: fix the current height, then animate → 0 before hiding.
    el.style.display = "flex"
    el.style.height = "auto"
    // The resting height honors any CSS max-height on the element, unlike
    // scrollHeight (a menu taller than its max-height must not animate past it).
    const targetHeight = el.getBoundingClientRect().height
    el.style.overflow = "hidden"
    const animation = el.animate(
      isOpen
        ? [{ height: "0px" }, { height: `${targetHeight}px` }]
        : [{ height: `${targetHeight}px` }, { height: "0px" }],
      { duration: DURATION_MS, easing: "ease" },
    )
    animation.finished.then(settle, () => {})

    // Cancel any in-flight animation so rapid toggles don't fight each other.
    return () => {
      animation.cancel()
    }
  }, [isOpen])

  return ref
}
