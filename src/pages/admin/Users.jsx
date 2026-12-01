import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Gift,
  RefreshCw,
  Search,
  Shield,
  User,
  UserCheck,
  Users as UsersIcon,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  ConfirmDialog,
  Field,
  FilterTabs,
  LoadState,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
} from './components/AdminUI'
import {
  formatAdminDate,
  reportMembershipActionFailure,
  reportMembershipRefreshFailure,
  runMembershipMutation,
} from './components/adminUtils'

const ROLES = {
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
}
const DEFAULT_GRANT_REASON = 'Complimentary access for project demonstration'
const GRANT_DURATIONS = [30, 90, 180, 365]

export default function Users() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [updatingId, setUpdatingId] = useState(null)
  const [notification, setNotification] = useState(null)
  const [detail, setDetail] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)
  const [statusUpdating, setStatusUpdating] = useState(false)
  const [page, setPage] = useState(1)
  const [limit] = useState(20)

  const [grantOpen, setGrantOpen] = useState(false)
  const [membershipMode, setMembershipMode] = useState('GRANT')
  const [grantEmail, setGrantEmail] = useState('')
  const [searchedGrantEmail, setSearchedGrantEmail] = useState('')
  const [grantUser, setGrantUser] = useState(null)
  const [grantPlanId, setGrantPlanId] = useState('')
  const [grantDurationDays, setGrantDurationDays] = useState(30)
  const [grantReason, setGrantReason] = useState(DEFAULT_GRANT_REASON)
  const [granting, setGranting] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [revoking, setRevoking] = useState(false)
  const [membershipRefreshPending, setMembershipRefreshPending] = useState(false)

  const { data, isLoading, isError, error, refetch } = useQuery({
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
    queryKey: ['admin-membership-grant-users', membershipMode, searchedGrantEmail],
    enabled: grantOpen && Boolean(searchedGrantEmail),
    queryFn: () => {
      const params = new URLSearchParams({
        search: searchedGrantEmail,
        status: 'ACTIVE',
        limit: '100',
        ...(membershipMode === 'REVOKE' ? { role: 'STUDENT' } : {}),
      })
      return api.get(`/api/admin/users?${params.toString()}`)
    },
  })

  const studentMembershipsQuery = useQuery({
    queryKey: ['admin-student-memberships', grantUser?.id],
    enabled: grantOpen && membershipMode === 'REVOKE' && Boolean(grantUser?.id),
    queryFn: () => api.get(`/api/admin/users/${grantUser.id}/memberships`),
  })
  const studentMemberships = studentMembershipsQuery.data?.memberships || []
  const hasRevocableMembership = studentMemberships.some((membership) => membership.eligibleForRevocation)

  const grantPlansQuery = useQuery({
    queryKey: ['admin-membership-grant-plans'],
    enabled: grantOpen,
    queryFn: () => api.get('/api/admin/plans'),
  })

  const currentAdminEmail = data?.currentAdminEmail || ''
  const users = data?.users || []
  const exactGrantUsers = (grantUsersQuery.data?.users || []).filter(
    (user) => user.email?.toLowerCase() === searchedGrantEmail.toLowerCase(),
  )
  const activeGrantPlans = (grantPlansQuery.data?.plans || []).filter((plan) => plan.isActive)
  const selectedGrantPlan = activeGrantPlans.find((plan) => plan.id === grantPlanId)
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 }

  function openGrantDialog(user = null) {
    setMembershipMode('GRANT')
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
    if (membershipMode !== 'GRANT') return
    if (!grantUser || !selectedGrantPlan || granting) return

    try {
      setGranting(true)
      setNotification(null)
      await runMembershipMutation({
        mutate: () => api.post(`/api/admin/users/${grantUser.id}/membership`, {
          planId: grantPlanId,
          durationDays: grantDurationDays,
          reason: grantReason,
        }),
        refresh: () => Promise.all([refetch(), studentMembershipsQuery.refetch()]),
        onSuccess: (result) => {
          setGrantOpen(false)
          const planName = result?.subscription?.plan?.name || selectedGrantPlan?.name || 'membership'
          const email = result?.user?.email || grantUser?.email || 'the selected student'
          const message = `Granted ${planName} to ${email} for ${grantDurationDays} days.`
          setNotification({ type: 'success', text: message })
          toast.success('Membership granted', message)
        },
        onMutationFailure: (error) => {
          reportMembershipActionFailure(error, 'grant', setNotification, toast)
        },
        onRefreshFailure: (error) => {
          reportMembershipRefreshFailure('grant', error, setNotification, toast)
        },
      })
    } finally {
      setGranting(false)
    }
  }

  async function confirmMembershipRevocation() {
    if (!grantUser || !revokeTarget || revoking) return
    if (!revokeReason.trim() || revokeReason.trim().length > 500) {
      toast.error('Reason required', 'Enter a revocation reason of up to 500 characters.')
      return
    }
    try {
      setRevoking(true)
      setNotification(null)
      setMembershipRefreshPending(false)
      await runMembershipMutation({
        mutate: () => api.post(
          `/api/admin/users/${grantUser.id}/memberships/${revokeTarget.id}/revoke`,
          { reason: revokeReason },
        ),
        refresh: () => Promise.all([studentMembershipsQuery.refetch(), refetch()]),
        onSuccess: (result) => {
          setRevokeTarget(null)
          setRevokeReason('')
          setMembershipRefreshPending(true)
          const planName = result?.subscription?.plan?.name || revokeTarget?.plan?.name || 'membership'
          const email = result?.user?.email || grantUser?.email || 'the selected student'
          toast.success('Membership revoked', `${planName} access was removed for ${email}.`)
        },
        onMutationFailure: (error) => {
          setRevokeTarget(null)
          reportMembershipActionFailure(error, 'revoke', setNotification, toast)
        },
        onRefreshSuccess: () => setMembershipRefreshPending(false),
        onRefreshFailure: (error) => {
          setMembershipRefreshPending(false)
          reportMembershipRefreshFailure('revoke', error, setNotification, toast)
        },
      })
    } finally {
      setRevoking(false)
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
      const msg = `Role for ${targetUser.email} updated to ${newRole} (logged to Audit Trail).`
      setNotification({ type: 'success', text: msg })
      toast.success('Role updated', `${targetUser.email} → ${newRole}`)
      await refetch()
    } catch (err) {
      setNotification({
        type: 'error',
        text: err.message || 'Network or server error while updating role.',
      })
    } finally {
      setUpdatingId(null)
    }
  }

  async function openDetail(userId) {
    try {
      const result = await api.get(`/api/admin/users/${userId}`)
      setDetail(result.user)
    } catch (err) {
      setNotification({ type: 'error', text: err.message })
    }
  }

  async function confirmStatusChange() {
    if (!statusTarget) return
    const { user, nextStatus } = statusTarget
    try {
      setStatusUpdating(true)
      await api.patch(`/api/admin/users/${user.id}/status`, { status: nextStatus })
      await refetch()
      toast.success(
        nextStatus === 'DELETED' ? 'Account deactivated' : 'Account restored',
        user.email,
      )
      if (nextStatus === 'ACTIVE') {
        const result = await api.get(`/api/admin/users/${user.id}`)
        setDetail(result.user)
      } else {
        setDetail(null)
      }
      setStatusTarget(null)
    } catch (err) {
      setNotification({ type: 'error', text: err.message })
      setStatusTarget(null)
    } finally {
      setStatusUpdating(false)
    }
  }

  return (
    <Page
      eyebrow="PEOPLE & GOVERNANCE"
      title="Users & Memberships"
      description="Search platform accounts, govern RBAC roles, inspect profiles, and manage complimentary access."
      icon={UsersIcon}
      actions={
        <Button onClick={() => openGrantDialog()}>
          <Gift size={16} />
          Grant Membership
        </Button>
      }
    >
      {notification && (
        <Notice
          type={notification.type}
          onClose={() => setNotification(null)}
        >
          {notification.text}
        </Notice>
      )}

      <Panel
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={15}
                className="text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                aria-label="Search users"
                placeholder="Search by name or email…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                className="w-full h-10 pl-10 pr-4 rounded-xl text-xs sm:text-sm bg-canvas/70 border border-border-subtle text-text placeholder:text-text-subtle focus:outline-none focus:border-primary"
              />
            </div>

            <FilterTabs
              value={roleFilter}
              onChange={(role) => {
                setRoleFilter(role)
                setPage(1)
              }}
              options={[
                { value: 'ALL', label: 'All Roles' },
                { value: ROLES.ADMIN, label: 'Admin', icon: Shield },
                { value: ROLES.INSTRUCTOR, label: 'Instructor', icon: UserCheck },
                { value: ROLES.STUDENT, label: 'Student', icon: User },
              ]}
            />

            <select
              aria-label="Account status filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              className="h-10 rounded-xl border border-border-subtle bg-canvas/70 px-3 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DELETED">Deleted</option>
            </select>
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && users.length === 0}
          emptyText="No users match the selected filters."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && users.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-sm min-w-[780px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] font-semibold text-text-subtle uppercase tracking-wider">
                  <th className="py-3 px-6">Practitioner / User</th>
                  <th className="py-3 px-4">RBAC Role</th>
                  <th className="py-3 px-4">Actions &amp; Role Control</th>
                  <th className="py-3 px-6 text-right">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {users.map((user) => {
                  const isCurrentAdmin =
                    user.email?.toLowerCase() === currentAdminEmail.toLowerCase()
                  const isUpdating = updatingId === user.id
                  const roleBadgeClass =
                    user.role === ROLES.ADMIN
                      ? 'bg-amber-tint text-amber border-amber/25'
                      : user.role === ROLES.INSTRUCTOR
                        ? 'bg-teal-tint text-teal border-teal/25'
                        : 'bg-elevated text-muted border-border'

                  return (
                    <tr key={user.id} className="hover:bg-elevated/50 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary-tint text-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {user.name?.[0] || 'U'}
                          </div>
                          <div>
                            <p className="font-semibold text-text flex items-center gap-1.5">
                              <span>{user.name || 'Unnamed'}</span>
                              {isCurrentAdmin && (
                                <span className="text-[10px] bg-primary-tint text-primary px-1.5 py-0.5 rounded font-mono font-bold">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-muted font-mono">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full font-semibold border ${roleBadgeClass}`}
                        >
                          {user.role === ROLES.ADMIN && <Shield className="w-3 h-3" />}
                          {user.role === ROLES.INSTRUCTOR && <UserCheck className="w-3 h-3" />}
                          {user.role === ROLES.STUDENT && <User className="w-3 h-3" />}
                          {user.role}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => openDetail(user.id)}
                            title="Inspect user profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Inspect
                          </Button>
                          <Button
                            type="button"
                            variant="tint"
                            size="sm"
                            onClick={() => openGrantDialog(user)}
                            title="Grant complimentary membership"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            Grant
                          </Button>
                          <select
                            aria-label={`Change role for ${user.email}`}
                            value={user.role}
                            disabled={isUpdating}
                            onChange={(event) => handleRoleChange(user, event.target.value)}
                            className="h-8 bg-canvas border border-border-subtle text-xs font-medium text-text rounded-xl px-2.5 focus:outline-none focus:border-primary disabled:opacity-50"
                          >
                            <option value={ROLES.STUDENT}>STUDENT</option>
                            <option value={ROLES.ADMIN}>ADMIN</option>
                          </select>
                          {isUpdating && <RefreshCw className="w-3.5 h-3.5 text-primary animate-spin" />}
                        </div>
                      </td>

                      <td className="py-3.5 px-6 text-right font-mono text-xs text-muted">
                        {formatAdminDate(user.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border-hairline text-xs text-muted">
            <span>
              <strong className="text-text">{pagination.total}</strong> total account
              {pagination.total === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft size={14} /> Previous
              </Button>
              <span className="font-semibold text-text px-2">
                Page {pagination.page} of {Math.max(1, pagination.totalPages)}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {/* User Detail Modal */}
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name || 'User Details'}
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-hairline">
              <p className="text-xs font-mono text-muted">{detail.email}</p>
              <StatusBadge status={detail.accountStatus} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-border-hairline bg-canvas p-3">
                <p className="text-text-subtle uppercase font-semibold">Role</p>
                <p className="mt-1 font-semibold text-text">{detail.role}</p>
              </div>
              <div className="rounded-xl border border-border-hairline bg-canvas p-3">
                <p className="text-text-subtle uppercase font-semibold">Email Verified</p>
                <p className="mt-1 font-semibold text-text">{detail.emailVerified ? 'Yes' : 'No'}</p>
              </div>
              <div className="rounded-xl border border-border-hairline bg-canvas p-3">
                <p className="text-text-subtle uppercase font-semibold">Timezone / Locale</p>
                <p className="mt-1 font-semibold text-text">
                  {detail.timezone || 'UTC'} · {detail.locale || 'en'}
                </p>
              </div>
              <div className="rounded-xl border border-border-hairline bg-canvas p-3">
                <p className="text-text-subtle uppercase font-semibold">Instructor Status</p>
                <p className="mt-1 font-semibold text-text">
                  {detail.instructorProfile?.approvalStatus || 'Not applicable'}
                </p>
              </div>
            </div>
            {detail.role !== 'ADMIN' && (
              <div className="flex justify-end pt-2 border-t border-border-hairline">
                <Button
                  type="button"
                  variant={detail.accountStatus === 'ACTIVE' ? 'danger' : 'primary'}
                  size="sm"
                  onClick={() =>
                    setStatusTarget({
                      user: detail,
                      nextStatus: detail.accountStatus === 'ACTIVE' ? 'DELETED' : 'ACTIVE',
                    })
                  }
                >
                  {detail.accountStatus === 'ACTIVE' ? 'Deactivate Account' : 'Restore Account'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={confirmStatusChange}
        title={
          statusTarget?.nextStatus === 'DELETED' ? 'Deactivate user account?' : 'Restore user account?'
        }
        description={`Confirm account status update for ${statusTarget?.user?.email}. This action is recorded in the Security Audit Ledger.`}
        confirmLabel={statusTarget?.nextStatus === 'DELETED' ? 'Deactivate' : 'Restore'}
        variant={statusTarget?.nextStatus === 'DELETED' ? 'danger' : 'primary'}
        loading={statusUpdating}
      />

      {/* Grant Complimentary Membership Modal */}
      <Modal
        isOpen={grantOpen}
        onClose={() => setGrantOpen(false)}
        title={membershipMode === 'GRANT' ? 'Grant Complimentary Membership' : 'Membership Management'}
      >
        <form onSubmit={submitMembershipGrant} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl border border-border-hairline bg-canvas p-1">
            {[
              ['GRANT', 'Grant Membership'],
              ['REVOKE', 'Revoke Membership'],
            ].map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={membershipMode === mode}
                onClick={() => {
                  setMembershipMode(mode)
                  setGrantUser(null)
                  setGrantEmail('')
                  setSearchedGrantEmail('')
                  setGrantPlanId('')
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${membershipMode === mode ? 'bg-primary text-white shadow-sm' : 'text-muted hover:text-text'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {membershipMode === 'GRANT' && (
            <p className="text-xs text-muted">
              Activates a manual subscription for a practitioner without charging Razorpay.
            </p>
          )}
          {membershipMode === 'REVOKE' && (
            <p className="text-xs text-muted">
              Select an active student membership to revoke. The subscription and payment history are retained.
            </p>
          )}

          {!grantUser ? (
            <div className="space-y-2.5">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <Field
                    label="Find user by exact email"
                    type="email"
                    required
                    value={grantEmail}
                    onChange={(event) => setGrantEmail(event.target.value)}
                    placeholder="student@example.com"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!grantEmail.trim()}
                  onClick={() => {
                    setGrantUser(null)
                    setSearchedGrantEmail(grantEmail.trim())
                  }}
                >
                  <Search size={14} /> Search
                </Button>
              </div>
              {grantUsersQuery.isLoading && <p className="text-xs text-muted">Searching users…</p>}
              {grantUsersQuery.isError && <Notice error={grantUsersQuery.error.message} />}
              {grantUsersQuery.isSuccess &&
                (exactGrantUsers.length ? (
                  <div className="max-h-36 space-y-2 overflow-y-auto">
                    {exactGrantUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => setGrantUser(user)}
                        className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-canvas p-3 text-left hover:border-primary transition-colors cursor-pointer"
                      >
                        <span className="text-sm font-semibold text-text">
                          {user.name || 'Unnamed'}
                        </span>
                        <span className="text-xs text-muted">
                          {user.email} · {user.role}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted">No user found with that exact email address.</p>
                ))}
            </div>
          ) : (
            <div className="rounded-xl border border-primary/30 bg-primary-tint/50 p-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  Selected User
                </p>
                <p className="font-semibold text-sm text-text">{grantUser.name || 'Unnamed'}</p>
                <p className="text-xs text-muted">
                  {grantUser.email} · {grantUser.role}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setGrantUser(null)}>
                Change
              </Button>
            </div>
          )}

          {membershipMode === 'GRANT' && <SelectField
            label="Active membership plan"
            required
            value={grantPlanId}
            onChange={(event) => setGrantPlanId(event.target.value)}
            disabled={!grantUser || grantPlansQuery.isLoading}
          >
            <option value="">Select a plan</option>
            {activeGrantPlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} · {plan.type.replaceAll('_', ' ').toLowerCase()}
              </option>
            ))}
          </SelectField>}

          {membershipMode === 'GRANT' && <SelectField
            label="Access duration"
            value={grantDurationDays}
            onChange={(event) => setGrantDurationDays(Number(event.target.value))}
          >
            {GRANT_DURATIONS.map((days) => (
              <option key={days} value={days}>
                {days} days
              </option>
            ))}
          </SelectField>}

          {membershipMode === 'GRANT' && <TextAreaField
            label="Audit grant reason"
            value={grantReason}
            onChange={(event) => setGrantReason(event.target.value)}
            maxLength={500}
            rows={2}
            required
          />}

          {membershipMode === 'REVOKE' && grantUser && (
            <div className="space-y-3">
              {studentMembershipsQuery.isLoading && <p className="text-xs text-muted">Loading memberships…</p>}
              {!studentMembershipsQuery.isLoading && (membershipRefreshPending ||
                (studentMembershipsQuery.isFetching && studentMembershipsQuery.isSuccess)) && (
                <p className="text-xs text-muted">Refreshing memberships…</p>
              )}
              {studentMembershipsQuery.isError && (
                <div className="space-y-2">
                  <Notice type="error">{studentMembershipsQuery.error.message || 'Unable to retrieve student memberships.'}</Notice>
                  <Button type="button" variant="secondary" size="sm" onClick={() => studentMembershipsQuery.refetch()}>
                    <RefreshCw size={14} /> Retry membership lookup
                  </Button>
                </div>
              )}
              {studentMembershipsQuery.isSuccess && !studentMembershipsQuery.isFetching && !membershipRefreshPending && (
                <>
                  {studentMemberships.length === 0 ? (
                    <p className="rounded-xl border border-border-hairline bg-canvas p-3 text-xs text-muted">
                      This student has no membership records.
                    </p>
                  ) : (
                    <>
                      {!hasRevocableMembership && (
                        <p className="rounded-xl border border-border-hairline bg-canvas p-3 text-xs text-muted">
                          This student has no active memberships available for revocation. Expired and cancelled records are shown below for history.
                        </p>
                      )}
                      <div className="max-h-56 space-y-2 overflow-y-auto">
                      {studentMemberships.map((membership) => (
                        <div key={membership.id} className="rounded-xl border border-border-subtle bg-canvas p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-text">{membership.plan.name}</p>
                              <p className="mt-1 text-xs text-muted">
                                {membership.status} · Starts {formatAdminDate(membership.currentPeriodStart)} · Ends {formatAdminDate(membership.currentPeriodEnd)}
                              </p>
                            </div>
                            {membership.eligibleForRevocation ? (
                              <Button type="button" variant="danger" size="sm" onClick={() => {
                                setRevokeReason('')
                                setRevokeTarget(membership)
                              }}>
                                Revoke
                              </Button>
                            ) : (
                              <StatusBadge status={membership.status} />
                            )}
                          </div>
                        </div>
                      ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {membershipMode === 'GRANT' && <div className="rounded-xl border border-border-hairline bg-canvas p-3 text-xs space-y-1">
            <p className="font-bold uppercase tracking-wider text-text-subtle">Review</p>
            <p>
              <strong>User:</strong> {grantUser?.email || '—'}
            </p>
            <p>
              <strong>Plan:</strong> {selectedGrantPlan?.name || '—'}
            </p>
            <p>
              <strong>Duration:</strong> {grantDurationDays} days
            </p>
          </div>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGrantOpen(false)}>
              Cancel
            </Button>
            {membershipMode === 'GRANT' && <Button
              type="submit"
              loading={granting}
              disabled={
                !grantUser ||
                !selectedGrantPlan ||
                !grantReason.trim() ||
                grantReason.trim().length > 500
              }
            >
              Confirm Grant
            </Button>}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(revokeTarget)}
        onClose={() => !revoking && setRevokeTarget(null)}
        onConfirm={confirmMembershipRevocation}
        title="Revoke this membership?"
        description={`This will immediately remove ${revokeTarget?.plan?.name || 'this plan'} access for ${grantUser?.email || 'the selected student'}. Historical subscription and payment records will remain.`}
        confirmLabel="Confirm Revocation"
        loading={revoking}
      >
        <TextAreaField
          label="Audit revocation reason"
          value={revokeReason}
          onChange={(event) => setRevokeReason(event.target.value)}
          maxLength={500}
          rows={2}
          required
        />
      </ConfirmDialog>
    </Page>
  )
}
