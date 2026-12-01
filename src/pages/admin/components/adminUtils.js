export function formatInr(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return 'Unavailable'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount))
}

export function formatPaise(paise) {
  if (paise === null || paise === undefined || Number.isNaN(Number(paise))) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(paise) / 100)
}

export function formatAdminDate(value, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return withTime
    ? date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function slugifyText(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function reportMembershipActionFailure(error, action, setNotification, toast) {
  const message = error?.message || `Unable to ${action} membership.`
  setNotification({ type: 'error', text: message })
  const pastTense = action === 'grant' ? 'granted' : 'revoked'
  toast.error(`Membership not ${pastTense}`, message)
  return message
}

export function reportMembershipRefreshFailure(action, error, setNotification, toast) {
  const pastTense = action === 'grant' ? 'granted' : 'revoked'
  const message = `Membership was ${pastTense}, but the displayed data could not be refreshed. Refresh the page to see the current state.`
  setNotification({ type: 'warning', text: message })
  toast.info(`Membership ${pastTense}; refresh needed`, error?.message || message)
  return message
}

export async function runMembershipMutation({
  mutate,
  refresh,
  onSuccess,
  onMutationFailure,
  onRefreshSuccess,
  onRefreshFailure,
}) {
  let response
  try {
    response = await mutate()
  } catch (error) {
    await onMutationFailure(error)
    return 'mutation-failed'
  }

  onSuccess(response)

  try {
    const refreshResults = await refresh()
    const failedRefresh = (Array.isArray(refreshResults) ? refreshResults : [refreshResults])
      .find((result) => result?.isError)
    if (failedRefresh) {
      throw failedRefresh.error || new Error('The refresh request failed.')
    }
    onRefreshSuccess?.()
    return 'succeeded'
  } catch (error) {
    onRefreshFailure(error)
    return 'refresh-failed'
  }
}
