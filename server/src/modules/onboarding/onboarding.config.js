export const ONBOARDING_FLOW_VERSION = 1

export const ONBOARDING_SETTINGS = {
  enabled: true,
  aiWelcomeEnabled: false,
  trialPlanSlug: 'free-trial-7d',
  trialDays: 7,
  trialCredits: 5,
  encryptionKeyVersion: '1',
}

export const EXPERIENCE_OPTIONS = [
  { id: 'BEGINNER', labelKey: 'onboarding.exp.beginner.label', descKey: 'onboarding.exp.beginner.desc', icon: 'Sprout' },
  { id: 'INTERMEDIATE', labelKey: 'onboarding.exp.intermediate.label', descKey: 'onboarding.exp.intermediate.desc', icon: 'Sun' },
  { id: 'ADVANCED', labelKey: 'onboarding.exp.advanced.label', descKey: 'onboarding.exp.advanced.desc', icon: 'Mountain' },
]

export const GOAL_OPTIONS = [
  { id: 'flexibility', labelKey: 'onboarding.goals.flexibility.label', descKey: 'onboarding.goals.flexibility.desc', icon: 'Wind' },
  { id: 'stress_relief', labelKey: 'onboarding.goals.stress_relief.label', descKey: 'onboarding.goals.stress_relief.desc', icon: 'HeartHandshake' },
  { id: 'strength', labelKey: 'onboarding.goals.strength.label', descKey: 'onboarding.goals.strength.desc', icon: 'Dumbbell' },
  { id: 'weight_management', labelKey: 'onboarding.goals.weight_management.label', descKey: 'onboarding.goals.weight_management.desc', icon: 'Flame' },
  { id: 'better_sleep', labelKey: 'onboarding.goals.better_sleep.label', descKey: 'onboarding.goals.better_sleep.desc', icon: 'Moon' },
  { id: 'posture', labelKey: 'onboarding.goals.posture.label', descKey: 'onboarding.goals.posture.desc', icon: 'UserCheck' },
  { id: 'mindfulness', labelKey: 'onboarding.goals.mindfulness.label', descKey: 'onboarding.goals.mindfulness.desc', icon: 'Sparkles' },
  { id: 'fitness', labelKey: 'onboarding.goals.fitness.label', descKey: 'onboarding.goals.fitness.desc', icon: 'Activity' },
]

export const LIMITATION_OPTIONS = [
  { id: 'none', labelKey: 'onboarding.limitations.none.label', descKey: 'onboarding.limitations.none.desc', icon: 'CheckCircle2', exclusive: true },
  { id: 'back', labelKey: 'onboarding.limitations.back.label', descKey: 'onboarding.limitations.back.desc', icon: 'Shield' },
  { id: 'knees', labelKey: 'onboarding.limitations.knees.label', descKey: 'onboarding.limitations.knees.desc', icon: 'Shield' },
  { id: 'shoulders', labelKey: 'onboarding.limitations.shoulders.label', descKey: 'onboarding.limitations.shoulders.desc', icon: 'Shield' },
  { id: 'wrists', labelKey: 'onboarding.limitations.wrists.label', descKey: 'onboarding.limitations.wrists.desc', icon: 'Shield' },
  { id: 'pregnancy', labelKey: 'onboarding.limitations.pregnancy.label', descKey: 'onboarding.limitations.pregnancy.desc', icon: 'Heart' },
  { id: 'recent_injury_or_surgery', labelKey: 'onboarding.limitations.recent_injury_or_surgery.label', descKey: 'onboarding.limitations.recent_injury_or_surgery.desc', icon: 'HeartPulse' },
  { id: 'other', labelKey: 'onboarding.limitations.other.label', descKey: 'onboarding.limitations.other.desc', icon: 'FileText' },
]

export const STYLE_OPTIONS = [
  { id: 'HATHA', labelKey: 'onboarding.styles.HATHA.label', descKey: 'onboarding.styles.HATHA.desc', icon: 'Leaf' },
  { id: 'VINYASA', labelKey: 'onboarding.styles.VINYASA.label', descKey: 'onboarding.styles.VINYASA.desc', icon: 'Waves' },
  { id: 'YIN', labelKey: 'onboarding.styles.YIN.label', descKey: 'onboarding.styles.YIN.desc', icon: 'Feather' },
  { id: 'ASHTANGA', labelKey: 'onboarding.styles.ASHTANGA.label', descKey: 'onboarding.styles.ASHTANGA.desc', icon: 'Compass' },
  { id: 'POWER', labelKey: 'onboarding.styles.POWER.label', descKey: 'onboarding.styles.POWER.desc', icon: 'Zap' },
  { id: 'PRENATAL', labelKey: 'onboarding.styles.PRENATAL.label', descKey: 'onboarding.styles.PRENATAL.desc', icon: 'Heart' },
  { id: 'MEDITATION', labelKey: 'onboarding.styles.MEDITATION.label', descKey: 'onboarding.styles.MEDITATION.desc', icon: 'Sparkles' },
  { id: 'BREATHWORK', labelKey: 'onboarding.styles.BREATHWORK.label', descKey: 'onboarding.styles.BREATHWORK.desc', icon: 'Wind' },
]

export const TIME_OF_DAY_OPTIONS = [
  { id: 'early_morning', labelKey: 'onboarding.schedule.times.early_morning.label', descKey: 'onboarding.schedule.times.early_morning.desc', hours: [5, 7], icon: 'Sunrise' },
  { id: 'morning', labelKey: 'onboarding.schedule.times.morning.label', descKey: 'onboarding.schedule.times.morning.desc', hours: [7, 12], icon: 'Sun' },
  { id: 'afternoon', labelKey: 'onboarding.schedule.times.afternoon.label', descKey: 'onboarding.schedule.times.afternoon.desc', hours: [12, 17], icon: 'Clock' },
  { id: 'evening', labelKey: 'onboarding.schedule.times.evening.label', descKey: 'onboarding.schedule.times.evening.desc', hours: [17, 20], icon: 'Sunset' },
  { id: 'night', labelKey: 'onboarding.schedule.times.night.label', descKey: 'onboarding.schedule.times.night.desc', hours: [20, 23], icon: 'Moon' },
]

export const DAY_OPTIONS = [
  { id: 1, labelKey: 'onboarding.schedule.days.mon' },
  { id: 2, labelKey: 'onboarding.schedule.days.tue' },
  { id: 3, labelKey: 'onboarding.schedule.days.wed' },
  { id: 4, labelKey: 'onboarding.schedule.days.thu' },
  { id: 5, labelKey: 'onboarding.schedule.days.fri' },
  { id: 6, labelKey: 'onboarding.schedule.days.sat' },
  { id: 0, labelKey: 'onboarding.schedule.days.sun' },
]

export const LOCALE_OPTIONS = [
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ' },
]

export const QUIZ_STEPS = [
  {
    id: 'experience',
    required: true,
    multiSelect: false,
    titleKey: 'onboarding.step.experience.title',
    subtitleKey: 'onboarding.step.experience.subtitle',
    options: EXPERIENCE_OPTIONS,
  },
  {
    id: 'goals',
    required: false,
    multiSelect: true,
    titleKey: 'onboarding.step.goals.title',
    subtitleKey: 'onboarding.step.goals.subtitle',
    options: GOAL_OPTIONS,
  },
  {
    id: 'limitations',
    required: false,
    multiSelect: true,
    titleKey: 'onboarding.step.limitations.title',
    subtitleKey: 'onboarding.step.limitations.subtitle',
    privacyNoticeKey: 'onboarding.step.limitations.privacy',
    options: LIMITATION_OPTIONS,
  },
  {
    id: 'styles',
    required: false,
    multiSelect: true,
    titleKey: 'onboarding.step.styles.title',
    subtitleKey: 'onboarding.step.styles.subtitle',
    options: STYLE_OPTIONS,
  },
  {
    id: 'schedule',
    required: false,
    multiSelect: true,
    titleKey: 'onboarding.step.schedule.title',
    subtitleKey: 'onboarding.step.schedule.subtitle',
    timeOptions: TIME_OF_DAY_OPTIONS,
    dayOptions: DAY_OPTIONS,
  },
  {
    id: 'weekly_goal',
    required: true,
    multiSelect: false,
    titleKey: 'onboarding.step.weekly_goal.title',
    subtitleKey: 'onboarding.step.weekly_goal.subtitle',
    min: 1,
    max: 7,
    defaultValue: 3,
  },
  {
    id: 'locale',
    required: true,
    multiSelect: false,
    titleKey: 'onboarding.step.locale.title',
    subtitleKey: 'onboarding.step.locale.subtitle',
    locales: LOCALE_OPTIONS,
    defaultTimezone: 'Asia/Kolkata',
    defaultLocale: 'en',
  },
]

export const QUIZ_STEP_IDS = QUIZ_STEPS.map((step) => step.id)
export const ALL_PROGRESS_STEPS = ['welcome', ...QUIZ_STEP_IDS, 'summary']

export const ONBOARDING_SKIP_DEFAULTS = {
  experienceLevel: 'BEGINNER',
  goals: [],
  preferredStyles: STYLE_OPTIONS.map((item) => item.id),
  preferredTimes: [],
  preferredDays: [],
  weeklyGoal: 3,
}

export function getOnboardingConfigPayload() {
  return {
    flowVersion: ONBOARDING_FLOW_VERSION,
    steps: QUIZ_STEPS,
    allStepIds: ALL_PROGRESS_STEPS,
    skipDefaults: ONBOARDING_SKIP_DEFAULTS,
  }
}
