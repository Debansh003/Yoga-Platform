
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Search,
  Shield,
  UserCheck,
  User,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  Gift,
} from 'lucide-react'
import { api } from '../../lib/api'

const ROLES = {
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
}
const DEFAULT_GRANT_REASON = 'Complimentary access for project demonstration'
const GRANT_DURATIONS = [30, 90, 180, 365]

export default function Users() {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [updatingId, setUpdatingId] = useState(null)
  const [notification, setNotification] = useState(null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [detail, setDetail] = useState(null)
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [grantOpen, setGrantOpen] = useState(false)
  const [grantEmail, setGrantEmail] = useState('')
  const [searchedGrantEmail, setSearchedGrantEmail] = useState('')
  const [grantUser, setGrantUser] = useState(null)
  const [grantPlanId, setGrantPlanId] = useState('')
  const [grantDurationDays, setGrantDurationDays] = useState(30)
  const [grantReason, setGrantReason] = useState(DEFAULT_GRANT_REASON)
  const [granting, setGranting] = useState(false)

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-users', search, roleFilter, statusFilter, page, limit],
    queryFn: async () => {
      const params = new URLSearchParams({
        search: search.trim(),
        role: roleFilter,
        status: statusFilter,
        page: String(page),
        limit: String(limit),
      })
      return api.get(`/api/admin/users?${params.toString()}`)
    },
  })

  const grantUsersQuery = useQuery({
    queryKey: ['admin-membership-grant-users', searchedGrantEmail],
    enabled: grantOpen && Boolean(searchedGrantEmail),
    queryFn: () => {
      const params = new URLSearchParams({ search: searchedGrantEmail, status: 'ACTIVE', limit: '100' })
      return api.get(`/api/admin/users?${params.toString()}`)
    },
  })

  const grantPlansQuery = useQuery({
    queryKey: ['admin-membership-grant-plans'],
    enabled: grantOpen,
    queryFn: () => api.get('/api/admin/plans'),
  })

  const currentAdminEmail = data?.currentAdminEmail || ''

  const users = data?.users || []
  const exactGrantUsers = (grantUsersQuery.data?.users || []).filter(
    (user) => user.email?.toLowerCase() === searchedGrantEmail.toLowerCase()
  )
  const activeGrantPlans = (grantPlansQuery.data?.plans || []).filter((plan) => plan.isActive)
  const selectedGrantPlan = activeGrantPlans.find((plan) => plan.id === grantPlanId)
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 }

  function openGrantDialog(user = null) {
    setGrantUser(user)
    setGrantEmail(user?.email || '')
    setSearchedGrantEmail('')
    setGrantPlanId('')
    setGrantDurationDays(30)
    setGrantReason(DEFAULT_GRANT_REASON)
    setGrantOpen(true)
    setNotification(null)
  }

  async function submitMembershipGrant(event) {
    event.preventDefault()
    if (!grantUser || !selectedGrantPlan || granting) return

    try {
      setGranting(true)
      setNotification(null)
      const result = await api.post(`/api/admin/users/${grantUser.id}/membership`, {
        planId: grantPlanId,
        durationDays: grantDurationDays,
        reason: grantReason,
      })
      setGrantOpen(false)
      setNotification({
        type: 'success',
        text: `Granted ${result.subscription.plan.name} to ${result.user.email} for ${grantDurationDays} days.`,
      })
      await refetch()
    } catch (error) {
      setNotification({
        type: 'error',
        text: error.message || 'Unable to grant membership.',
      })
    } finally {
      setGranting(false)
    }
  }

  async function handleRoleChange(targetUser, newRole) {
    if (
      targetUser.email?.toLowerCase() === currentAdminEmail.toLowerCase() &&
      newRole !== ROLES.ADMIN
    ) {
      setNotification({
        type: 'error',
        text: 'Safety lock: You cannot demote your own active administrator account.',
      })
      return
    }

    try {
      setUpdatingId(targetUser.id)
      setNotification(null)

      await api.post('/api/admin/users/role', {
        targetUserId: targetUser.id,
        newRole,
      })

      setNotification({
        type: 'success',
        text: `Role for ${targetUser.email} updated to ${newRole} (logged to Audit Trail).`,
      })

      await refetch()
    } catch (error) {
      setNotification({
        type: 'error',
        text: error.message || 'Network or server error while updating role.',
      })
    } finally {
      setUpdatingId(null)
    }
  }

  async function openDetail(userId) {
    try {
      const result = await api.get(`/api/admin/users/${userId}`)
      setDetail(result.user)
    } catch (error) {
      setNotification({ type: 'error', text: error.message })
    }
  }

  async function setAccountStatus(user, nextStatus) {
    if (!window.confirm(`${nextStatus === 'DELETED' ? 'Deactivate' : 'Restore'} ${user.email}?`)) return
    try {
      await api.patch(`/api/admin/users/${user.id}/status`, { status: nextStatus })
      await refetch()
      if (nextStatus === 'ACTIVE') {
        const result = await api.get(`/api/admin/users/${user.id}`)
        setDetail(result.user)
      } else {
        setDetail(null)
      }
    } catch (error) {
      setNotification({ type: 'error', text: error.message })
    }
  }

  return (
    <div className="space-y-6">

      {/* Notification */}
      {notification && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-xs sm:text-sm flex items-center justify-between shadow-sm border ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>

          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-xs font-semibold uppercase hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white p-4 rounded-2xl border border-[#E9E2D0] shadow-sm">

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#292D2A]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />

          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-[#F8F7F2] border border-[#E9E2D0] focus:outline-none focus:border-[#6B8F71]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          {['ALL', ROLES.ADMIN, ROLES.INSTRUCTOR, ROLES.STUDENT].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setRoleFilter(role)
                setPage(1)
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                roleFilter === role
                  ? 'bg-[#233D32] text-white'
                  : 'bg-[#F8F7F2] text-[#292D2A]/70 hover:bg-[#E9E2D0]'
              }`}
            >
              {role === 'ALL' ? 'All Roles' : role}
            </button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value)
            setPage(1)
          }}
          className="rounded-xl border border-[#E9E2D0] bg-[#F8F7F2] px-3 py-1.5 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DELETED">Deleted</option>
        </select>
        <button
          type="button"
          onClick={() => openGrantDialog()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#233D32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#365744]"
        >
          <Gift className="h-4 w-4" />
          Grant membership
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="p-6 text-sm text-gray-500 bg-white rounded-2xl border border-[#E9E2D0]">
          Loading users...
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <p>{error.message}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="underline mt-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* Users table */}
      {!isLoading && !isError && (
        <div className="bg-white rounded-3xl border border-[#E9E2D0] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F7F2] border-b border-[#E9E2D0] text-[11px] font-semibold text-[#292D2A]/60 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Practitioner / User</th>
                  <th className="py-3.5 px-6">Assigned RBAC Role</th>
                  <th className="py-3.5 px-6">Change Role</th>
                  <th className="py-3.5 px-6 text-right">Registered On</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E9E2D0]/60">
                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 text-center text-xs text-[#292D2A]/60 italic"
                    >
                      No users matching criteria.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => {
                    const isCurrentAdmin =
                      user.email?.toLowerCase() ===
                      currentAdminEmail.toLowerCase()

                    const isUpdating = updatingId === user.id

                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-[#F4F7F4]/30 transition-colors"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#E9E2D0]/60 text-[#233D32] flex items-center justify-center font-bold text-xs uppercase shrink-0">
                              {user.name?.[0] || 'U'}
                            </div>

                            <div>
                              <p className="font-semibold text-[#233D32] flex items-center gap-1.5">
                                <span>{user.name || 'Unnamed'}</span>

                                {isCurrentAdmin && (
                                  <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-mono">
                                    You
                                  </span>
                                )}
                              </p>

                              <p className="text-xs text-[#292D2A]/60 font-mono">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full font-semibold ${
                              user.role === ROLES.ADMIN
                                ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                : user.role === ROLES.INSTRUCTOR
                                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                  : 'bg-gray-100 text-gray-800 border border-gray-200'
                            }`}
                          >
                            {user.role === ROLES.ADMIN && (
                              <Shield className="w-3 h-3" />
                            )}
                            {user.role === ROLES.INSTRUCTOR && (
                              <UserCheck className="w-3 h-3" />
                            )}
                            {user.role === ROLES.STUDENT && (
                              <User className="w-3 h-3" />
                            )}
                            {user.role}
                          </span>
                        </td>

                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => openDetail(user.id)} title="View user" className="rounded-lg border border-[#E9E2D0] p-2 text-gray-600">
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <select
                              value={user.role}
                              disabled={isUpdating}
                              onChange={(event) =>
                                handleRoleChange(user, event.target.value)
                              }
                              className="bg-[#F8F7F2] border border-[#E9E2D0] text-xs font-medium rounded-xl py-1.5 px-3 focus:outline-none focus:border-[#6B8F71] disabled:opacity-50"
                            >
                              <option value={ROLES.STUDENT}>
                                STUDENT (Standard)
                              </option>
                              <option value={ROLES.ADMIN}>
                                ADMIN (Superuser)
                              </option>
                            </select>

                            {isUpdating && (
                              <RefreshCw className="w-3.5 h-3.5 text-[#6B8F71] animate-spin" />
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-6 text-right font-mono text-xs text-[#292D2A]/60">
                          {user.createdAt
                            ? new Date(user.createdAt).toLocaleDateString(
                                'en-US',
                                { dateStyle: 'medium' }
                              )
                            : '—'}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!isLoading && !isError && (
        <div className="flex items-center justify-between rounded-xl border border-[#E9E2D0] bg-white px-4 py-3 text-xs">
          <span className="text-gray-500">
            {pagination.total} user{pagination.total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg border border-[#E9E2D0] px-3 py-1.5 disabled:opacity-50"
            >
              Previous
            </button>
            <span>Page {pagination.page} of {Math.max(1, pagination.totalPages)}</span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-[#E9E2D0] px-3 py-1.5 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E9E2D0] pb-4">
              <div><h2 className="font-serif text-xl font-bold text-[#233D32]">{detail.name}</h2><p className="text-xs text-gray-500">{detail.email}</p></div>
              <button type="button" onClick={() => setDetail(null)} className="rounded-lg border border-[#E9E2D0] px-3 py-1.5 text-sm">Close</button>
            </div>
            <div className="grid gap-4 py-5 sm:grid-cols-2 text-sm">
              <p><strong>Role:</strong> {detail.role}</p>
              <p><strong>Status:</strong> {detail.accountStatus}</p>
              <p><strong>Email verified:</strong> {detail.emailVerified ? 'Yes' : 'No'}</p>
              <p><strong>Timezone:</strong> {detail.timezone}</p>
              <p><strong>Locale:</strong> {detail.locale}</p>
              <p><strong>Instructor status:</strong> {detail.instructorProfile?.approvalStatus || 'Not applicable'}</p>
            </div>
            {detail.role !== 'ADMIN' && (
              <button type="button" onClick={() => setAccountStatus(detail, detail.accountStatus === 'ACTIVE' ? 'DELETED' : 'ACTIVE')} className="rounded-xl border border-[#E9E2D0] px-4 py-2 text-sm font-semibold">
                {detail.accountStatus === 'ACTIVE' ? 'Deactivate account' : 'Restore account'}
              </button>
            )}
          </div>
        </div>
      )}
      {grantOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="grant-membership-title">
          <form onSubmit={submitMembershipGrant} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E9E2D0] pb-4">
              <div>
                <h2 id="grant-membership-title" className="font-serif text-xl font-bold text-[#233D32]">Grant complimentary membership</h2>
                <p className="mt-1 text-xs text-gray-500">This creates a manual membership without processing a payment.</p>
              </div>
              <button type="button" onClick={() => setGrantOpen(false)} className="rounded-lg border border-[#E9E2D0] px-3 py-1.5 text-sm">Close</button>
            </div>

            <div className="space-y-4 py-5">
              {!grantUser ? (
                <>
                  <label htmlFor="grant-user-email" className="block text-sm font-medium text-[#233D32]">Find user by email</label>
                  <div className="flex gap-2">
                    <input
                      id="grant-user-email"
                      type="email"
                      required
                      value={grantEmail}
                      onChange={(event) => setGrantEmail(event.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-[#E9E2D0] bg-[#F8F7F2] px-3 py-2 text-sm"
                      placeholder="student@example.com"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setGrantUser(null)
                        setSearchedGrantEmail(grantEmail.trim())
                      }}
                      disabled={!grantEmail.trim()}
                      className="rounded-xl border border-[#E9E2D0] px-4 py-2 text-sm font-semibold disabled:opacity-50"
                    >
                      Search
                    </button>
                  </div>
                  {grantUsersQuery.isLoading && <p className="text-sm text-gray-500">Searching users…</p>}
                  {grantUsersQuery.isError && <p role="alert" className="text-sm text-red-700">{grantUsersQuery.error.message}</p>}
                  {grantUsersQuery.isSuccess && (
                    exactGrantUsers.length ? (
                      <div className="max-h-40 space-y-2 overflow-y-auto">
                        {exactGrantUsers.map((user) => (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => setGrantUser(user)}
                            className="flex w-full items-center justify-between rounded-xl border border-[#E9E2D0] p-3 text-left hover:bg-[#F4F7F4]"
                          >
                            <span className="text-sm font-semibold text-[#233D32]">{user.name || 'Unnamed'}</span>
                            <span className="text-xs text-gray-500">{user.email} · {user.role}</span>
                          </button>
                        ))}
                      </div>
                    ) : <p className="text-sm text-gray-500">No user found with that exact email address.</p>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-[#cbd8c8] bg-[#edf3e9] p-3">
                  <p className="text-xs font-semibold uppercase text-[#58765b]">Selected user</p>
                  <p className="mt-1 font-semibold text-[#233D32]">{grantUser.name || 'Unnamed'}</p>
                  <p className="text-sm text-gray-600">{grantUser.email} · {grantUser.role}</p>
                  <button type="button" onClick={() => setGrantUser(null)} className="mt-2 text-xs font-semibold text-[#47634a] underline">Choose a different user</button>
                </div>
              )}

              <label className="block text-sm font-medium text-[#233D32]">
                Active membership plan
                <select
                  required
                  value={grantPlanId}
                  onChange={(event) => setGrantPlanId(event.target.value)}
                  disabled={!grantUser || grantPlansQuery.isLoading}
                  className="mt-1 w-full rounded-xl border border-[#E9E2D0] bg-[#F8F7F2] px-3 py-2 text-sm disabled:opacity-60"
                >
                  <option value="">Select a plan</option>
                  {activeGrantPlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>{plan.name} · {plan.type.replaceAll('_', ' ').toLowerCase()}</option>
                  ))}
                </select>
              </label>
              {grantPlansQuery.isError && <p role="alert" className="text-sm text-red-700">{grantPlansQuery.error.message}</p>}
              {!grantPlansQuery.isLoading && !grantPlansQuery.isError && activeGrantPlans.length === 0 && (
                <p className="text-sm text-amber-700">There are no active plans available to grant.</p>
              )}

              <label className="block text-sm font-medium text-[#233D32]">
                Access duration
                <select
                  value={grantDurationDays}
                  onChange={(event) => setGrantDurationDays(Number(event.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E9E2D0] bg-[#F8F7F2] px-3 py-2 text-sm"
                >
                  {GRANT_DURATIONS.map((days) => <option key={days} value={days}>{days} days</option>)}
                </select>
              </label>

              <label className="block text-sm font-medium text-[#233D32]">
                Grant reason
                <textarea
                  value={grantReason}
                  onChange={(event) => setGrantReason(event.target.value)}
                  maxLength={500}
                  rows={3}
                  required
                  className="mt-1 w-full rounded-xl border border-[#E9E2D0] bg-[#F8F7F2] px-3 py-2 text-sm"
                />
              </label>

              <div className="rounded-xl border border-[#E9E2D0] p-3 text-sm">
                <p className="text-xs font-semibold uppercase text-gray-500">Review before confirming</p>
                <p className="mt-1"><strong>User:</strong> {grantUser?.email || 'Select a user'}</p>
                <p><strong>Plan:</strong> {selectedGrantPlan?.name || 'Select a plan'}</p>
                <p><strong>Duration:</strong> {grantDurationDays} days</p>
                <p><strong>Reason:</strong> {grantReason.trim() || 'Enter a reason'}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E9E2D0] pt-4">
              <button type="button" onClick={() => setGrantOpen(false)} className="rounded-xl border border-[#E9E2D0] px-4 py-2 text-sm font-semibold">Cancel</button>
              <button
                type="submit"
                disabled={!grantUser || !selectedGrantPlan || !grantReason.trim() || granting || grantReason.trim().length > 500}
                className="rounded-xl bg-[#233D32] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {granting ? 'Granting…' : 'Confirm grant'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
