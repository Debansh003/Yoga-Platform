import { z } from 'zod'
import {
  ALL_PROGRESS_STEPS,
  DAY_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  LIMITATION_OPTIONS,
  LOCALE_OPTIONS,
  QUIZ_STEP_IDS,
  STYLE_OPTIONS,
  TIME_OF_DAY_OPTIONS,
} from './onboarding.config.js'

const experienceIds = EXPERIENCE_OPTIONS.map((o) => o.id)
const goalIds = GOAL_OPTIONS.map((o) => o.id)
const limitationIds = LIMITATION_OPTIONS.map((o) => o.id)
const styleIds = STYLE_OPTIONS.map((o) => o.id)
const timeIds = TIME_OF_DAY_OPTIONS.map((o) => o.id)
const dayIds = DAY_OPTIONS.map((o) => o.id)
const localeIds = LOCALE_OPTIONS.map((o) => o.id)

export function isValidIanaTimezone(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 64) {
    return false
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value.trim() })
    return true
  } catch {
    return false
  }
}

export const stepParamSchema = z.enum(QUIZ_STEP_IDS)

export const experienceStepSchema = z.strictObject({
  experienceLevel: z.enum(experienceIds),
  version: z.string().max(64).optional(),
})

export const goalsStepSchema = z.strictObject({
  goals: z.array(z.enum(goalIds)).max(goalIds.length),
  version: z.string().max(64).optional(),
})

export const limitationsStepSchema = z.strictObject({
  categories: z.array(z.enum(limitationIds)).max(limitationIds.length),
  otherText: z.string().trim().max(300).optional().default(''),
  version: z.string().max(64).optional(),
}).superRefine((value, ctx) => {
  if (value.categories.includes('none') && value.categories.length > 1) {
    ctx.addIssue({
      code: 'custom',
      message: 'Cannot combine "none" with specific limitations.',
      path: ['categories'],
    })
  }
  if (value.categories.includes('none') && value.otherText) {
    ctx.addIssue({
      code: 'custom',
      message: 'Remove additional details when selecting "none".',
      path: ['otherText'],
    })
  }
})

export const stylesStepSchema = z.strictObject({
  preferredStyles: z.array(z.enum(styleIds)).max(styleIds.length),
  version: z.string().max(64).optional(),
})

export const scheduleStepSchema = z.strictObject({
  preferredTimes: z.array(z.enum(timeIds)).max(timeIds.length),
  preferredDays: z
    .array(z.number().int().refine((d) => dayIds.includes(d), 'Invalid day of week'))
    .max(7),
  version: z.string().max(64).optional(),
})

export const weeklyGoalStepSchema = z.strictObject({
  weeklyGoal: z.number().int().min(1).max(7),
  version: z.string().max(64).optional(),
})

export const localeStepSchema = z.strictObject({
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine(isValidIanaTimezone, 'Invalid IANA timezone'),
  locale: z.enum(localeIds),
  version: z.string().max(64).optional(),
})

export const STEP_SCHEMAS = {
  experience: experienceStepSchema,
  goals: goalsStepSchema,
  limitations: limitationsStepSchema,
  styles: stylesStepSchema,
  schedule: scheduleStepSchema,
  weekly_goal: weeklyGoalStepSchema,
  locale: localeStepSchema,
}

export const completeOnboardingSchema = z.strictObject({
  version: z.string().max(64).optional(),
})

export const submitOnboardingSchema = z.strictObject({
  experienceLevel: z.enum(experienceIds),
  goals: z.array(z.enum(goalIds)).max(goalIds.length),
  limitations: z.strictObject({
    categories: z.array(z.enum(limitationIds)).max(limitationIds.length),
    otherText: z.string().trim().max(300).optional().default(''),
  }).superRefine((value, ctx) => {
    if (value.categories.includes('none') && value.categories.length > 1) {
      ctx.addIssue({ code: 'custom', message: 'Cannot combine "none" with specific limitations.', path: ['categories'] })
    }
    if (value.categories.includes('none') && value.otherText) {
      ctx.addIssue({ code: 'custom', message: 'Remove additional details when selecting "none".', path: ['otherText'] })
    }
  }),
  preferredStyles: z.array(z.enum(styleIds)).max(styleIds.length),
  preferredTimes: z.array(z.enum(timeIds)).max(timeIds.length),
  preferredDays: z.array(z.number().int().refine((d) => dayIds.includes(d), 'Invalid day of week')).max(7),
  weeklyGoal: z.number().int().min(1).max(7),
  timezone: z.string().trim().min(1).max(64).refine(isValidIanaTimezone, 'Invalid IANA timezone'),
  locale: z.enum(localeIds),
  version: z.string().max(64).optional(),
})

export const skipOnboardingSchema = z.strictObject({
  version: z.string().max(64).optional(),
  currentStep: z.enum(ALL_PROGRESS_STEPS).optional(),
})

export const restartOnboardingSchema = z.strictObject({
  confirm: z.boolean().optional(),
})

export const checklistDismissSchema = z.strictObject({
  dismissed: z.literal(true).optional().default(true),
})

export const captureCodesSchema = z.strictObject({
  referralCode: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  giftCode: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
}).refine((v) => Boolean(v.referralCode || v.giftCode), {
  message: 'Provide a referralCode or giftCode.',
})
