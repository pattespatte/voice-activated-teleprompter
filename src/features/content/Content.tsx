import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import type { TextElement } from "../../lib/word-tokenizer"
import { useAppDispatch, useAppSelector } from "../../app/hooks"
import { setContent, setFinalTranscriptIndex, setInterimTranscriptIndex } from "./contentSlice"
import { parseAllMetadata } from "../../lib/markdown-processor"

import {
	  selectStatus,
	  selectFontSize,
	  selectMargin,
	  selectOpacity,
	  selectShowChords,
	} from "../navbar/navbarSlice"

import {
  selectRawText,
  selectTextElements,
  selectFinalTranscriptIndex,
  selectInterimTranscriptIndex,
  selectIsMarkdown,
  selectProcessedHtml,
  selectResetCount,
} from "./contentSlice"

import { startTeleprompter, stopTeleprompter } from "../../app/thunks"

// Plain-text word spacing: tokens get side margins so words read apart,
// quotes tuck in beside their word, everything else sits flush.
const spanMargin = (textElement: TextElement): string => {
  if (textElement.value.includes("\n")) return "0"
  if (textElement.type === "TOKEN") return "0 .25rem"
  if (textElement.value === ' "') return "0 -.25rem 0 .25rem"
  if (textElement.value === '" ') return "0 .25rem 0 -.25rem"
  return "0"
}

// Highlight state of one plain-text word: everything before the current (or
// last detected) word is final, the current word is interim-highlighted.
// Both states are applied imperatively by the highlight effect below — like
// the markdown spans, plain-text spans carry data-word-index and React never
// re-renders them on transcript index updates.
interface WordSpanProps {
  textElement: TextElement
  onWordClick: (index: number) => void
}

const WordSpan = memo(function WordSpan({
  textElement,
  onWordClick,
}: WordSpanProps) {
  return (
    <span
      data-word-index={textElement.index}
      onClick={() => onWordClick(textElement.index)}
      className="has-text-fg"
      style={{
        display: textElement.value.includes('\n') ? "inline" : "inline-block",
        margin: spanMargin(textElement),
        cursor: 'pointer',
        // Newlines inside delimiter tokens render as line breaks. The value
        // is rendered as a text child (React escapes it), so no per-span
        // innerHTML parsing or manual escaping is needed.
        whiteSpace: "pre-line",
      }}
    >
      {textElement.value}
    </span>
  )
})

interface PlainTextWordsProps {
  textElements: TextElement[]
  onWordClick: (index: number) => void
}

// Memoized on the token list: re-renders only when the content itself changes,
// never on transcript index updates.
const PlainTextWords = memo(function PlainTextWords({
  textElements,
  onWordClick,
}: PlainTextWordsProps) {
  return (
    <>
      {textElements.map(textElement => (
        <WordSpan
          key={textElement.index}
          textElement={textElement}
          onWordClick={onWordClick}
        />
      ))}
    </>
  )
})

// The reading line sits this many px below the container top. The former
// "Line position" slider was removed, so the offset is fixed at its default.
const READING_LINE_OFFSET_PX = 100

export const Content = () => {
  const dispatch = useAppDispatch()

  const status = useAppSelector(selectStatus)
  const fontSize = useAppSelector(selectFontSize)
  const margin = useAppSelector(selectMargin)
  const opacity = useAppSelector(selectOpacity)
  const showChords = useAppSelector(selectShowChords)
  const rawText = useAppSelector(selectRawText)
  const textElements = useAppSelector(selectTextElements)
  const finalTranscriptIndex = useAppSelector(selectFinalTranscriptIndex)
  const interimTranscriptIndex = useAppSelector(selectInterimTranscriptIndex)
  const isMarkdown = useAppSelector(selectIsMarkdown)
  const processedHtml = useAppSelector(selectProcessedHtml)
  const resetCount = useAppSelector(selectResetCount)

  // Stable click handler for WordSpan: keeps memoized spans from re-rendering.
  const handleWordClick = useCallback(
    (wordIndex: number) => {
      dispatch(setFinalTranscriptIndex(wordIndex - 1))
      dispatch(setInterimTranscriptIndex(wordIndex - 1))
    },
    [dispatch],
  )

  // Latest transcript indices for the keyboard handler below, which would
  // otherwise re-bind its window listener on every speech result.
  const indicesRef = useRef({ final: finalTranscriptIndex, interim: interimTranscriptIndex })
  indicesRef.current = { final: finalTranscriptIndex, interim: interimTranscriptIndex }

  // Slider values are passed as CSS custom properties (consumed by the
  // .content rule in index.scss). Inline font-size/padding would override
  // every responsive rule in the stylesheet; custom properties keep the
  // sliders authoritative while letting CSS stay in charge of layout.
  const style = {
    '--content-font-size': `${fontSize}px`,
    '--content-margin': `${margin}px`,
    lineHeight: '1.3',
  } as CSSProperties

  const containerRef = useRef<null | HTMLDivElement>(null)
  const bottomSpacerRef = useRef<null | HTMLDivElement>(null)
  
  // Track the highest index we've scrolled to to ensure unidirectional scrolling
  const maxScrollIndexRef = useRef<number>(-1)

  // Store the last scroll position to ensure we never scroll backward
  const lastScrollPositionRef = useRef<number>(0);

  // Target scroll position for smooth interpolation
  const targetScrollRef = useRef<number>(0);
  const animatingRef = useRef<boolean>(false);

  // rAF id of the in-flight lerp frame, so a restart can cancel it
  const scrollRafRef = useRef<number>(0);

  // prefers-reduced-motion: skip the lerp and jump straight to the target.
  // MediaQueryList.matches is live, so an OS-level change applies on the next
  // scroll update.
  const reducedMotionQueryRef = useRef<MediaQueryList>(
    window.matchMedia("(prefers-reduced-motion: reduce)")
  );

  // Track previous transcript index to detect click jumps (backward navigation)
  const prevTranscriptIndexRef = useRef<number>(-1);

  // Highest index highlighted so far — enables additive-only markdown highlighting
  const maxEverHighlightedRef = useRef<number>(-1);
  const prevFinalIndexRef = useRef<number>(-1);
	  const prevInterimIndexRef = useRef<number>(-1);

	  // Smooth scroll animation using lerp
  const animateScroll = () => {
    if (!containerRef.current) {
      animatingRef.current = false;
      return;
    }
    const current = containerRef.current.scrollTop;
    const target = targetScrollRef.current;
    const diff = target - current;

    // Close enough — snap to target
    if (Math.abs(diff) < 1) {
      containerRef.current.scrollTop = target;
      animatingRef.current = false;
      return;
    }

    // Lerp: move 20% of remaining distance per frame
    containerRef.current.scrollTop = current + diff * 0.2;
    scrollRafRef.current = requestAnimationFrame(animateScroll);
  };

  // A transcription reset (Restart button, freshly loaded content, ChordPro
  // rejection) must also clear the DOM-side state the store cannot see:
  // the unidirectional-scroll refs and the lerp animation would otherwise pin
  // the view at the old position, and highlight classes on rendered markdown
  // spans would survive the reset (React never rewrites unchanged
  // dangerouslySetInnerHTML). Declared before the scroll effect below so both
  // run in that order on the same commit.
  useEffect(() => {
    maxScrollIndexRef.current = -1
    lastScrollPositionRef.current = 0
    targetScrollRef.current = 0
    animatingRef.current = false
    if (scrollRafRef.current) {
      cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = 0
    }
    prevTranscriptIndexRef.current = -1
    maxEverHighlightedRef.current = -1
    prevFinalIndexRef.current = -1
    prevInterimIndexRef.current = -1
    containerRef.current?.querySelectorAll("[data-word-index]").forEach(span => {
      span.classList.remove("final-transcript", "interim-transcript")
    })
    containerRef.current?.scrollTo({ top: 0, behavior: "auto" })
  }, [resetCount])

  useEffect(() => {
    if (containerRef.current) {
      // Use the higher of final or interim transcript index
	      const currentTranscriptIndex = Math.max(finalTranscriptIndex, interimTranscriptIndex);

	      // Detect if this is a click (significant backward jump) vs singing (forward progression)
      // A jump of more than 5 words backward indicates a click
      const isClickJump = currentTranscriptIndex < prevTranscriptIndexRef.current - 5;

      // Reset max scroll index on click jumps OR when starting fresh from beginning after clicking elsewhere
      // If current index is much lower than max (e.g., clicked word 50, now singing word 0), reset
      if (isClickJump || (maxScrollIndexRef.current > 10 && currentTranscriptIndex < maxScrollIndexRef.current - 10)) {
        maxScrollIndexRef.current = Math.min(currentTranscriptIndex, -1);
        lastScrollPositionRef.current = 0;
        animatingRef.current = false;
      }

	      // Update previous index for next comparison
	      prevTranscriptIndexRef.current = currentTranscriptIndex;

	      // Only scroll forward, never backward
      // Update the max index we've scrolled to
      if (currentTranscriptIndex > maxScrollIndexRef.current) {
        maxScrollIndexRef.current = currentTranscriptIndex;

        // Both markdown and plain-text spans carry data-word-index.
        // currentTranscriptIndex is token.index - 1 from the thunk, so +1 gives
        // the token index. Markdown may skip indices (tokens that never made it
        // into the HTML), so fall back to the exact index.
        const targetElement =
          containerRef.current.querySelector(`[data-word-index="${currentTranscriptIndex + 1}"]`) ||
          containerRef.current.querySelector(`[data-word-index="${currentTranscriptIndex}"]`)

        if (targetElement && containerRef.current) {
          // Calculate the position to center the current word
          const elementRect = targetElement.getBoundingClientRect();
          const containerRect = containerRef.current.getBoundingClientRect();

          // Calculate the element's position relative to the container
          const elementTop = elementRect.top - containerRect.top + containerRef.current.scrollTop;
	          const scrollToPosition = elementTop - READING_LINE_OFFSET_PX;

          // Ensure we don't scroll to negative positions
          const finalScrollPosition = Math.max(scrollToPosition, 0);

          // On click jumps, don't enforce the "never scroll backward" rule
          let actualScrollPosition = finalScrollPosition;
          if (!isClickJump) {
            actualScrollPosition = Math.max(finalScrollPosition, lastScrollPositionRef.current);
          }
          lastScrollPositionRef.current = actualScrollPosition;

          if (isClickJump) {
            // Click jumps: instant scroll. Stop any in-flight lerp first so it
            // cannot fight the jump with a stale target.
            animatingRef.current = false;
            if (scrollRafRef.current) {
              cancelAnimationFrame(scrollRafRef.current)
              scrollRafRef.current = 0
            }
            containerRef.current.scrollTo({
              top: actualScrollPosition,
              behavior: "auto",
            })
            targetScrollRef.current = actualScrollPosition;
          } else {
            // Forward progression: smooth interpolated scroll
            targetScrollRef.current = actualScrollPosition;
            if (reducedMotionQueryRef.current.matches) {
              // prefers-reduced-motion: no animation, jump to the target
              animatingRef.current = false;
              if (scrollRafRef.current) {
                cancelAnimationFrame(scrollRafRef.current)
                scrollRafRef.current = 0
              }
              containerRef.current.scrollTop = actualScrollPosition
            } else if (!animatingRef.current) {
              animatingRef.current = true;
              scrollRafRef.current = requestAnimationFrame(animateScroll);
            }
          }
        }
	      } else if (currentTranscriptIndex < 0 && maxScrollIndexRef.current < 0) {
        lastScrollPositionRef.current = 0;
        targetScrollRef.current = 0;
        animatingRef.current = false;
        if (scrollRafRef.current) {
          cancelAnimationFrame(scrollRafRef.current)
          scrollRafRef.current = 0
        }
        containerRef.current.scrollTo({
          top: 0,
          behavior: "auto",
        })
	      }
	    }
	  }, [finalTranscriptIndex, interimTranscriptIndex, textElements, isMarkdown])

  // Efficient highlighting - additive only, never blinks. Serves both render
  // modes: markdown word spans and plain-text word spans both carry
  // data-word-index, and applying classes imperatively keeps transcript index
  // updates off the React render path entirely.
  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const finalIndex = finalTranscriptIndex
    const interimIndex = interimTranscriptIndex

    // Skip if nothing to highlight
    if (finalIndex < 0 && interimIndex < 0) {
      return
    }

    // Detect click jumps (large backward jump) — only time we clear highlighting
    const prevFinal = prevFinalIndexRef.current
    const prevInterim = prevInterimIndexRef.current
    const prevMax = Math.max(prevFinal, prevInterim)
    const currentMax = Math.max(finalIndex, interimIndex)
    const isClickJump = currentMax < prevMax - 5

    prevFinalIndexRef.current = finalIndex
    prevInterimIndexRef.current = interimIndex

    // Skip if nothing changed
    if (finalIndex === prevFinal && interimIndex === prevInterim) {
      return
    }

    // On click jump backward, reset and rebuild highlighting up to new position
    if (isClickJump) {
      maxEverHighlightedRef.current = -1
      const allSpans = containerRef.current.querySelectorAll('[data-word-index]')
      allSpans.forEach(span => {
        span.classList.remove('final-transcript', 'interim-transcript')
      })
    }

    // Track the highest we've ever highlighted — gray stays permanently
    const highlightUpTo = Math.max(finalIndex, interimIndex)
    const newMax = Math.max(maxEverHighlightedRef.current, highlightUpTo)
    const oldMax = maxEverHighlightedRef.current
    maxEverHighlightedRef.current = newMax

    const container = containerRef.current
    const highlightThreshold = newMax + 1
    const prevThreshold = oldMax < 0 ? -1 : oldMax + 1
    const interimTarget = interimIndex + 1

    // Only touch spans in the newly highlighted range (oldMax → newMax)
    const allSpans = container.querySelectorAll('[data-word-index]')
    allSpans.forEach(span => {
      const idx = parseInt(span.getAttribute('data-word-index') || '-1', 10)
      if (idx < 0) return

      if (idx > prevThreshold && idx <= highlightThreshold) {
        // New span entering highlighted range
        span.classList.remove('interim-transcript')
        span.classList.add('final-transcript')
      }
    })

    // Handle interim highlight: move the current-word marker
    // First remove previous interim highlight
    const prevInterimTarget = prevInterim + 1
    const prevInterimSpan = container.querySelector(`[data-word-index="${prevInterimTarget}"]`)
    if (prevInterimSpan && prevInterimTarget !== interimTarget) {
      prevInterimSpan.classList.remove('interim-transcript')
      // Re-add final-transcript if within range
      if (prevInterimTarget <= highlightThreshold) {
        prevInterimSpan.classList.add('final-transcript')
      }
    }

    // Set new interim highlight
    if (interimIndex >= 0) {
      const interimSpan = container.querySelector(`[data-word-index="${interimTarget}"]`)
      if (interimSpan) {
        interimSpan.classList.remove('final-transcript')
        interimSpan.classList.add('interim-transcript')
      }
    }
  }, [finalTranscriptIndex, interimTranscriptIndex])

  // The bottom spacer only depends on the container's height, which follows
  // the content length, font size and margin — not the transcript index.
  // Keeping index changes out of the deps avoids a forced layout read on
  // every speech result.
  useLayoutEffect(() => {
    if (!containerRef.current || !bottomSpacerRef.current) {
      return
    }

	    const containerHeight = containerRef.current.clientHeight
	    bottomSpacerRef.current.style.height = `${READING_LINE_OFFSET_PX + containerHeight}px`

	  }, [isMarkdown ? 0 : textElements.length, isMarkdown, fontSize, margin])

  // Keyboard shortcuts: Space (play/pause), ESC (stop), Arrow keys (navigate)
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Skip keyboard shortcuts when in edit mode
      if (status === "editing") return;

      // Skip when the user is typing in any input/textarea (navbar URL field,
      // debug textarea, etc.) so Space/Escape/Arrows don't hijack their input.
      const activeElement = document.activeElement
      const isInputFocused = activeElement && (
        activeElement.tagName === "INPUT" ||
        activeElement.tagName === "TEXTAREA" ||
        activeElement.getAttribute("contenteditable") === "true"
      )
      if (isInputFocused) return

      const maxIndex = isMarkdown
        ? (containerRef.current?.querySelectorAll('[data-word-index]').length || 0) - 1
        : textElements.length - 1;

      const { final: finalIndex, interim: interimIndex } = indicesRef.current;

      if (event.code === "Escape") {
        event.preventDefault();
        dispatch(stopTeleprompter());
      } else if (event.code === "Space") {
        event.preventDefault();
        if (status === "stopped") {
          dispatch(startTeleprompter());
        } else if (status === "started") {
          dispatch(stopTeleprompter());
        }
      } else if (event.code === "ArrowUp") {
        event.preventDefault();
        dispatch(setFinalTranscriptIndex(Math.max(-1, finalIndex - 15)));
        dispatch(setInterimTranscriptIndex(Math.max(-1, interimIndex - 15)));
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        dispatch(setFinalTranscriptIndex(Math.max(-1, finalIndex - 5)));
        dispatch(setInterimTranscriptIndex(Math.max(-1, interimIndex - 5)));
      } else if (event.code === "ArrowDown") {
        event.preventDefault();
        dispatch(setFinalTranscriptIndex(Math.min(maxIndex, finalIndex + 15)));
        dispatch(setInterimTranscriptIndex(Math.min(maxIndex, interimIndex + 15)));
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        dispatch(setFinalTranscriptIndex(Math.min(maxIndex, finalIndex + 5)));
        dispatch(setInterimTranscriptIndex(Math.min(maxIndex, interimIndex + 5)));
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => {
      window.removeEventListener("keydown", handleKeyPress);
    };
  }, [status, textElements.length, isMarkdown, dispatch])

  // Parsing ChordPro/YAML metadata on every render (i.e. every speech result)
  // is pure waste: it only changes with the raw text.
  const metaData = useMemo(
    () => (isMarkdown ? parseAllMetadata(rawText) : null),
    [isMarkdown, rawText],
  )
  const [showMeta, setShowMeta] = useState(false)
  const metaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showMeta) return
    const handleClickOutside = (e: MouseEvent) => {
      if (metaRef.current && !metaRef.current.contains(e.target as Node)) {
        setShowMeta(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [showMeta])

  return (
    <main className="content-area">
      {metaData && Object.keys(metaData).length > 0 && status !== "editing" && (
        <div className="meta-info" ref={metaRef}>
          <button
            className={`meta-info-button${showMeta ? " active" : ""}`}
            onClick={() => setShowMeta(!showMeta)}
            aria-expanded={showMeta}
            aria-label="Show song metadata"
          >
            ℹ
          </button>
          {showMeta && (
            <div className="meta-info-popover">
              {Object.entries(metaData).map(([key, value]) => (
                <dl key={key}>
                  <dt>{key.charAt(0).toUpperCase() + key.slice(1)}:</dt>{" "}
                  <dd>
                    {key === "source" ? (
                      <a href={value} target="_blank" rel="noopener noreferrer">{value}</a>
                    ) : key === "spotify" ? (
                      <a
                        href={`https://open.spotify.com/track/${encodeURIComponent(value)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {value}
                      </a>
                    ) : key === "comment" && value.includes("\n") ? (
                      <span className="meta-info-list">
                        {value.split("\n").map((line, i) => (
                          <span key={i} className="meta-info-list-item">
                            {line}
                          </span>
                        ))}
                      </span>
                    ) : (
                      value
                    )}
                  </dd>
                </dl>
              ))}
            </div>
          )}
        </div>
      )}
      {status === "editing" ? (
        <textarea
          className="content"
          style={style}
          value={rawText}
          onChange={e => dispatch(setContent(e.target.value || ""))}
          placeholder="Enter your teleprompter text here..."
          autoFocus
        />
      ) : (
        <div
          className="content"
          ref={containerRef}
          style={{
            ...style,
            opacity: opacity / 100,
            userSelect: 'none',
            WebkitUserSelect: 'none',
            MozUserSelect: 'none',
            msUserSelect: 'none',
          }}
        >
          {isMarkdown && processedHtml ? (
            <div
              className={`markdown-content${!showChords ? " hide-chords" : ""}`}
              onClick={(e) => {
                // Find the closest element with data-word-index attribute
                const target = e.target as HTMLElement
                const wordSpan = target.closest('[data-word-index]')

                if (wordSpan) {
                  const wordIndex = parseInt(wordSpan.getAttribute('data-word-index') || '-1', 10)
                  if (wordIndex >= 0) {
                    dispatch(setFinalTranscriptIndex(wordIndex - 1))
                    dispatch(setInterimTranscriptIndex(wordIndex - 1))
                  }
                }
              }}
              dangerouslySetInnerHTML={{ __html: processedHtml }}
            />
          ) : (
            <PlainTextWords textElements={textElements} onWordClick={handleWordClick} />
          )}
          <div
            aria-hidden="true"
            ref={bottomSpacerRef}
            style={{ height: 0, flexShrink: 0 }}
          />
        </div>
      )}
    </main>
  )
}
