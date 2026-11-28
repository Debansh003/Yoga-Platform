
import { useQuery } from '@tanstack/react-query'
import { Users, ShoppingBag, AlertCircle } from 'lucide-react'
import { api } from '../../lib/api'

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function StatusPill({ active }) {
  return (
    <span
      className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide ${
        active
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-gray-100 text-gray-500 border border-gray-200'
      }`}
    >
      {active ? 'ACTIVE' : 'ARCHIVED'}
    </span>
  )
}

export default function Plans() {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-plans-list'],
    queryFn: async () => {
      return api.get('/api/admin/plans')
    },
  })

  const plans = data?.plans || []

  async function togglePlan(plan) {
    if (!window.confirm(`${plan.isActive ? 'Archive' : 'Activate'} "${plan.name}"?`)) return
    try {
      await api.patch(`/api/admin/plans/${plan.id}`, { isActive: !plan.isActive })
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }

  }

  async function createPlan() {
    const raw = window.prompt('Enter plan JSON (slug, name, type, interval, priceInr, features)')
    if (raw === null) return
    try {
      await api.post('/api/admin/plans', JSON.parse(raw))
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }
  }

  return (
    <div className="space-y-6">

      {/* Original page heading */}
      <div className="space-y-2">
        <div className="text-xs text-gray-400">
          Admin / Plans
        </div>

        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
          Plans & Practice Tiers
        </h1>

        <p className="text-sm text-gray-500 max-w-3xl">
          Single source of truth for platform pricing, practice commitments,
          session credit limits, and subscription intervals.
        </p>
        <button type="button" onClick={createPlan} className="rounded-xl bg-[#233D32] px-4 py-2 text-xs font-semibold text-white">Create Plan</button>
      </div>

      {/* Error state */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
            <AlertCircle className="w-4 h-4" />
            Failed to load plans
          </div>

          <p className="text-xs text-red-600 mt-2">
            {error?.message}
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs font-semibold text-red-700 underline mt-3"
          >
            Try again
          </button>
        </div>
      )}

      {/* Original plans table */}
      <div className="bg-white border border-[#E9E2D0] rounded-2xl overflow-hidden shadow-sm">

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[1050px]">

            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-gray-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Plan Name</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Interval</th>
                <th className="py-3 px-4">Price (INR)</th>
                <th className="py-3 px-4">Credits</th>
                <th className="py-3 px-4">Subscribers</th>
                <th className="py-3 px-4">Purchases</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {isLoading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-gray-400"
                  >
                    Loading practice tiers...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-gray-400"
                  >
                    Unable to display plans.
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-gray-400"
                  >
                    No practice tiers found.
                  </td>
                </tr>
              ) : (
                plans.map((plan) => (
                  <tr
                    key={plan.id}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-gray-900">
                      {plan.name}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-400">
                      {plan.slug}
                    </td>

                    <td className="py-3.5 px-4 uppercase text-[10px] font-semibold text-gray-500">
                      {plan.type}
                    </td>

                    <td className="py-3.5 px-4 capitalize font-medium text-gray-700">
                      {plan.interval === 'NONE'
                        ? 'One-time'
                        : plan.interval?.toLowerCase() || '—'}
                    </td>

                    <td className="py-3.5 px-4 font-bold text-[#47664A]">
                      {plan.priceInr === 0
                        ? 'Free'
                        : formatCurrency(plan.priceInr / 100)}
                    </td>

                    <td className="py-3.5 px-4 font-medium text-gray-700">
                      {plan.credits === null
                        ? 'Unlimited'
                        : `${plan.credits} classes`}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 font-semibold text-gray-900">
                        <Users className="w-3.5 h-3.5 text-gray-400" />
                        {plan.activeSubscribers}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 font-semibold text-gray-900">
                        <ShoppingBag className="w-3.5 h-3.5 text-gray-400" />
                        {plan.totalPurchases}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <button type="button" onClick={() => togglePlan(plan)} title="Toggle plan status">
                        <StatusPill active={plan.isActive} />
                      </button>
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
