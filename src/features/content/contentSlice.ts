import type { PayloadAction } from "@reduxjs/toolkit"
import { createAppSlice } from "../../app/createAppSlice"
import { type TextElement, tokenize } from "../../lib/word-tokenizer"
import { isMarkdownContent, markdownToHtmlWithWordSpans, stripMarkdown } from "../../lib/markdown-processor"
import { detectLanguage } from "../../lib/locale"
import { toggleEdit } from "../navbar/navbarSlice"

interface ContentSliceState {
  rawText: string
  textElements: TextElement[]
  finalTranscriptIndex: number
  interimTranscriptIndex: number
  isMarkdown: boolean
  processedHtml: string
  // ChordPro detection confirmation: lets the user override a false-positive
  // detection. Both reset on every setContent.
  chordProRejected: boolean
  chordProDismissed: boolean
  // Bumped on every transcription reset (Restart button, fresh content,
  // ChordPro rejection). Content watches it to clear DOM-side state the store
  // cannot see: scroll refs, the lerp animation and highlight classes on
  // rendered markdown spans.
  resetCount: number
}

// Translations for the initial text in all supported languages
const initialTextTranslations = {
  "en-US": 'Click on the "Edit" button and paste your content here. You can also load any text file from this device or from a URL. Valid formats are any text file like ".txt", ".md" etc. or ChordPro files like ".cho", ".pro" etc.',
  "fr-FR": 'Cliquez sur le bouton "Modifier" et collez votre contenu ici. Vous pouvez aussi charger tout fichier texte depuis cet appareil ou depuis une URL. Les formats valides sont tout fichier texte comme ".txt", ".md" etc. ou les fichiers ChordPro comme ".cho", ".pro" etc.',
  "de-DE": 'Klicken Sie auf die Schaltfläche "Bearbeiten" und fügen Sie Ihren Inhalt hier ein. Sie können auch eine beliebige Textdatei von diesem Gerät oder über eine URL laden. Gültige Formate sind alle Textdateien wie ".txt", ".md" usw. oder ChordPro-Dateien wie ".cho", ".pro" usw.',
  "it-IT": 'Fai clic sul pulsante "Modifica" e incolla il tuo contenuto qui. Puoi anche caricare un file di testo qualsiasi da questo dispositivo o da un URL. I formati validi sono qualsiasi file di testo come ".txt", ".md" ecc. oppure i file ChordPro come ".cho", ".pro" ecc.',
  "pt-BR": 'Clique no botão "Editar" e cole seu conteúdo aqui. Você também pode carregar qualquer arquivo de texto deste dispositivo ou de uma URL. Os formatos válidos são qualquer arquivo de texto como ".txt", ".md" etc. ou arquivos ChordPro como ".cho", ".pro" etc.',
  "es-ES": 'Haz clic en el botón "Editar" y pega tu contenido aquí. También puedes cargar cualquier archivo de texto desde este dispositivo o desde una URL. Los formatos válidos son cualquier archivo de texto como ".txt", ".md" etc. o archivos ChordPro como ".cho", ".pro" etc.',
  "sv-SE": 'Klicka på knappen "Redigera" och klistra in ditt innehåll här. Du kan också läsa in valfri textfil från den här enheten eller från en URL. Giltiga format är alla textfiler som ".txt", ".md" etc. eller ChordPro-filer som ".cho", ".pro" etc.'
}

// Function to get the appropriate initial text based on the language
const getInitialText = (language: string): string => {
  return initialTextTranslations[language as keyof typeof initialTextTranslations] || initialTextTranslations["en-US"]
}

const initialText = getInitialText(detectLanguage())

const initialState: ContentSliceState = {
  rawText: initialText,
  textElements: tokenize(initialText),
  finalTranscriptIndex: -1,
  interimTranscriptIndex: -1,
  isMarkdown: false,
  processedHtml: "",
  chordProRejected: false,
  chordProDismissed: false,
  resetCount: 0,
}

export const contentSlice = createAppSlice({
  name: "content",

  // `createSlice` will infer the state type from the `initialState` argument
  initialState,

  // The `reducers` field lets us define reducers and generate associated actions
  reducers: create => ({
    setContent: create.reducer((state, action: PayloadAction<{ content: string; isMarkdown?: boolean } | string>) => {
      let content: string
      let isMarkdownFile: boolean

      if (typeof action.payload === 'string') {
        content = action.payload
        isMarkdownFile = isMarkdownContent(content)
      } else {
        content = action.payload.content
        isMarkdownFile = action.payload.isMarkdown ?? isMarkdownContent(content)
      }

      // New content: re-evaluate detection confirmation from scratch.
      state.chordProRejected = false
      state.chordProDismissed = false

      state.rawText = content
      state.isMarkdown = isMarkdownFile
      
      if (isMarkdownFile) {
        // First get plain text and tokenize it
        const plainText = stripMarkdown(content)
        const textElements = tokenize(plainText)
        state.textElements = textElements
        // Then generate HTML with word spans that reference the text elements
        state.processedHtml = markdownToHtmlWithWordSpans(content, textElements)
      } else {
        state.processedHtml = ""
        state.textElements = tokenize(content)
      }
      
      state.finalTranscriptIndex = -1
      state.interimTranscriptIndex = -1
    }),

    setFinalTranscriptIndex: create.reducer(
      (state, action: PayloadAction<number>) => {
        state.finalTranscriptIndex = action.payload
      },
    ),

    setInterimTranscriptIndex: create.reducer(
      (state, action: PayloadAction<number>) => {
        state.interimTranscriptIndex = action.payload
      },
    ),

    resetTranscriptionIndices: create.reducer(state => {
      state.finalTranscriptIndex = -1
      state.interimTranscriptIndex = -1
      state.resetCount += 1
    }),

    // User accepted the ChordPro detection: keep markdown rendering, hide banner.
    confirmChordPro: create.reducer(state => {
      state.chordProDismissed = true
    }),

    // User rejected the detection: re-render as plain text. This starts a
    // fresh transcription session, so bump resetCount too — Content must drop
    // its scroll refs for the old markdown render or it will refuse to scroll
    // until the reader passes the old position.
    rejectChordPro: create.reducer(state => {
      state.chordProRejected = true
      state.isMarkdown = false
      state.processedHtml = ""
      state.textElements = tokenize(state.rawText)
      state.finalTranscriptIndex = -1
      state.interimTranscriptIndex = -1
      state.resetCount += 1
    }),

    updateInitialTextForLanguage: create.reducer((state, action: PayloadAction<string>) => {
      // Only update if the current text is still the initial text
      const currentLanguage = action.payload
      const newInitialText = getInitialText(currentLanguage)
      
      // Check if the current text is any of the initial text translations
      const isCurrentTextInitial = Object.values(initialTextTranslations).includes(
        state.rawText
      )
      
      if (isCurrentTextInitial) {
        state.rawText = newInitialText
        state.textElements = tokenize(newInitialText)
        state.finalTranscriptIndex = -1
        state.interimTranscriptIndex = -1
      }
    }),
  }),

  extraReducers: builder =>
    builder.addCase(toggleEdit, state => {
      if (state.isMarkdown) {
        const plainText = stripMarkdown(state.rawText)
        state.textElements = tokenize(plainText)
      } else {
        state.textElements = tokenize(state.rawText)
      }
    }),

  selectors: {
    selectRawText: state => state.rawText,
    selectTextElements: state => state.textElements,
    selectFinalTranscriptIndex: state => state.finalTranscriptIndex,
    selectInterimTranscriptIndex: state => state.interimTranscriptIndex,
    selectIsMarkdown: state => state.isMarkdown,
    selectProcessedHtml: state => state.processedHtml,
    selectResetCount: state => state.resetCount,
  },
})

export const {
  setContent,
  setFinalTranscriptIndex,
  setInterimTranscriptIndex,
  resetTranscriptionIndices,
  updateInitialTextForLanguage,
  confirmChordPro,
  rejectChordPro,
} = contentSlice.actions

export const {
  selectRawText,
  selectTextElements,
  selectFinalTranscriptIndex,
  selectInterimTranscriptIndex,
  selectIsMarkdown,
  selectProcessedHtml,
  selectResetCount,
} = contentSlice.selectors
