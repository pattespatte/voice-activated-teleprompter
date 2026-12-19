import type { PayloadAction } from "@reduxjs/toolkit"
import { createAppSlice } from "../../app/createAppSlice"
import { detectLanguage } from "../../lib/locale"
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
} = navbarSlice.selectors
