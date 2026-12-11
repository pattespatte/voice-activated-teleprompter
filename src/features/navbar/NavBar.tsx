import { useState, useEffect, useRef } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"

import { startTeleprompter, stopTeleprompter, changeLanguage, loadContentFromUrl } from "../../app/thunks"
import SpeechRecognizer from "../../lib/speech-recognizer"
import { useCollapsible } from "../../lib/use-collapsible"

import {
  toggleEdit,
  // flipHorizontally,
  // flipVertically,
  setFontSize,
  setMargin,
  setOpacity,
  setScrollOffset,
  setLanguage,
  toggleChords,
  selectStatus,
  // selectHorizontallyFlipped,
  // selectVerticallyFlipped,
  selectFontSize,
  selectMargin,
  selectOpacity,
  selectScrollOffset,
  selectLanguage,
  selectShowChords,
  SUPPORTED_LOCALES,
} from "./navbarSlice"

import { resetTranscriptionIndices, updateInitialTextForLanguage, setContent } from "../content/contentSlice"
// Dev-only: the debug slice is conditionally registered in the store and the
// button below is DEV-gated, so toggleDebug is never reachable in production.
// A small amount of action-creator code survives in the single-file bundle
// (vite-plugin-singlefile inlines async chunks), but no debug UI ships.
import { toggleDebug } from "../debug/debugSlice"

export const NavBar = () => {
  const dispatch = useAppDispatch()
  // Menu starts open so the toolbar (Edit, Upload, etc.) is visible alongside
  // the initial placeholder text. It auto-collapses once content is loaded
  // or edited (see handleFileUpload / handleUrlLoad / toggleEdit save path),
  // and the user can always toggle it manually via the burger button.
  // On phone-width screens it starts closed: an open menu would cover the text.
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(
    () => window.matchMedia("(min-width: 769px)").matches,
  )
  const [isSpeechSupported, setIsSpeechSupported] = useState(true)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [urlInput, setUrlInput] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const urlInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useCollapsible(isMobileMenuOpen)

  const status = useAppSelector(selectStatus)
  const fontSize = useAppSelector(selectFontSize)
  const margin = useAppSelector(selectMargin)
  const opacity = useAppSelector(selectOpacity)
  const scrollOffset = useAppSelector(selectScrollOffset)
  // const horizontallyFlipped = useAppSelector(selectHorizontallyFlipped)
  // const verticallyFlipped = useAppSelector(selectVerticallyFlipped)
  const language = useAppSelector(selectLanguage)
  const showChords = useAppSelector(selectShowChords)
  // The debug slice is dev-only (tree-shaken from production builds), so guard
  // the selector against the slice being absent. Always false in production.
  const isDebugEnabled = useAppSelector(state =>
    import.meta.env.DEV && state.debug ? state.debug.isEnabled : false
  )

  useEffect(() => {
    // Check if speech recognition is supported
    const recognizer = new SpeechRecognizer()
    setIsSpeechSupported(Boolean(recognizer.getIsSupported()))
  }, [])

  // On mount, check for a `?content=<url>` query parameter and auto-load it.
  // The URL stays in the address bar (shareable/bookmarkable). On success the
  // navbar collapses to give the loaded text room; on failure the error banner
  // surfaces and the menu stays open so the user can retry manually.
  useEffect(() => {
    const contentUrl = new URLSearchParams(window.location.search).get("content")
    if (!contentUrl) return
    dispatch(loadContentFromUrl(contentUrl)).then(error => {
      if (!error) setIsMobileMenuOpen(false)
    })
  }, [dispatch])

  // Escape closes the Open sheet, like the backdrop does.
  useEffect(() => {
    if (!isSheetOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsSheetOpen(false)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [isSheetOpen])

  const toggleMobileMenu = () => {
    // Stop the teleprompter if it's currently playing
    if (status === "started") {
      dispatch(stopTeleprompter())
    }
    // Always toggle the menu state
    setIsMobileMenuOpen(!isMobileMenuOpen)
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      const isMarkdown = /\.(md|markdown)$/.test(file.name.toLowerCase())
      dispatch(setContent({ content, isMarkdown }))
      dispatch(resetTranscriptionIndices())
      // Collapse the toolbar to give the freshly loaded text room.
      setIsMobileMenuOpen(false)
    }
    reader.onerror = () => {
      if (process.env.NODE_ENV === 'development') {
        console.error("Error reading file")
      }
    }
    reader.readAsText(file, "UTF-8")

    // Reset the input value to allow uploading the same file again
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleUrlLoad = async () => {
    const url = urlInput.trim()
    if (!url) return

    const error = await dispatch(loadContentFromUrl(url))
    if (error) return // The error banner surfaces the message; keep menu open.

    // Success: collapse the toolbar and reset the URL field.
    setIsMobileMenuOpen(false)
    setShowUrlInput(false)
    setUrlInput("")
  }

  const handleToggleEdit = () => {
    // When saving (exiting edit mode), collapse the toolbar to give the
    // freshly edited text room. Entering edit mode leaves the menu as-is.
    if (status === "editing") {
      setIsMobileMenuOpen(false)
    }
    dispatch(toggleEdit())
  }

  return (
    <nav
      className="navbar is-black has-text-light is-unselectable"
      aria-label="main navigation"
    >
      {/* Mobile menu toggle - positioned on the right */}
      <button
        type="button"
        className={`navbar-burger burger ${isMobileMenuOpen ? "is-active" : ""}`}
        aria-label="menu"
        aria-expanded={isMobileMenuOpen ? "true" : "false"}
        onClick={toggleMobileMenu}
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </button>

      <div className="navbar-brand">
        {/* Play button - now first */}
        <div className="navbar-item">
          <button
            type="button"
            className="button is-large play-button"
            disabled={status === "editing"}
            onClick={() =>
              dispatch(
                status === "stopped" ? startTeleprompter() : stopTeleprompter(),
              )
            }
            title={
              !isSpeechSupported
                ? "Speech recognition not supported in this browser"
                : (status === "stopped" || status === "editing"
                  ? "Start teleprompter (keyboard shortcut: P)"
                  : "Stop teleprompter (keyboard shortcut: P)")
            }
            aria-label={
              !isSpeechSupported
                ? "Speech recognition not supported"
                : (status === "stopped" || status === "editing"
                  ? "Start teleprompter, press P key to start"
                  : "Stop teleprompter, press P key to stop")
            }
          >
            <span className="icon">
              {!isSpeechSupported ? "⚠" : (status === "stopped" || status === "editing" ? "▶" : "■")}
            </span>
          </button>
        </div>

        {/* Title - now second */}
        <div className="navbar-item">
          <div className="title has-text-grey">
            <div className="is-hidden-mobile">Voice-Activated Teleprompter</div>
            <div className="is-hidden-desktop is-hidden-tablet">Teleprompter</div>
            <div className="is-size-6 is-hidden-mobile first">
              <a href="https://github.com/jlecomte/voice-activated-teleprompter" className="has-text-link-light has-text-weight-normal">Based on original code by Julien Lecomte</a>
            </div>
          </div>
        </div>
      </div>

      <div ref={menuRef as React.RefObject<HTMLDivElement>} className={`navbar-menu ${isMobileMenuOpen ? "is-active" : ""}`}>
        <div className="navbar-end">
          <div className={`buttons navbar-item${status === "editing" ? " editing-mode" : ""}`}>
            {status !== "started" ? (
              <>
                <button
                  type="button"
                  className="button is-medium has-text-white"
                  onClick={() => setIsSheetOpen(true)}
                  title="Open"
                  aria-label="Open a file or URL"
                  aria-haspopup="dialog"
                  aria-expanded={isSheetOpen}
                >
                  <span className="icon">
                    📂
                  </span>
                  <span className="is-hidden-mobile">Open</span>
                </button>
                <button
                  type="button"
                  className={`button is-medium has-text-white ${status === "editing" ? "editing" : ""}`}
                  onClick={handleToggleEdit}
                  title="Edit"
                  aria-label="Edit text"
                >
                  <span className="icon">
                    ✏
                  </span>
                  <span className={`is-hidden-mobile${status === "editing" ? " is-italic" : ""}`}>
                    {status === "editing" ? "Save" : "Edit"}
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.markdown,text/plain,text/markdown"
                  onChange={handleFileUpload}
                  style={{ display: "none" }}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                {/* Device files and URLs share one entry point: a bottom sheet
                    picked from the Open button. "From device" opens the system
                    file picker through the hidden input above, which works on
                    Android, iOS and desktop alike. */}
                {isSheetOpen && (
                  <div className="open-sheet-backdrop" onClick={() => setIsSheetOpen(false)}>
                    <div
                      className="open-sheet"
                      role="dialog"
                      aria-modal="true"
                      aria-label="Open content"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="button is-light open-sheet-item"
                        onClick={() => {
                          setIsSheetOpen(false)
                          fileInputRef.current?.click()
                        }}
                        title="Upload text file"
                      >
                        <span className="icon">
                          📄
                        </span>
                        From device
                        <span className="is-sr-only">(.md or .txt file)</span>
                      </button>
                      <button
                        type="button"
                        className="button is-light open-sheet-item"
                        onClick={() => {
                          setIsSheetOpen(false)
                          setShowUrlInput(true)
                          setTimeout(() => urlInputRef.current?.focus(), 50)
                        }}
                        title="Load from URL"
                      >
                        <span className="icon">
                          🔗
                        </span>
                        From URL
                      </button>
                    </div>
                  </div>
                )}
                {showUrlInput && (
                  <div className="navbar-item url-input-container">
                    <input
                      ref={urlInputRef}
                      type="url"
                      className="input is-small url-input"
                      placeholder="https://example.com/song.md"
                      value={urlInput}
                      onChange={e => setUrlInput(e.currentTarget.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleUrlLoad() }}
                      aria-label="URL to load"
                    />
                    <button
                      type="button"
                      className="button is-small has-text-white"
                      onClick={handleUrlLoad}
                      title="Load"
                      aria-label="Load URL"
                    >
                      Load
                    </button>
                  </div>
                )}
                {/* Flip buttons commented out as they are not needed */}
                {/* <button
                  className={`button ${horizontallyFlipped ? "horizontally-flipped" : ""}`}
                  disabled={status !== "stopped"}
                  onClick={() => dispatch(flipHorizontally())}
                  title="Flip Text Horizontally"
                  aria-label="Flip text horizontally"
                >
                  <span className="icon is-small">
                    ↔
                  </span>
                  <span className="is-sr-only">Flip Horizontal</span>
                </button>
                <button
                  className={`button ${verticallyFlipped ? "vertically-flipped" : ""}`}
                  disabled={status !== "stopped"}
                  onClick={() => dispatch(flipVertically())}
                  title="Flip Text Vertically"
                  aria-label="Flip text vertically"
                >
                  <span className="icon is-small">
                    ↕
                  </span>
                  <span className="is-sr-only">Flip Vertical</span>
                </button> */}
                <button
                  type="button"
                  className="button is-medium has-text-white"
                  onClick={() => dispatch(resetTranscriptionIndices())}
                  title="Restart from the beginning"
                  aria-label="Restart from beginning"
                >
                  <span className="icon">
                    ↻
                  </span>
                  <span className="is-hidden-mobile">Restart</span>
                </button>
                <button
                  type="button"
                  className={`button is-medium ${showChords ? "has-text-white" : "has-text-grey"}`}
                  onClick={() => dispatch(toggleChords())}
                  title={showChords ? "Hide chords" : "Show chords"}
                  aria-label={showChords ? "Hide chords" : "Show chords"}
                >
                  <span className="icon">
                    {showChords ? "♪" : "♯"}
                  </span>
                  <span className="is-hidden-mobile">{showChords ? "Chords" : "Chords"}</span>
                </button>
              </>
            ) : null}

            {import.meta.env.DEV && (
              <button
                type="button"
                className={`button is-medium ${isDebugEnabled ? "is-warning" : "has-text-grey"}`}
                onClick={() => dispatch(toggleDebug())}
                title={isDebugEnabled ? "Hide debug panel" : "Show debug panel"}
                aria-label="Toggle debug mode"
              >
                <span className="icon">
                  🐛
                </span>
                <span className="is-hidden-mobile">{isDebugEnabled ? "Debug On" : "Debug"}</span>
              </button>
            )}
          </div>

          {status === "stopped" ? (
            <>
              <div className="navbar-item slider">
                <label htmlFor="font-size-slider" className="slider-label">Font size:</label>
                <input
                  id="font-size-slider"
                  type="range"
                  step="5"
                  min="10"
                  max="200"
                  value={fontSize}
                  onChange={e =>
                    dispatch(setFontSize(parseInt(e.currentTarget.value, 10)))
                  }
                  title="Font size"
                />
              </div>
              <div className="navbar-item slider">
                <label htmlFor="margin-slider" className="slider-label">Margin:</label>
                <input
                  id="margin-slider"
                  type="range"
                  step="10"
                  min="0"
                  max="500"
                  value={margin}
                  onChange={e =>
                    dispatch(setMargin(parseInt(e.currentTarget.value, 10)))
                  }
                  title="Margin"
                />
              </div>
              <div className="navbar-item slider">
                <label htmlFor="brightness-slider" className="slider-label">Brightness:</label>
                <input
                  id="brightness-slider"
                  type="range"
                  step="10"
                  min="0"
                  max="100"
                  value={opacity}
                  onChange={e =>
                    dispatch(setOpacity(parseInt(e.currentTarget.value, 10)))
                  }
                  title="Brightness"
                />
              </div>
              <div className="navbar-item slider">
                <label htmlFor="line-position-slider" className="slider-label">Line position:</label>
                <input
                  id="line-position-slider"
                  type="range"
                  step="10"
                  min="10"
                  max="200"
                  value={scrollOffset}
                  onChange={e =>
                    dispatch(setScrollOffset(parseInt(e.currentTarget.value, 10)))
                  }
                  title="Line position"
                />
              </div>
            </>
          ) : null}

          {status === "stopped" && (
            <div className="navbar-item language-selector">
              <div className="field">
                <div className="control">
                  <div className="select is-small">
                    <select
                      value={language}
                      onChange={e => {
                        const newLanguage = e.currentTarget.value
                        dispatch(setLanguage(newLanguage))
                        dispatch(changeLanguage(newLanguage))
                        dispatch(updateInitialTextForLanguage(newLanguage))
                      }}
                      title="Select Language"
                    >
                      {Object.keys(SUPPORTED_LOCALES).map(locale => {
                        const label =
                          SUPPORTED_LOCALES[
                          locale as keyof typeof SUPPORTED_LOCALES
                          ]
                        return (
                          <option key={locale} value={locale}>
                            {label}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
