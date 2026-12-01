import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Percent,
  Plus,
  Search,
  Sparkles,
  Tag,
  Ticket,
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
  Metric,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
} from './components/AdminUI'
import { formatAdminDate } from './components/adminUtils'

export default function Coupons() {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [notice, setNotice] = useState(null)
  const [toggleTarget, setToggleTarget] = useState(null)
  const [toggling, setToggling] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENT',
    discountValue: '20',
    perUserLimit: '1',
    maxRedemptions: '',
    validFrom: '',
    validTo: '',
    planIds: [],
  })

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-coupons-list'],
    queryFn: () => api.get('/api/admin/coupons'),
  })

  const plansQuery = useQuery({
    queryKey: ['admin-plans-for-coupons'],
    enabled: createOpen,
    queryFn: () => api.get('/api/admin/plans'),
  })

  const coupons = data?.coupons || []
  const availablePlans = (plansQuery.data?.plans || []).filter((p) => p.isActive)
  const activeCount = coupons.filter((c) => c.isActive).length
  const totalRedemptions = coupons.reduce((sum, c) => sum + (c.redemptionsCount || 0), 0)

  const filteredCoupons = coupons.filter((coupon) => {
    const matchesStatus =
      statusFilter === 'ALL' ? true : statusFilter === 'ACTIVE' ? coupon.isActive : !coupon.isActive
    const haystack = `${coupon.code || ''} ${coupon.description || ''}`.toLowerCase()
    return matchesStatus && haystack.includes(searchQuery.trim().toLowerCase())
  })

  async function confirmToggleCoupon() {
    if (!toggleTarget) return
    try {
      setToggling(true)
      setNotice(null)
      await api.patch(`/api/admin/coupons/${toggleTarget.id}`, {
        isActive: !toggleTarget.isActive,
      })
      toast.success(
        toggleTarget.isActive ? 'Coupon deactivated' : 'Coupon activated',
        toggleTarget.code,
      )
      setToggleTarget(null)
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
      setToggleTarget(null)
    } finally {
      setToggling(false)
    }
  }

  function togglePlanId(planId) {
    setForm((prev) => ({
      ...prev,
      planIds: prev.planIds.includes(planId)
        ? prev.planIds.filter((id) => id !== planId)
        : [...prev.planIds, planId],
    }))
  }

  async function handleCreateCoupon(event) {
    event.preventDefault()
    try {
      setCreating(true)
      setNotice(null)
      const numericDiscount =
        form.discountType === 'PERCENT'
          ? Math.round(Number(form.discountValue))
          : Math.round(Number(form.discountValue) * 100)

      const payload = {
        code: form.code.trim().toUpperCase(),
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        discountType: form.discountType,
        discountValue: numericDiscount,
        perUserLimit: Number(form.perUserLimit || 1),
        ...(form.maxRedemptions.trim() ? { maxRedemptions: Number(form.maxRedemptions) } : {}),
        ...(form.validFrom ? { validFrom: new Date(form.validFrom).toISOString() } : {}),
        ...(form.validTo ? { validTo: new Date(form.validTo).toISOString() } : {}),
        ...(form.planIds.length ? { planIds: form.planIds } : {}),
      }

      await api.post('/api/admin/coupons', payload)
      toast.success('Coupon created', `${payload.code} is ready for checkout.`)
      setCreateOpen(false)
      setForm({
        code: '',
        description: '',
        discountType: 'PERCENT',
        discountValue: '20',
        perUserLimit: '1',
        maxRedemptions: '',
        validFrom: '',
        validTo: '',
        planIds: [],
      })
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to create coupon.' })
    } finally {
      setCreating(false)
    }
  }

  return (
    <Page
      eyebrow="PROMOTIONAL CAMPAIGNS"
      title="Coupons & Promo Codes"
      description="Create percentage or fixed-INR promo codes, enforce per-user limits, and restrict plan applicability."
      icon={Ticket}
      actions={
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          Create Coupon
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Total coupons" value={isLoading ? '…' : coupons.length} icon={Tag} tone="sage" />
        <Metric label="Active campaigns" value={isLoading ? '…' : activeCount} icon={Sparkles} tone="teal" />
        <Metric label="Total redemptions" value={isLoading ? '…' : totalRedemptions} icon={Percent} tone="amber" />
      </div>

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <Panel
        title="Promo directory"
        description="Click any status pill to activate or deactivate a promotional code."
        icon={Ticket}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All', count: coupons.length },
                { value: 'ACTIVE', label: 'Active', count: activeCount },
                { value: 'INACTIVE', label: 'Inactive', count: coupons.length - activeCount },
              ]}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search coupons"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code…"
                className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && filteredCoupons.length === 0}
          emptyText="No promo codes found for this filter."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && filteredCoupons.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
                  <th className="py-3 px-6 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Discount</th>
                  <th className="py-3 px-4 font-semibold">Redemptions</th>
                  <th className="py-3 px-4 font-semibold">Per-User</th>
                  <th className="py-3 px-4 font-semibold">Validity</th>
                  <th className="py-3 px-4 font-semibold">Plans</th>
                  <th className="py-3 px-6 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredCoupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-elevated/50 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-bold">
                      <span className="px-2.5 py-1 rounded-lg bg-primary-tint text-primary">
                        {coupon.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-text">
                      {coupon.discountType === 'PERCENT'
                        ? `${coupon.discountValue}% OFF`
                        : `₹${(coupon.discountValue / 100).toFixed(0)} OFF`}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-text">
                      {coupon.redemptionsCount}{' '}
                      <span className="text-muted">
                        {coupon.maxRedemptions ? `/ ${coupon.maxRedemptions}` : '(Unlimited)'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-muted">{coupon.perUserLimit} / user</td>
                    <td className="py-3.5 px-4 text-muted whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        {formatAdminDate(coupon.validFrom)}
                        {coupon.validTo ? ` → ${formatAdminDate(coupon.validTo)}` : ' onwards'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-muted">
                      {coupon.applicablePlans?.length > 0
                        ? coupon.applicablePlans.join(', ')
                        : 'All plans'}
                    </td>
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => setToggleTarget(coupon)}
                        title="Toggle coupon status"
                        className="cursor-pointer"
                      >
                        <StatusBadge
                          status={coupon.isActive ? 'ACTIVE' : 'INACTIVE'}
                          label={coupon.isActive ? 'ACTIVE' : 'INACTIVE'}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggleCoupon}
        title={toggleTarget?.isActive ? 'Deactivate promo code?' : 'Activate promo code?'}
        description={`${toggleTarget?.isActive ? 'Disable' : 'Enable'} coupon "${toggleTarget?.code}" for student checkout.`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Promo Coupon"
      >
        <form onSubmit={handleCreateCoupon} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Coupon code"
              required
              pattern="[A-Za-z0-9_-]{3,40}"
              placeholder="WELCOME20"
              value={form.code}
              onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
            />
            <Field
              label="Description (optional)"
              placeholder="New practitioner discount"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Discount type"
              value={form.discountType}
              onChange={(e) => setForm((prev) => ({ ...prev, discountType: e.target.value }))}
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (₹ INR)</option>
            </SelectField>
            <Field
              label={form.discountType === 'PERCENT' ? 'Percent (1–100)' : 'Amount (₹ INR)'}
              type="number"
              min="1"
              max={form.discountType === 'PERCENT' ? '100' : undefined}
              required
              value={form.discountValue}
              onChange={(e) => setForm((prev) => ({ ...prev, discountValue: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Per-user limit"
              type="number"
              min="1"
              required
              value={form.perUserLimit}
              onChange={(e) => setForm((prev) => ({ ...prev, perUserLimit: e.target.value }))}
            />
            <Field
              label="Max redemptions (optional)"
              type="number"
              min="1"
              placeholder="Unlimited"
              value={form.maxRedemptions}
              onChange={(e) => setForm((prev) => ({ ...prev, maxRedemptions: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Valid from (optional)"
              type="date"
              value={form.validFrom}
              onChange={(e) => setForm((prev) => ({ ...prev, validFrom: e.target.value }))}
            />
            <Field
              label="Valid until (optional)"
              type="date"
              value={form.validTo}
              onChange={(e) => setForm((prev) => ({ ...prev, validTo: e.target.value }))}
            />
          </div>

          {availablePlans.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted">
                Restrict to plans (leave empty for all)
              </legend>
              <div className="flex flex-wrap gap-2">
                {availablePlans.map((plan) => {
                  const selected = form.planIds.includes(plan.id)
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => togglePlanId(plan.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-primary bg-primary-tint text-primary font-semibold'
                          : 'border-border-subtle bg-canvas text-muted hover:text-text'
                      }`}
                    >
                      {plan.name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Coupon
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
