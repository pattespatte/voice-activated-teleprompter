import { useEffect } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"
import { confirmChordPro, rejectChordPro } from "./contentSlice"
import { selectStatus } from "../navbar/navbarSlice"
import { hasChordProOrFrontmatter } from "../../lib/markdown-processor"

// Auto-confirm the detection as "Correct" after this delay.
const AUTO_CONFIRM_MS = 6000

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const CrossIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

/**
 * Small confirmation toast shown in the upper corner when rendered content is
 * detected as ChordPro (or YAML frontmatter). Lets the user override a
 * false-positive detection with two radio buttons:
 * [Correct] keeps the markdown/ChordPro pipeline; [Incorrect] re-renders as
 * plain text. [Correct] is the default and is auto-applied after a short delay.
 * Visibility is derived from state.
 */
export const ChordProConfirmBanner = () => {
  const dispatch = useAppDispatch()
  const status = useAppSelector(selectStatus)
  const rawText = useAppSelector(state => state.content.rawText)
  const isMarkdown = useAppSelector(state => state.content.isMarkdown)
  const rejected = useAppSelector(state => state.content.chordProRejected)
  const dismissed = useAppSelector(state => state.content.chordProDismissed)

  const visible =
    status !== "editing"
    && isMarkdown
    && !rejected
    && !dismissed
    && hasChordProOrFrontmatter(rawText)

  // [Correct] is the default — auto-apply it after a short delay.
  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => dispatch(confirmChordPro()), AUTO_CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [visible, dispatch])

  if (!visible) return null

  return (
    <div className="chordpro-confirm-banner" role="status" aria-live="polite">
      <span className="chordpro-confirm-message">ChordPro syntax detected</span>
      <div className="chordpro-confirm-actions" role="radiogroup" aria-label="Is the ChordPro detection correct?">
        <label className="chordpro-confirm-radio">
          <input
            type="radio"
            name="chordpro-confirm"
            value="correct"
            autoFocus
            onChange={() => dispatch(confirmChordPro())}
          />
          <span className="chordpro-confirm-label">Correct</span>
          <CheckIcon />
        </label>
        <label className="chordpro-confirm-radio">
          <input
            type="radio"
            name="chordpro-confirm"
            value="incorrect"
            onChange={() => dispatch(rejectChordPro())}
          />
          <span className="chordpro-confirm-label">Incorrect</span>
          <CrossIcon />
        </label>
      </div>
    </div>
  )
}
