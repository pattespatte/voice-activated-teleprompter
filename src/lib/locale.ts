// Supported speech-recognition locales, mapped to their display labels.

export const SUPPORTED_LOCALES = {
  "en-US": "🇺🇸 English (USA)",
  "fr-FR": "🇫🇷 French (France)",
  "de-DE": "🇩🇪 German (Germany)",
  "it-IT": "🇮🇹 Italian (Italy)",
  "pt-BR": "🇧🇷 Portuguese (Brazil)",
  "es-ES": "🇪🇸 Spanish (Spain)",
  "sv-SE": "🇸🇪 Swedish (Sweden)",
}

/**
 * Best supported locale for this user: the localStorage preference first,
 * then an exact navigator.language match, then a primary-subtag match
 * ("fr-CA" → "fr-FR"), defaulting to en-US.
 */
export const detectLanguage = (): string => {
  const savedLanguage = localStorage.getItem("teleprompter-language")
  if (savedLanguage) {
    return savedLanguage
  }

  if (Object.prototype.hasOwnProperty.call(SUPPORTED_LOCALES, navigator.language)) {
    return navigator.language
  }

  const languageCode = navigator.language.split("-")[0]
  const matchingLocale = Object.keys(SUPPORTED_LOCALES).find(locale =>
    locale.startsWith(languageCode)
  )

  return matchingLocale ?? "en-US"
}
