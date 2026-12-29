import { useState, useEffect, useRef } from "react"
import type { ChangeEvent, RefObject } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"

import {
  startTeleprompter,
  stopTeleprompter,
  restartTeleprompter,
  changeLanguage,
  loadContentFromUrl,
} from "../../app/thunks"
import SpeechRecognizer from "../../lib/speech-recognizer"
import { useCollapsible } from "../../lib/use-collapsible"

import {
  toggleEdit,
  setFontSize,
  setMargin,
  setOpacity,
  setLanguage,
  toggleChords,
  selectStatus,
  selectFontSize,
  selectMargin,
  selectOpacity,
  selectLanguage,
  selectShowChords,
  selectUiStrings,
} from "./navbarSlice"
import { SUPPORTED_LOCALES } from "../../lib/locale"
import { hasRichTextExtension } from "../../lib/markdown-processor"

import {
  resetTranscriptionIndices,
  updateInitialTextForLanguage,
  setContent,
} from "../content/contentSlice"
import { ColorModeToggle } from "./ColorModeToggle"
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
  const language = useAppSelector(selectLanguage)
  const showChords = useAppSelector(selectShowChords)
  // Translated labels for every navbar control; follows navbar.language.
  const ui = useAppSelector(selectUiStrings)
  // The debug slice is dev-only (tree-shaken from production builds), so guard
  // the selector against the slice being absent. Always false in production.
  const isDebugEnabled = useAppSelector(state =>
    import.meta.env.DEV && state.debug ? state.debug.isEnabled : false,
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
    const contentUrl = new URLSearchParams(window.location.search).get(
      "content",
    )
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

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = e => {
      const content = e.target?.result as string
      const isMarkdown = hasRichTextExtension(file.name)
      dispatch(setContent({ content, isMarkdown }))
      dispatch(resetTranscriptionIndices())
      // Collapse the toolbar to give the freshly loaded text room.
      setIsMobileMenuOpen(false)
    }
    reader.onerror = () => {
      if (process.env.NODE_ENV === "development") {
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
      className="navbar has-background-surface has-text-chrome is-unselectable"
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
                ? ui.speechUnsupported
                : status === "stopped" || status === "editing"
                  ? ui.startTeleprompterTitle
                  : ui.stopTeleprompterTitle
            }
            aria-label={
              !isSpeechSupported
                ? ui.speechUnsupportedAria
                : status === "stopped" || status === "editing"
                  ? ui.startTeleprompterAria
                  : ui.stopTeleprompterAria
            }
          >
            <span className="icon">
              {!isSpeechSupported
                ? "⚠"
                : status === "stopped" || status === "editing"
                  ? "▶"
                  : "■"}
            </span>
          </button>
        </div>

        {/* Title - now second */}
        <div className="navbar-item">
          <div className="title">
            <div className="is-hidden-mobile">Voice-Activated Teleprompter</div>
            <div className="is-hidden-desktop">Teleprompter</div>
            <div className="is-size-6 is-hidden-mobile">
              <span className="app-version">v{__APP_VERSION__}</span>
              <span>&nbsp;|&nbsp;</span>
              <a
                href="https://github.com/pattespatte/voice-activated-teleprompter"
                className="has-text-weight-normal"
              >
                Source code on GitHub
              </a>
              <span>&nbsp;|&nbsp;</span>
              <a
                href="https://github.com/jlecomte/voice-activated-teleprompter"
                className="has-text-weight-normal"
              >
                Based on original code by Julien Lecomte
              </a>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={menuRef as RefObject<HTMLDivElement>}
        className={`navbar-menu ${isMobileMenuOpen ? "is-active" : ""}`}
      >
        <div className="navbar-end">
          <div
            className={`buttons navbar-item${status === "editing" ? " editing-mode" : ""}`}
          >
            {status !== "started" ? (
              <>
                <button
                  type="button"
                  className="button is-medium has-text-fg"
                  onClick={() => setIsSheetOpen(true)}
                  title={ui.open}
                  aria-label={ui.openFileOrUrl}
                  aria-haspopup="dialog"
                  aria-expanded={isSheetOpen}
                >
                  <span className="icon">📂</span>
                  <span className="is-hidden-mobile">{ui.open}</span>
                </button>
                <button
                  type="button"
                  className={`button is-medium has-text-fg ${status === "editing" ? "editing" : ""}`}
                  onClick={handleToggleEdit}
                  title={ui.edit}
                  aria-label={ui.editText}
                >
                  <span className="icon">✏</span>
                  <span
                    className={`is-hidden-mobile${status === "editing" ? " is-italic" : ""}`}
                  >
                    {status === "editing" ? ui.save : ui.edit}
                  </span>
                </button>
                {/* No accept filter: iPadOS doesn't recognise .cho-family
                    extensions, so the system picker would gray them out.
                    handleFileUpload validates the filename instead. */}
                <input
                  ref={fileInputRef}
                  type="file"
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
                  <div
                    className="open-sheet-backdrop"
                    onClick={() => setIsSheetOpen(false)}
                  >
                    <div
                      className="open-sheet"
                      role="dialog"
                      aria-modal="true"
                      aria-label={ui.openContent}
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="button is-secondary open-sheet-item"
                        onClick={() => {
                          setIsSheetOpen(false)
                          fileInputRef.current?.click()
                        }}
                        title={ui.uploadFileTitle}
                      >
                        <span className="icon">📄</span>
                        {ui.fromDevice}
                        <span className="is-sr-only">{ui.fromDeviceHint}</span>
                      </button>
                      <button
                        type="button"
                        className="button is-secondary open-sheet-item"
                        onClick={() => {
                          setIsSheetOpen(false)
                          setShowUrlInput(true)
                          setTimeout(() => urlInputRef.current?.focus(), 50)
                        }}
                        title={ui.loadFromUrlTitle}
                      >
                        <span className="icon">🔗</span>
                        {ui.fromUrl}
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
                      placeholder="https://example.com/song.cho"
                      value={urlInput}
                      onChange={e => setUrlInput(e.currentTarget.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter") handleUrlLoad()
                      }}
                      aria-label={ui.urlToLoad}
                    />
                    <button
                      type="button"
                      className="button is-small has-text-fg"
                      onClick={handleUrlLoad}
                      title={ui.load}
                      aria-label="Load URL"
                    >
                      {ui.load}
                    </button>
                  </div>
                )}
              </>
            ) : null}

            {/* Restart stays available while playing: it stops the teleprompter
                and puts the currently loaded transcript back at the top. */}
            <button
              type="button"
              className="button is-medium has-text-fg"
              onClick={() => dispatch(restartTeleprompter())}
              title={ui.restartTitle}
              aria-label={ui.restartAriaLabel}
            >
              <span className="icon">↻</span>
              <span className="is-hidden-mobile">{ui.restart}</span>
            </button>

            {status !== "started" ? (
              <button
                type="button"
                className={`button is-medium ${showChords ? "has-text-fg" : "has-text-muted"}`}
                onClick={() => dispatch(toggleChords())}
                title={showChords ? ui.hideChords : ui.showChords}
                aria-label={showChords ? ui.hideChords : ui.showChords}
              >
                <span className="icon">{showChords ? "♪" : "♯"}</span>
                <span className="is-hidden-mobile">{ui.chords}</span>
              </button>
            ) : null}

            {import.meta.env.DEV && (
              <button
                type="button"
                className={`button is-medium ${isDebugEnabled ? "is-warning" : "has-text-muted"}`}
                onClick={() => dispatch(toggleDebug())}
                title={isDebugEnabled ? "Hide debug panel" : "Show debug panel"}
                aria-label="Toggle debug mode"
              >
                <span className="icon">🐛</span>
                <span className="is-hidden-mobile">
                  {isDebugEnabled ? "Debug On" : "Debug"}
                </span>
              </button>
            )}
          </div>

          {status === "stopped" ? (
            <>
              <div className="navbar-item slider">
                <label htmlFor="font-size-slider" className="slider-label">
                  {ui.fontSizeLabel}
                </label>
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
                  title={ui.fontSizeTitle}
                />
              </div>
              <div className="navbar-item slider">
                <label htmlFor="margin-slider" className="slider-label">
                  {ui.marginLabel}
                </label>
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
                  title={ui.marginTitle}
                />
              </div>
              <div className="navbar-item slider">
                <label htmlFor="brightness-slider" className="slider-label">
                  {ui.brightnessLabel}
                </label>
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
                  title={ui.brightnessTitle}
                />
              </div>
              <ColorModeToggle />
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
                      title={ui.selectLanguage}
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
