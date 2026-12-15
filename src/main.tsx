import React from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import App from "./App"
import { store } from "./app/store"
import "./index.scss"

const container = document.getElementById("root")

if (container) {
  const root = createRoot(container)

  root.render(
    <React.StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </React.StrictMode>,
  )
} else {
  throw new Error(
    "Root element with ID 'root' was not found in the document. Ensure there is a corresponding HTML element with the ID 'root' in your HTML file.",
  )
}

// Register the PWA service worker (public/sw.js) in production only, so the
// dev server/HMR and Playwright tests are never served from the cache. The
// path is relative — not import.meta.env.BASE_URL, which defaults to "/" — so
// it resolves inside the GitHub Pages subpath (/voice-activated-teleprompter/).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(error => {
      if (import.meta.env.DEV)
        console.error("Service worker registration failed:", error)
    })
  })
}
