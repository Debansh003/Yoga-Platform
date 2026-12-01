import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Leaf, Loader2 } from 'lucide-react'
import { useOnboarding } from '../hooks/useOnboarding'
import { useI18n } from '../hooks/useI18n'
import QuizShell from '../components/onboarding/QuizShell'
import StepExperience from '../components/onboarding/StepExperience'
import StepGoals from '../components/onboarding/StepGoals'
import StepLimitations from '../components/onboarding/StepLimitations'
import StepStyles from '../components/onboarding/StepStyles'
import StepSchedule from '../components/onboarding/StepSchedule'
import StepWeeklyGoal from '../components/onboarding/StepWeeklyGoal'
import StepLocale from '../components/onboarding/StepLocale'
import SummaryStep from '../components/onboarding/SummaryStep'

function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  } catch {
    return 'Asia/Kolkata'
  }
}

export default function Onboarding() {
  const navigate = useNavigate()
  const { t, locale: activeLocale } = useI18n()
  const {
    config,
    details,
    localDraft,
    version,
    staleConflict,
    isLoading,
    isError,
    refetch,
    saveStep,
    isSavingStep,
    saveStepError,
    completeOnboarding,
    isCompleting,
    completeError,
    skipOnboarding,
    isSkipping,
  } = useOnboarding({ includeLimitations: true })

  const [stepOverride, setStepOverride] = useState(null)
  const [answerOverrides, setAnswerOverrides] = useState({})
  const [lastPayload, setLastPayload] = useState(null)

  const quizSteps = useMemo(() => config?.steps || [], [config])
  const allSteps = useMemo(() => config?.allStepIds || ['welcome'], [config])

  const activeStepId = stepOverride || details?.currentStep || 'welcome'
  const answers = useMemo(() => {
    const server = details?.answers || {}
    return {
      experienceLevel:
        answerOverrides.experienceLevel ??
        localDraft?.experience?.experienceLevel ??
        server.experienceLevel ??
        null,
      goals: answerOverrides.goals ?? localDraft?.goals?.goals ?? server.goals ?? [],
      limitations: answerOverrides.limitations ??
        localDraft?.limitations ??
        server.limitations ?? { categories: [], otherText: '' },
      preferredStyles:
        answerOverrides.preferredStyles ??
        localDraft?.styles?.preferredStyles ??
        server.preferredStyles ??
        [],
      preferredTimes:
        answerOverrides.preferredTimes ??
        localDraft?.schedule?.preferredTimes ??
        server.preferredTimes ??
        [],
      preferredDays:
        answerOverrides.preferredDays ??
        localDraft?.schedule?.preferredDays ??
        server.preferredDays ??
        [],
      weeklyGoal:
        answerOverrides.weeklyGoal ??
        localDraft?.weekly_goal?.weeklyGoal ??
        server.weeklyGoal ??
        3,
      timezone:
        answerOverrides.timezone ??
        localDraft?.locale?.timezone ??
        server.timezone ??
        getBrowserTimezone(),
      locale:
        answerOverrides.locale ??
        localDraft?.locale?.locale ??
        server.locale ??
        activeLocale ??
        'en',
      hasLimitations:
        answerOverrides.limitations !== undefined
          ? answerOverrides.limitations.categories?.length > 0 ||
            Boolean(answerOverrides.limitations.otherText)
          : server.hasLimitations || false,
    }
  }, [answerOverrides, localDraft, details?.answers, activeLocale])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-muted">
        <Leaf className="w-6 h-6 animate-pulse text-primary" />
      </div>
    )
  }

  if (isError || !config) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
        <p className="text-sm text-muted">Unable to load onboarding setup.</p>
        <button
          type="button"
          onClick={refetch}
          className="min-h-[44px] px-5 py-2.5 rounded-[14px] bg-primary text-on-primary text-sm font-semibold"
        >
          {t('common.retry')}
        </button>
      </div>
    )
  }

  const currentQuizIndex = quizSteps.findIndex((s) => s.id === activeStepId)
  const currentStepConfig = currentQuizIndex >= 0 ? quizSteps[currentQuizIndex] : null

  function buildPayloadForStep(stepId, nextAnswers = answers) {
    switch (stepId) {
      case 'experience':
        return { experienceLevel: nextAnswers.experienceLevel }
      case 'goals':
        return { goals: nextAnswers.goals }
      case 'limitations':
        return {
          categories: nextAnswers.limitations?.categories || [],
          otherText: nextAnswers.limitations?.otherText || '',
        }
      case 'styles':
        return { preferredStyles: nextAnswers.preferredStyles }
      case 'schedule':
        return {
          preferredTimes: nextAnswers.preferredTimes,
          preferredDays: nextAnswers.preferredDays,
        }
      case 'weekly_goal':
        return { weeklyGoal: nextAnswers.weeklyGoal }
      case 'locale':
        return {
          timezone: nextAnswers.timezone,
          locale: nextAnswers.locale,
        }
      default:
        return {}
    }
  }

  async function persistStep(stepId, payload) {
    setLastPayload({ stepId, payload })
    try {
      await saveStep({ stepId, payload, currentVersion: version })
      return true
    } catch {
      return false
    }
  }

  async function handleNext() {
    if (activeStepId === 'welcome') {
      setStepOverride(quizSteps[0]?.id || 'experience')
      return
    }
    if (activeStepId === 'summary') {
      try {
        const result = await completeOnboarding()
        navigate(result?.redirectTo || '/welcome', { replace: true })
      } catch {
        // Error surfaced in QuizShell
      }
      return
    }

    const payload = buildPayloadForStep(activeStepId)
    const ok = await persistStep(activeStepId, payload)
    if (!ok) return

    const idx = allSteps.indexOf(activeStepId)
    const next = idx >= 0 && idx < allSteps.length - 1 ? allSteps[idx + 1] : 'summary'
    setStepOverride(next)
  }

  function handleBack() {
    const idx = allSteps.indexOf(activeStepId)
    if (idx > 0) {
      setStepOverride(allSteps[idx - 1])
    }
  }

  async function handleSkip() {
    try {
      const result = await skipOnboarding()
      navigate(result?.redirectTo || '/welcome', { replace: true })
    } catch {
      // handled in mutation
    }
  }

  // Welcome intro screen
  if (activeStepId === 'welcome') {
    return (
      <QuizShell
        stepKey="welcome"
        showProgress={false}
        showBack={false}
        showSkip={false}
        hideBottomActions
        eyebrow={t('onboarding.welcome.eyebrow')}
        title={t('onboarding.welcome.title')}
        subtitle={t('onboarding.welcome.subtitle')}
        isSubmitting={isSkipping}
      >
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => setStepOverride(quizSteps[0]?.id || 'experience')}
            className="w-full min-h-[48px] px-6 py-3.5 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span>{t('onboarding.welcome.start')}</span>
            <ArrowRight size={17} />
          </button>

          <button
            type="button"
            onClick={handleSkip}
            disabled={isSkipping}
            className="w-full min-h-[44px] px-6 py-3 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated text-text text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isSkipping && <Loader2 size={16} className="animate-spin" />}
            <span>{t('onboarding.welcome.skip')}</span>
          </button>
        </div>
      </QuizShell>
    )
  }

  // Summary screen
  if (activeStepId === 'summary') {
    return (
      <QuizShell
        stepKey="summary"
        stepNumber={quizSteps.length}
        totalSteps={quizSteps.length}
        showProgress
        showBack
        onBack={handleBack}
        onNext={handleNext}
        onSkip={handleSkip}
        nextLabel={isCompleting ? t('onboarding.finishing') : t('onboarding.finish')}
        isSubmitting={isCompleting || isSkipping}
        saveError={completeError}
        staleConflict={staleConflict}
        eyebrow={t('onboarding.summary.eyebrow')}
        title={t('onboarding.summary.title')}
        subtitle={t('onboarding.summary.subtitle')}
      >
        <SummaryStep answers={answers} />
      </QuizShell>
    )
  }

  const nextDisabled =
    (activeStepId === 'experience' && !answers.experienceLevel) ||
    (activeStepId === 'weekly_goal' && !answers.weeklyGoal)

  return (
    <QuizShell
      stepKey={activeStepId}
      stepNumber={Math.max(1, currentQuizIndex + 1)}
      totalSteps={quizSteps.length}
      showProgress
      showBack={allSteps.indexOf(activeStepId) > 0}
      onBack={handleBack}
      onNext={handleNext}
      onSkip={handleSkip}
      nextDisabled={nextDisabled}
      isSaving={isSavingStep}
      isSubmitting={isSkipping}
      saveError={saveStepError}
      onRetrySave={
        lastPayload ? () => persistStep(lastPayload.stepId, lastPayload.payload) : undefined
      }
      staleConflict={staleConflict}
      eyebrow={t('onboarding.stepCounter', {
        current: Math.max(1, currentQuizIndex + 1),
        total: quizSteps.length,
      })}
      title={t(currentStepConfig?.titleKey)}
      subtitle={t(currentStepConfig?.subtitleKey)}
    >
      {activeStepId === 'experience' && (
        <StepExperience
          stepConfig={currentStepConfig}
          value={answers.experienceLevel}
          onChange={(experienceLevel) => {
            setAnswerOverrides((prev) => ({ ...prev, experienceLevel }))
            persistStep('experience', { experienceLevel })
          }}
        />
      )}

      {activeStepId === 'goals' && (
        <StepGoals
          stepConfig={currentStepConfig}
          value={answers.goals}
          onChange={(goals) => {
            setAnswerOverrides((prev) => ({ ...prev, goals }))
            persistStep('goals', { goals })
          }}
        />
      )}

      {activeStepId === 'limitations' && (
        <StepLimitations
          stepConfig={currentStepConfig}
          value={answers.limitations}
          onChange={(limitations) => {
            setAnswerOverrides((prev) => ({ ...prev, limitations }))
          }}
        />
      )}

      {activeStepId === 'styles' && (
        <StepStyles
          stepConfig={currentStepConfig}
          value={answers.preferredStyles}
          onChange={(preferredStyles) => {
            setAnswerOverrides((prev) => ({ ...prev, preferredStyles }))
            persistStep('styles', { preferredStyles })
          }}
        />
      )}

      {activeStepId === 'schedule' && (
        <StepSchedule
          stepConfig={currentStepConfig}
          value={{
            preferredTimes: answers.preferredTimes,
            preferredDays: answers.preferredDays,
          }}
          onChange={(schedule) => {
            setAnswerOverrides((prev) => ({ ...prev, ...schedule }))
            persistStep('schedule', schedule)
          }}
        />
      )}

      {activeStepId === 'weekly_goal' && (
        <StepWeeklyGoal
          stepConfig={currentStepConfig}
          value={answers.weeklyGoal}
          onChange={(weeklyGoal) => {
            setAnswerOverrides((prev) => ({ ...prev, weeklyGoal }))
            persistStep('weekly_goal', { weeklyGoal })
          }}
        />
      )}

      {activeStepId === 'locale' && (
        <StepLocale
          stepConfig={currentStepConfig}
          value={{ timezone: answers.timezone, locale: answers.locale }}
          onChange={(localeState) => {
            setAnswerOverrides((prev) => ({ ...prev, ...localeState }))
            persistStep('locale', localeState)
          }}
        />
      )}
    </QuizShell>
  )
}
