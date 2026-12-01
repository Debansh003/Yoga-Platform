import { BrowserRouter } from 'react-router-dom'
import AppRoutes from './routes/AppRoutes'
import { ThemeProvider } from './components/providers/ThemeProvider'
import { I18nProvider } from './lib/i18n/I18nProvider'
import { ToastProvider } from './components/dashboard/shared/Toast'

function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}

export default App
