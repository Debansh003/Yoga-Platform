import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronRight, Circle, X } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'
import { useUserState } from '../../hooks/useUserState'
import { useOnboarding } from '../../hooks/useOnboarding'

export default function GettingStartedChecklist() {
  const { t } = useI18n()
  const { userState } = useUserState()
  const { dismissChecklist } = useOnboarding({ includeLimitations: false, enabled: false })

  const checklist = userState?.checklist
  if (!checklist?.visible) return null

  const percent = Math.round((checklist.completedCount / Math.max(1, checklist.totalCount)) * 100)

  return (
    <section
      aria-label={t('checklist.title')}
      className="rounded-[22px] border border-border bg-surface p-5 sm:p-6 shadow-sm dark:shadow-none space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
            {t('checklist.eyebrow')}
          </p>
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-text">
            {t('checklist.title')}
          </h2>
          <p className="text-xs text-muted">
            {t('checklist.progress', {
              done: checklist.completedCount,
              total: checklist.totalCount,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => dismissChecklist().catch(() => {})}
          aria-label={t('checklist.dismiss')}
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-xl text-muted hover:text-text hover:bg-elevated transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {checklist.items.map((item) => (
          <li key={item.id}>
            <Link
              to={item.href}
              className={`min-h-[48px] flex items-center justify-between gap-2.5 rounded-[14px] border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                item.done
                  ? 'border-primary/30 bg-primary-tint/50 text-text'
                  : 'border-border bg-elevated/70 hover:bg-elevated text-text'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {item.done ? (
                  <CheckCircle2 size={17} className="shrink-0 text-primary" />
                ) : (
                  <Circle size={17} className="shrink-0 text-muted" />
                )}
                <span className={item.done ? 'line-through text-muted truncate' : 'truncate'}>
                  {t(`checklist.item.${item.id}`)}
                </span>
              </span>
              {!item.done && <ChevronRight size={15} className="shrink-0 text-muted" />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
