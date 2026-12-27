import type { PayloadAction } from "@reduxjs/toolkit"
import { createAppSlice } from "../../app/createAppSlice"
import { detectLanguage, type SUPPORTED_LOCALES } from "../../lib/locale"
import {
  COLOR_MODE_STORAGE_KEY,
  restoreColorMode,
  type ColorModePreference,
} from "../../lib/color-mode"

interface NavBarSliceState {
  status: "editing" | "started" | "stopped"
  fontSize: number
  margin: number
  opacity: number
  language: string
  showChords: boolean
  // Color-mode preference kept apart from the resolved mode: "system" follows
  // the OS live, explicit light/dark override it until changed. Default dark
  // keeps the shipped dark-only look. Persisted like language, below.
  colorMode: ColorModePreference
  // Last error from a URL load (button or ?content= param). null = no error.
  urlLoadError: string | null
}

const initialState: NavBarSliceState = {
  status: "stopped",
  fontSize: 30,
  margin: 10,
  opacity: 80,
  language: detectLanguage(),
  showChords: true,
  colorMode: restoreColorMode(),
  urlLoadError: null,
}

// UI strings for everything user-visible in the navbar, translated per
// locale. Translatable text lives in the slices (see AGENTS.md); selectUiStrings
// keys these off navbar.language, so switching the language selector relabels
// the navbar immediately. The dev-only debug button stays English.
type UiLocale = keyof typeof SUPPORTED_LOCALES

const uiStringsEnUs = {
  open: "Open",
  openFileOrUrl: "Open a file or URL",
  openContent: "Open content",
  fromDevice: "From device",
  fromDeviceHint: "(.cho, .md, .txt or ChordPro file)",
  uploadFileTitle: "Upload text file",
  fromUrl: "From URL",
  loadFromUrlTitle: "Load from URL",
  urlToLoad: "URL to load",
  load: "Load",
  edit: "Edit",
  save: "Save",
  editText: "Edit text",
  restart: "Restart",
  restartTitle: "Restart from the beginning",
  restartAriaLabel: "Restart from beginning",
  chords: "Chords",
  showChords: "Show chords",
  hideChords: "Hide chords",
  speechUnsupported: "Speech recognition not supported in this browser",
  speechUnsupportedAria: "Speech recognition not supported",
  startTeleprompterTitle: "Start teleprompter (keyboard shortcut: P)",
  stopTeleprompterTitle: "Stop teleprompter (keyboard shortcut: P)",
  startTeleprompterAria: "Start teleprompter, press P key to start",
  stopTeleprompterAria: "Stop teleprompter, press P key to stop",
  fontSizeLabel: "Font size:",
  fontSizeTitle: "Font size",
  marginLabel: "Margin:",
  marginTitle: "Margin",
  brightnessLabel: "Brightness:",
  brightnessTitle: "Brightness",
  selectLanguage: "Select Language",
}

type UiStrings = typeof uiStringsEnUs

const uiStringTranslations: Record<UiLocale, UiStrings> = {
  "en-US": uiStringsEnUs,
  "fr-FR": {
    open: "Ouvrir",
    openFileOrUrl: "Ouvrir un fichier ou une URL",
    openContent: "Ouvrir le contenu",
    fromDevice: "Depuis l'appareil",
    fromDeviceHint: "(.cho, .md, .txt ou fichier ChordPro)",
    uploadFileTitle: "Téléverser un fichier texte",
    fromUrl: "Depuis une URL",
    loadFromUrlTitle: "Charger depuis une URL",
    urlToLoad: "URL à charger",
    load: "Charger",
    edit: "Modifier",
    save: "Enregistrer",
    editText: "Modifier le texte",
    restart: "Recommencer",
    restartTitle: "Recommencer depuis le début",
    restartAriaLabel: "Recommencer depuis le début",
    chords: "Accords",
    showChords: "Afficher les accords",
    hideChords: "Masquer les accords",
    speechUnsupported: "La reconnaissance vocale n'est pas prise en charge dans ce navigateur",
    speechUnsupportedAria: "Reconnaissance vocale non prise en charge",
    startTeleprompterTitle: "Démarrer le téléprompteur (raccourci clavier : P)",
    stopTeleprompterTitle: "Arrêter le téléprompteur (raccourci clavier : P)",
    startTeleprompterAria: "Démarrer le téléprompteur, appuyez sur la touche P pour démarrer",
    stopTeleprompterAria: "Arrêter le téléprompteur, appuyez sur la touche P pour arrêter",
    fontSizeLabel: "Taille de police :",
    fontSizeTitle: "Taille de police",
    marginLabel: "Marge :",
    marginTitle: "Marge",
    brightnessLabel: "Luminosité :",
    brightnessTitle: "Luminosité",
    selectLanguage: "Choisir la langue",
  },
  "de-DE": {
    open: "Öffnen",
    openFileOrUrl: "Datei oder URL öffnen",
    openContent: "Inhalt öffnen",
    fromDevice: "Vom Gerät",
    fromDeviceHint: "(.cho, .md, .txt oder ChordPro-Datei)",
    uploadFileTitle: "Textdatei hochladen",
    fromUrl: "Von URL",
    loadFromUrlTitle: "Von URL laden",
    urlToLoad: "Zu ladende URL",
    load: "Laden",
    edit: "Bearbeiten",
    save: "Speichern",
    editText: "Text bearbeiten",
    restart: "Neu starten",
    restartTitle: "Von Anfang an neu starten",
    restartAriaLabel: "Von Anfang an neu starten",
    chords: "Akkorde",
    showChords: "Akkorde anzeigen",
    hideChords: "Akkorde ausblenden",
    speechUnsupported: "Spracherkennung wird in diesem Browser nicht unterstützt",
    speechUnsupportedAria: "Spracherkennung nicht unterstützt",
    startTeleprompterTitle: "Teleprompter starten (Tastenkürzel: P)",
    stopTeleprompterTitle: "Teleprompter stoppen (Tastenkürzel: P)",
    startTeleprompterAria: "Teleprompter starten, Taste P zum Starten drücken",
    stopTeleprompterAria: "Teleprompter stoppen, Taste P zum Stoppen drücken",
    fontSizeLabel: "Schriftgröße:",
    fontSizeTitle: "Schriftgröße",
    marginLabel: "Rand:",
    marginTitle: "Rand",
    brightnessLabel: "Helligkeit:",
    brightnessTitle: "Helligkeit",
    selectLanguage: "Sprache auswählen",
  },
  "it-IT": {
    open: "Apri",
    openFileOrUrl: "Apri un file o un URL",
    openContent: "Apri il contenuto",
    fromDevice: "Dal dispositivo",
    fromDeviceHint: "(.cho, .md, .txt o file ChordPro)",
    uploadFileTitle: "Carica un file di testo",
    fromUrl: "Da URL",
    loadFromUrlTitle: "Carica da URL",
    urlToLoad: "URL da caricare",
    load: "Carica",
    edit: "Modifica",
    save: "Salva",
    editText: "Modifica il testo",
    restart: "Ricomincia",
    restartTitle: "Ricomincia dall'inizio",
    restartAriaLabel: "Ricomincia dall'inizio",
    chords: "Accordi",
    showChords: "Mostra gli accordi",
    hideChords: "Nascondi gli accordi",
    speechUnsupported: "Il riconoscimento vocale non è supportato in questo browser",
    speechUnsupportedAria: "Riconoscimento vocale non supportato",
    startTeleprompterTitle: "Avvia il teleprompter (scorciatoia da tastiera: P)",
    stopTeleprompterTitle: "Ferma il teleprompter (scorciatoia da tastiera: P)",
    startTeleprompterAria: "Avvia il teleprompter, premi il tasto P per avviare",
    stopTeleprompterAria: "Ferma il teleprompter, premi il tasto P per fermare",
    fontSizeLabel: "Dimensione carattere:",
    fontSizeTitle: "Dimensione carattere",
    marginLabel: "Margine:",
    marginTitle: "Margine",
    brightnessLabel: "Luminosità:",
    brightnessTitle: "Luminosità",
    selectLanguage: "Seleziona la lingua",
  },
  "pt-BR": {
    open: "Abrir",
    openFileOrUrl: "Abrir um arquivo ou URL",
    openContent: "Abrir conteúdo",
    fromDevice: "Do dispositivo",
    fromDeviceHint: "(.cho, .md, .txt ou arquivo ChordPro)",
    uploadFileTitle: "Enviar arquivo de texto",
    fromUrl: "De URL",
    loadFromUrlTitle: "Carregar de uma URL",
    urlToLoad: "URL para carregar",
    load: "Carregar",
    edit: "Editar",
    save: "Salvar",
    editText: "Editar texto",
    restart: "Reiniciar",
    restartTitle: "Reiniciar do início",
    restartAriaLabel: "Reiniciar do início",
    chords: "Acordes",
    showChords: "Mostrar acordes",
    hideChords: "Ocultar acordes",
    speechUnsupported: "O reconhecimento de fala não é compatível com este navegador",
    speechUnsupportedAria: "Reconhecimento de fala não compatível",
    startTeleprompterTitle: "Iniciar o teleprompter (atalho de teclado: P)",
    stopTeleprompterTitle: "Parar o teleprompter (atalho de teclado: P)",
    startTeleprompterAria: "Iniciar o teleprompter, pressione a tecla P para iniciar",
    stopTeleprompterAria: "Parar o teleprompter, pressione a tecla P para parar",
    fontSizeLabel: "Tamanho da fonte:",
    fontSizeTitle: "Tamanho da fonte",
    marginLabel: "Margem:",
    marginTitle: "Margem",
    brightnessLabel: "Brilho:",
    brightnessTitle: "Brilho",
    selectLanguage: "Selecionar idioma",
  },
  "es-ES": {
    open: "Abrir",
    openFileOrUrl: "Abrir un archivo o URL",
    openContent: "Abrir contenido",
    fromDevice: "Del dispositivo",
    fromDeviceHint: "(.cho, .md, .txt o archivo ChordPro)",
    uploadFileTitle: "Subir un archivo de texto",
    fromUrl: "De URL",
    loadFromUrlTitle: "Cargar desde una URL",
    urlToLoad: "URL para cargar",
    load: "Cargar",
    edit: "Editar",
    save: "Guardar",
    editText: "Editar texto",
    restart: "Reiniciar",
    restartTitle: "Reiniciar desde el principio",
    restartAriaLabel: "Reiniciar desde el principio",
    chords: "Acordes",
    showChords: "Mostrar acordes",
    hideChords: "Ocultar acordes",
    speechUnsupported: "El reconocimiento de voz no es compatible con este navegador",
    speechUnsupportedAria: "Reconocimiento de voz no compatible",
    startTeleprompterTitle: "Iniciar el teleprompter (atajo de teclado: P)",
    stopTeleprompterTitle: "Detener el teleprompter (atajo de teclado: P)",
    startTeleprompterAria: "Iniciar el teleprompter, pulsa la tecla P para iniciar",
    stopTeleprompterAria: "Detener el teleprompter, pulsa la tecla P para detener",
    fontSizeLabel: "Tamaño de fuente:",
    fontSizeTitle: "Tamaño de fuente",
    marginLabel: "Margen:",
    marginTitle: "Margen",
    brightnessLabel: "Brillo:",
    brightnessTitle: "Brillo",
    selectLanguage: "Seleccionar idioma",
  },
  "sv-SE": {
    open: "Öppna",
    openFileOrUrl: "Öppna en fil eller URL",
    openContent: "Öppna innehåll",
    fromDevice: "Från enheten",
    fromDeviceHint: "(.cho, .md, .txt eller ChordPro-fil)",
    uploadFileTitle: "Ladda upp en textfil",
    fromUrl: "Från URL",
    loadFromUrlTitle: "Läs in från en URL",
    urlToLoad: "URL att läsa in",
    load: "Läs in",
    edit: "Redigera",
    save: "Spara",
    editText: "Redigera texten",
    restart: "Börja om",
    restartTitle: "Börja om från början",
    restartAriaLabel: "Börja om från början",
    chords: "Ackord",
    showChords: "Visa ackord",
    hideChords: "Dölj ackord",
    speechUnsupported: "Taligenkänning stöds inte i den här webbläsaren",
    speechUnsupportedAria: "Taligenkänning stöds inte",
    startTeleprompterTitle: "Starta telepromptern (kortkommando: P)",
    stopTeleprompterTitle: "Stoppa telepromptern (kortkommando: P)",
    startTeleprompterAria: "Starta telepromptern, tryck på tangenten P för att starta",
    stopTeleprompterAria: "Stoppa telepromptern, tryck på tangenten P för att stoppa",
    fontSizeLabel: "Textstorlek:",
    fontSizeTitle: "Textstorlek",
    marginLabel: "Marginal:",
    marginTitle: "Marginal",
    brightnessLabel: "Ljusstyrka:",
    brightnessTitle: "Ljusstyrka",
    selectLanguage: "Välj språk",
  },
}

export const navbarSlice = createAppSlice({
  name: "navbar",

  // `createSlice` will infer the state type from the `initialState` argument
  initialState,

  // The `reducers` field lets us define reducers and generate associated actions
  reducers: create => ({
    toggleEdit: create.reducer(state => {
      if (state.status === "editing") {
        state.status = "stopped"
      } else {
        state.status = "editing"
      }
    }),

    start: create.reducer(state => {
      state.status = "started"
    }),

    stop: create.reducer(state => {
      state.status = "stopped"
    }),

    setFontSize: create.reducer((state, action: PayloadAction<number>) => {
      state.fontSize = action.payload
    }),

    setMargin: create.reducer((state, action: PayloadAction<number>) => {
      state.margin = action.payload
    }),

    setOpacity: create.reducer((state, action: PayloadAction<number>) => {
      state.opacity = action.payload
    }),

    setLanguage: create.reducer((state, action: PayloadAction<string>) => {
      state.language = action.payload
      localStorage.setItem("teleprompter-language", action.payload)
    }),

    setColorMode: create.reducer(
      (state, action: PayloadAction<ColorModePreference>) => {
        state.colorMode = action.payload
        localStorage.setItem(COLOR_MODE_STORAGE_KEY, action.payload)
      },
    ),

    toggleChords: create.reducer(state => {
      state.showChords = !state.showChords
    }),

    setUrlLoadError: create.reducer(
      (state, action: PayloadAction<string | null>) => {
        state.urlLoadError = action.payload
      },
    ),
  }),

  selectors: {
    selectStatus: state => state.status,
    selectFontSize: state => state.fontSize,
    selectMargin: state => state.margin,
    selectOpacity: state => state.opacity,
    selectLanguage: state => state.language,
    selectColorModePreference: state => state.colorMode,
    selectShowChords: state => state.showChords,
    selectUrlLoadError: state => state.urlLoadError,
    selectUiStrings: state =>
      uiStringTranslations[state.language as UiLocale] ||
      uiStringTranslations["en-US"],
  },
})

// Action creators are generated for each case reducer function.
export const {
  toggleEdit,
  start,
  stop,
  setFontSize,
  setMargin,
  setOpacity,
  setLanguage,
  setColorMode,
  toggleChords,
  setUrlLoadError,
} = navbarSlice.actions

export const {
  selectStatus,
  selectFontSize,
  selectMargin,
  selectOpacity,
  selectLanguage,
  selectColorModePreference,
  selectShowChords,
  selectUrlLoadError,
  selectUiStrings,
} = navbarSlice.selectors
