import './lib/authLink'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ErrorBoundary, { OfflineBanner } from './ErrorBoundary'
import { AuthProvider } from './auth'
import { ToastProvider } from './toast'
import { I18nProvider } from './i18n'
import { ThemeProvider } from './theme'
import { ConfirmProvider } from './confirm'
import { SpecialistsProvider } from './specialistsData'
import { AppStoreProvider } from './store'
import { NotificationsProvider } from './notifications'
import { loadCategories } from './lib/categories'
import { needsFreshCategories } from './lib/routes'
import './index.css'

// Admin-managed categories: the cached list renders at once, the fresh one follows.
const categoriesLoaded = loadCategories().catch(() => {})

// A link to a category this browser hasn't seen: wait for the list (3 s at most),
// otherwise the visitor would land on the home page.
if (needsFreshCategories(window.location.pathname)) {
  await Promise.race([categoriesLoaded, new Promise(resolve => setTimeout(resolve, 3000))])
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <ThemeProvider>
      <ErrorBoundary>
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <SpecialistsProvider>
                <AppStoreProvider>
                  <NotificationsProvider>
                    <OfflineBanner />
                    <App />
                  </NotificationsProvider>
                </AppStoreProvider>
              </SpecialistsProvider>
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      </ErrorBoundary>
      </ThemeProvider>
    </I18nProvider>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline/installable support is a progressive enhancement — a failed
      // registration (e.g. unsupported browser) must not break the app.
    })
  })
}
