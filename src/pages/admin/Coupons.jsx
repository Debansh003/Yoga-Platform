
import { useQuery } from '@tanstack/react-query'
import { Calendar, AlertCircle } from 'lucide-react'
import { api } from '../../lib/api'

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function StatusPill({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
        active
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-gray-100 text-gray-500 border border-gray-200'
      }`}
    >
      {active ? 'ACTIVE' : 'INACTIVE'}
    </span>
  )
}

export default function Coupons() {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-coupons-list'],
    queryFn: async () => {
      return api.get('/api/admin/coupons')
    },
  })

  const coupons = data?.coupons || []

  async function toggleCoupon(coupon) {
    if (!window.confirm(`${coupon.isActive ? 'Deactivate' : 'Activate'} "${coupon.code}"?`)) return
    try {
      await api.patch(`/api/admin/coupons/${coupon.id}`, { isActive: !coupon.isActive })
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }

  }

  async function createCoupon() {
    const raw = window.prompt('Enter coupon JSON (code, discountType, discountValue, perUserLimit, validFrom, validTo)')
    if (raw === null) return
    try {
      await api.post('/api/admin/coupons', JSON.parse(raw))
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }
  }

  return (
    <div className="space-y-6">

      {/* Original PageHeader */}
      <div className="space-y-2">
        <div className="text-xs text-gray-400">
          Admin / Coupons
        </div>

        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
          Coupons & Promo Codes
        </h1>

        <p className="text-sm text-gray-500 max-w-3xl">
          Manage promotional campaigns, discount percentages, per-user
          redemption limits, and plan restrictions.
        </p>
        <button type="button" onClick={createCoupon} className="rounded-xl bg-[#233D32] px-4 py-2 text-xs font-semibold text-white">Create Coupon</button>
      </div>

      {/* Error state */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
            <AlertCircle className="w-4 h-4" />
            Failed to load promo codes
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

      {/* Original coupons table */}
      <div className="bg-white border border-[#E9E2D0] rounded-2xl overflow-hidden shadow-sm">

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[950px]">

            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-gray-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Redemptions</th>
                <th className="py-3 px-4">Per-User Limit</th>
                <th className="py-3 px-4">Validity</th>
                <th className="py-3 px-4">Applicable Plans</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    Loading promo codes...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No promo codes found.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr
                    key={coupon.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                      <span className="px-2.5 py-1 rounded-lg bg-[#E9E2D0] text-[#47664A]">
                        {coupon.code}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-bold text-gray-900">
                      {coupon.discountType === 'PERCENT'
                        ? `${coupon.discountValue}% OFF`
                        : `₹${(coupon.discountValue / 100).toFixed(0)} OFF`}
                    </td>

                    <td className="py-3.5 px-4 font-medium text-gray-700">
                      {coupon.redemptionsCount}
                      {' '}
                      {coupon.maxRedemptions
                        ? `/ ${coupon.maxRedemptions}`
                        : '(Unlimited)'}
                    </td>

                    <td className="py-3.5 px-4 text-gray-600">
                      {coupon.perUserLimit} per user
                    </td>

                    <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />

                        <span>
                          {formatDate(coupon.validFrom)}
                          {coupon.validTo
                            ? ` to ${formatDate(coupon.validTo)}`
                            : ' onwards'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-gray-600">
                      {coupon.applicablePlans?.length > 0
                        ? coupon.applicablePlans.join(', ')
                        : 'All practice plans'}
                    </td>

                    <td className="py-3.5 px-4">
                      <button type="button" onClick={() => toggleCoupon(coupon)} title="Toggle coupon status">
                        <StatusPill active={coupon.isActive} />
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
