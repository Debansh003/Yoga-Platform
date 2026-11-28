
import { useState } from 'react'
import {
  Search,
  Shield,
  UserCheck,
  User,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { api } from '../../../lib/api'

const ROLES = {
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
}

export function UserRoleManager({
  initialUsers,
  currentAdminEmail,
}) {
  const [users, setUsers] = useState(initialUsers)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [updatingId, setUpdatingId] = useState(null)
  const [notification, setNotification] = useState(null)

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      (user.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (user.email || '').toLowerCase().includes(search.toLowerCase())

    const matchesRole =
      roleFilter === 'ALL' || user.role === roleFilter

    return matchesSearch && matchesRole
  })

  const handleRoleChange = async (
    targetUserId,
    targetEmail,
    newRole
  ) => {
    // Preserve the original self-demotion safety check.
    if (
      targetEmail.toLowerCase() === currentAdminEmail.toLowerCase() &&
      newRole !== ROLES.ADMIN
    ) {
      setNotification({
        type: 'error',
        text: 'Safety lock: You cannot demote your own active administrator account.',
      })

      return
    }

    try {
      setUpdatingId(targetUserId)
      setNotification(null)

      try {
        await api.post('/api/admin/users/role', {
          targetUserId,
          newRole,
        })
      } catch (error) {
        setNotification({
          type: 'error',
          text: error.message || 'Failed to update role.',
        })

        return
      }

      // Update local state after successful server response.
      setUsers((previousUsers) =>
        previousUsers.map((user) =>
          user.id === targetUserId
            ? { ...user, role: newRole }
            : user
        )
      )

      setNotification({
        type: 'success',
        text: `Role for ${targetEmail} updated to ${newRole} (Logged to Audit Trail).`,
      })
    } catch {
      setNotification({
        type: 'error',
        text: 'Network or server error while updating role.',
      })
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-6">

      {/* Toast notification */}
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
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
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
            onChange={(event) => setSearch(event.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-[#F8F7F2] border border-[#E9E2D0] focus:outline-none focus:border-[#6B8F71] transition-colors"
          />
        </div>

        {/* Role filter tabs */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          {[
            'ALL',
            ROLES.ADMIN,
            ROLES.INSTRUCTOR,
            ROLES.STUDENT,
          ].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                roleFilter === role
                  ? 'bg-[#233D32] text-white'
                  : 'bg-[#F8F7F2] text-[#292D2A]/70 hover:bg-[#E9E2D0]'
              }`}
            >
              {role === 'ALL' ? 'All Roles' : role}
            </button>
          ))}
        </div>
      </div>

      {/* Users table */}
      <div className="bg-white rounded-3xl border border-[#E9E2D0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">

            <thead className="bg-[#F8F7F2] border-b border-[#E9E2D0] text-[11px] font-semibold text-[#292D2A]/60 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6">
                  Practitioner / User
                </th>

                <th className="py-3.5 px-6">
                  Assigned RBAC Role
                </th>

                <th className="py-3.5 px-6">
                  Change Role
                </th>

                <th className="py-3.5 px-6 text-right">
                  Registered On
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E9E2D0]/60">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-12 text-center text-xs text-[#292D2A]/60 italic"
                  >
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isCurrentAdmin =
                    user.email.toLowerCase() ===
                    currentAdminEmail.toLowerCase()

                  const isUpdating = updatingId === user.id

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-[#F4F7F4]/30 transition-colors"
                    >
                      {/* Name and email */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#E9E2D0]/60 text-[#233D32] flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {user.name ? user.name[0] : 'U'}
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

                      {/* Current role */}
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
                            <Shield className="w-3 h-3 text-purple-600" />
                          )}

                          {user.role === ROLES.INSTRUCTOR && (
                            <UserCheck className="w-3 h-3 text-blue-600" />
                          )}

                          {user.role === ROLES.STUDENT && (
                            <User className="w-3 h-3 text-gray-500" />
                          )}

                          <span>{user.role}</span>
                        </span>
                      </td>

                      {/* Role selector */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <select
                            value={user.role}
                            disabled={isUpdating}
                            onChange={(event) =>
                              handleRoleChange(
                                user.id,
                                user.email,
                                event.target.value
                              )
                            }
                            className="bg-[#F8F7F2] border border-[#E9E2D0] text-xs font-medium rounded-xl py-1.5 px-3 focus:outline-none focus:border-[#6B8F71] transition-colors cursor-pointer disabled:opacity-50"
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

                      {/* Registration date */}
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
    </div>
  )
}
