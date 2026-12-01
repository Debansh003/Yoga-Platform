import { useNavigate } from 'react-router-dom'
import { useI18n } from '../hooks/useI18n'
import { useOnboarding } from '../hooks/useOnboarding'

export default function Welcome() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const { dismissWelcome } = useOnboarding({ includeLimitations: false, enabled: false })

  async function handleSkip() {
    await dismissWelcome().catch(() => {})
    navigate('/dashboard', { replace: true })
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-canvas text-text p-6">
      <div className="max-w-lg w-full rounded-[22px] border border-border bg-surface p-8 text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          {t('welcome.eyebrow')}
        </p>
        <h1 className="font-heading text-2xl font-semibold">{t('welcome.title')}</h1>
        <p className="text-sm text-muted">{t('welcome.subtitle')}</p>
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[44px] px-6 py-2.5 rounded-[14px] bg-primary text-on-primary text-sm font-semibold"
        >
          {t('welcome.skipToDashboard')}
        </button>
      </div>
    </main>
  )
}
