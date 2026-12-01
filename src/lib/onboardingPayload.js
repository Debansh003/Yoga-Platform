export function buildOnboardingSubmissionPayload(answers) {
  return {
    experienceLevel: answers.experienceLevel,
    goals: answers.goals,
    limitations: {
      categories: answers.limitations?.categories || [],
      otherText: answers.limitations?.otherText || '',
    },
    preferredStyles: answers.preferredStyles,
    preferredTimes: answers.preferredTimes,
    preferredDays: answers.preferredDays,
    weeklyGoal: answers.weeklyGoal,
    timezone: answers.timezone,
    locale: answers.locale,
  }
}
