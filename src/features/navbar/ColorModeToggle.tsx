import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"
import {
  applyColorMode,
  resolveMode,
  type ColorModePreference,
} from "../../lib/color-mode"
import {
  selectColorModePreference,
  selectLanguage,
  setColorMode,
} from "./navbarSlice"

// Single instance in the navbar – a static id is the trigger's aria-controls.
const MENU_ID = "navbar-color-mode-menu"

// Labels follow the active language (the speech-recognition locale, e.g.
// "sv-SE"). Unknown locales fall back to en-US, the pattern of
// initialTextTranslations in contentSlice.
interface ColorModeLabels {
  selector: string
  light: string
  system: string
  dark: string
}

const COLOR_MODE_LABELS: Record<string, ColorModeLabels> = {
  "en-US": {
    selector: "Color mode selector",
    light: "Light mode",
    system: "System settings",
    dark: "Dark mode",
  },
  "sv-SE": {
    selector: "Färglägesväljare",
    light: "Ljust läge",
    system: "Systemets läge",
    dark: "Mörkt läge",
  },
  "fr-FR": {
    selector: "Sélecteur de mode couleur",
    light: "Mode clair",
    system: "Paramètres système",
    dark: "Mode sombre",
  },
  "de-DE": {
    selector: "Farbmodus-Auswahl",
    light: "Heller Modus",
    system: "Systemeinstellungen",
    dark: "Dunkler Modus",
  },
  "it-IT": {
    selector: "Selettore modalità colore",
    light: "Modalità chiara",
    system: "Impostazioni di sistema",
    dark: "Modalità scura",
  },
  "pt-BR": {
    selector: "Seletor de modo de cor",
    light: "Modo claro",
    system: "Configurações do sistema",
    dark: "Modo escuro",
  },
  "es-ES": {
    selector: "Selector de modo de color",
    light: "Modo claro",
    system: "Configuración del sistema",
    dark: "Modo oscuro",
  },
}

const DEFAULT_LABELS: ColorModeLabels = COLOR_MODE_LABELS["en-US"]

function labelsFor(language: string): ColorModeLabels {
  return COLOR_MODE_LABELS[language] ?? DEFAULT_LABELS
}

const options: { value: ColorModePreference; key: keyof ColorModeLabels }[] = [
  { value: "light", key: "light" },
  { value: "system", key: "system" },
  { value: "dark", key: "dark" },
]

// Hand-drawn glyphs: no icon dependency in this app. The trigger shows the
// current choice's glyph; the menu carries all three (light, system, dark).
const SunGlyph = () => (
  <svg
    className="color-mode-toggle__icon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="12" cy="12" r="4" fill="currentColor" />
    <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="12" y1="2.5" x2="12" y2="5" />
      <line x1="12" y1="19" x2="12" y2="21.5" />
      <line x1="2.5" y1="12" x2="5" y2="12" />
      <line x1="19" y1="12" x2="21.5" y2="12" />
      <line x1="5.3" y1="5.3" x2="7" y2="7" />
      <line x1="17" y1="17" x2="18.7" y2="18.7" />
      <line x1="5.3" y1="18.7" x2="7" y2="17" />
      <line x1="17" y1="7" x2="18.7" y2="5.3" />
    </g>
  </svg>
)

const SystemGlyph = () => (
  <svg
    className="color-mode-toggle__icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="m12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
    <path d="m15.899 12.899a4 4 0 0 1 -4.797-4.797 4.002 4.002 0 0 0 .898 7.898c1.9 0 3.49-1.325 3.899-3.101z" />
    <path d="m12 5v-2m0 18v-2" />
    <path d="m5 12h-3zm17 0h-3zm-5.05-4.95 2.12-2.12zm-12.021 12.021 2.121-2.121-2.12 2.12zm12.021-2.121 2.121 2.121zm-12.021-12.021 2.121 2.121-2.12-2.12z" />
  </svg>
)

const MoonGlyph = () => (
  <svg
    className="color-mode-toggle__icon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M20.6 14.4A8.9 8.9 0 1 1 9.6 3.4a7.2 7.2 0 0 0 11 11z"
      fill="currentColor"
    />
  </svg>
)

const glyphFor = (value: ColorModePreference) => {
  if (value === "light") return <SunGlyph />
  if (value === "system") return <SystemGlyph />
  return <MoonGlyph />
}

export const ColorModeToggle = () => {
  const dispatch = useAppDispatch()
  const language = useAppSelector(selectLanguage)
  const currentColorModePreference = useAppSelector(selectColorModePreference)

  const labels = labelsFor(language)
  const currentLabel =
    options.find(option => option.value === currentColorModePreference)?.key ??
    "system"
  const triggerLabel = `${labels.selector}: ${labels[currentLabel]}`

  const root = useRef<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const menu = useRef<HTMLDivElement | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  // Apply the resolved mode whenever the preference changes, and once on mount
  // (the inline head script in index.html already covered first paint).
  useEffect(() => {
    applyColorMode(resolveMode(currentColorModePreference))
  }, [currentColorModePreference])

  // While the preference is "system", keep following the OS live.
  useEffect(() => {
    if (currentColorModePreference !== "system") return
    const mql = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => applyColorMode(resolveMode("system"))
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [currentColorModePreference])

  function menuItems(): HTMLElement[] {
    return [
      ...(menu.current?.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]',
      ) ?? []),
    ]
  }

  function openMenu(): void {
    setIsOpen(true)
  }

  function closeMenu(refocusTrigger = false): void {
    setIsOpen(false)
    if (refocusTrigger) {
      trigger.current?.focus()
    }
  }

  function toggleMenu(): void {
    if (isOpen) {
      setIsOpen(false)
    } else {
      openMenu()
    }
  }

  function selectMode(mode: ColorModePreference): void {
    dispatch(setColorMode(mode))
    closeMenu(true)
  }

  // Menu keyboard pattern: arrows move between items (wrapping), Home/End
  // jump to the ends, Escape closes and refocuses the trigger. Tab just
  // closes and lets focus move on (the document focusin listener below).
  function onMenuKeydown(event: ReactKeyboardEvent): void {
    const items = menuItems()
    const index = items.indexOf(document.activeElement as HTMLElement)
    switch (event.key) {
      case "Escape":
        event.preventDefault()
        closeMenu(true)
        break
      case "Tab":
        setIsOpen(false)
        break
      case "ArrowDown":
        event.preventDefault()
        items[(index + 1) % items.length]?.focus()
        break
      case "ArrowUp":
        event.preventDefault()
        items[(index - 1 + items.length) % items.length]?.focus()
        break
      case "Home":
        event.preventDefault()
        items[0]?.focus()
        break
      case "End":
        event.preventDefault()
        items[items.length - 1]?.focus()
        break
    }
  }

  function isInside(event: Event): boolean {
    const target = event.target
    return (
      target instanceof Element &&
      (root.current?.contains(target) === true ||
        target.closest(".color-mode-toggle__menu") !== null)
    )
  }

  function handleClickOutside(event: MouseEvent): void {
    if (isOpen && !isInside(event)) {
      setIsOpen(false)
    }
  }

  function handleFocusIn(event: FocusEvent): void {
    if (isOpen && !isInside(event)) {
      setIsOpen(false)
    }
  }

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("focusin", handleFocusIn)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("focusin", handleFocusIn)
    }
  }, [isOpen])

  // Once the menu is rendered, move focus to the checked item (or the first)
  // so keyboard visitors start inside the menu, not on the trigger.
  useEffect(() => {
    if (!isOpen) return
    const items = menuItems()
    const checked = items.find(
      item => item.getAttribute("aria-checked") === "true",
    )
    ;(checked ?? items[0])?.focus()
  }, [isOpen])

  return (
    <div ref={root} className="color-mode-toggle">
      <button
        ref={trigger}
        type="button"
        className="color-mode-toggle__button"
        aria-label={triggerLabel}
        title={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={MENU_ID}
        onClick={toggleMenu}
      >
        {glyphFor(currentColorModePreference)}
      </button>
      {isOpen && (
        <div
          id={MENU_ID}
          ref={menu}
          className="color-mode-toggle__menu"
          role="menu"
          aria-label={labels.selector}
          onKeyDown={onMenuKeydown}
        >
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={currentColorModePreference === option.value}
              className="color-mode-toggle__option"
              onClick={() => selectMode(option.value)}
            >
              <span
                className="color-mode-toggle__selector"
                aria-hidden="true"
              />
              {glyphFor(option.value)}
              <span>{labels[option.key]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
