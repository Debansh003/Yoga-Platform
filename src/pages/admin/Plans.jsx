import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CreditCard,
  Layers,
  Plus,
  Search,
  ShoppingBag,
  Users,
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
  TextAreaField,
} from './components/AdminUI'
import { formatInr, slugifyText } from './components/adminUtils'

const PLAN_TYPES = ['SUBSCRIPTION', 'CLASS_PACK', 'DROP_IN', 'TRIAL']
const INTERVALS = ['NONE', 'MONTH', 'QUARTER', 'YEAR']

export default function Plans() {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [notice, setNotice] = useState(null)
  const [toggleTarget, setToggleTarget] = useState(null)
  const [toggling, setToggling] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [form, setForm] = useState({
    name: '',
    slug: '',
    type: 'SUBSCRIPTION',
    interval: 'MONTH',
    priceRupees: '999',
    credits: '',
    validityDays: '30',
    trialDays: '7',
    recordingAccessDays: '7',
    featuresText: 'Live guided sessions\nSession recordings access',
    description: '',
  })

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-plans-list'],
    queryFn: () => api.get('/api/admin/plans'),
  })

  const plans = data?.plans || []
  const activeCount = plans.filter((p) => p.isActive).length
  const totalSubscribers = plans.reduce((sum, p) => sum + (p.activeSubscribers || 0), 0)
  const totalPurchases = plans.reduce((sum, p) => sum + (p.totalPurchases || 0), 0)

  const filteredPlans = plans.filter((plan) => {
    const matchesStatus =
      statusFilter === 'ALL' ? true : statusFilter === 'ACTIVE' ? plan.isActive : !plan.isActive
    const haystack = `${plan.name || ''} ${plan.slug || ''} ${plan.type || ''}`.toLowerCase()
    return matchesStatus && haystack.includes(searchQuery.trim().toLowerCase())
  })

  async function confirmTogglePlan() {
    if (!toggleTarget) return
    try {
      setToggling(true)
      setNotice(null)
      await api.patch(`/api/admin/plans/${toggleTarget.id}`, {
        isActive: !toggleTarget.isActive,
      })
      toast.success(
        toggleTarget.isActive ? 'Plan archived' : 'Plan activated',
        toggleTarget.name,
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

  async function handleCreatePlan(event) {
    event.preventDefault()
    try {
      setCreating(true)
      setNotice(null)
      const features = form.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        type: form.type,
        interval: form.type === 'SUBSCRIPTION' ? form.interval : 'NONE',
        priceInr: Math.round(Number(form.priceRupees || 0) * 100),
        recordingAccessDays: Number(form.recordingAccessDays || 7),
        features,
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
      }

      if (form.type === 'CLASS_PACK') {
        payload.credits = Number(form.credits)
        payload.validityDays = Number(form.validityDays)
      } else if (form.type === 'DROP_IN') {
        payload.credits = 1
        payload.validityDays = Number(form.validityDays)
      } else if (form.type === 'TRIAL') {
        payload.credits = Number(form.credits)
        payload.trialDays = Number(form.trialDays)
      } else if (form.credits.trim()) {
        payload.credits = Number(form.credits)
      }

      await api.post('/api/admin/plans', payload)
      toast.success('Plan created', `${form.name.trim()} is now live in billing tiers.`)
      setCreateOpen(false)
      setSlugTouched(false)
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to create plan.' })
    } finally {
      setCreating(false)
    }
  }

  return (
    <Page
      eyebrow="MONETIZATION & TIERS"
      title="Plans & Practice Tiers"
      description="Configure membership pricing, billing intervals, class packs, and credit allowances."
      icon={CreditCard}
      actions={
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          Create Plan
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Active plans" value={isLoading ? '…' : activeCount} icon={Layers} tone="sage" />
        <Metric label="Active subscribers" value={isLoading ? '…' : totalSubscribers} icon={Users} tone="teal" />
        <Metric label="Total purchases" value={isLoading ? '…' : totalPurchases} icon={ShoppingBag} tone="amber" />
      </div>

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <Panel
        title="Pricing tiers"
        description="Click any status pill to activate or archive a plan."
        icon={CreditCard}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All', count: plans.length },
                { value: 'ACTIVE', label: 'Active', count: activeCount },
                { value: 'ARCHIVED', label: 'Archived', count: plans.length - activeCount },
              ]}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search plans"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plans…"
                className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && filteredPlans.length === 0}
          emptyText="No practice tiers match the selected filter."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && filteredPlans.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
                  <th className="py-3 px-6 font-semibold">Plan</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Interval</th>
                  <th className="py-3 px-4 font-semibold">Price</th>
                  <th className="py-3 px-4 font-semibold">Credits</th>
                  <th className="py-3 px-4 font-semibold">Subscribers</th>
                  <th className="py-3 px-4 font-semibold">Purchases</th>
                  <th className="py-3 px-6 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredPlans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-elevated/50 transition-colors">
                    <td className="py-3.5 px-6">
                      <p className="font-semibold text-sm text-text">{plan.name}</p>
                      <p className="font-mono text-[11px] text-text-subtle">{plan.slug}</p>
                    </td>
                    <td className="py-3.5 px-4 uppercase font-semibold text-muted">{plan.type}</td>
                    <td className="py-3.5 px-4 capitalize font-medium text-text">
                      {plan.interval === 'NONE'
                        ? 'One-time'
                        : plan.interval?.toLowerCase() || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-primary text-sm">
                      {plan.priceInr === 0 ? 'Free' : formatInr(plan.priceInr / 100)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-text">
                      {plan.credits === null ? 'Unlimited' : `${plan.credits} classes`}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                        <Users className="w-3.5 h-3.5 text-primary" />
                        {plan.activeSubscribers}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                        <ShoppingBag className="w-3.5 h-3.5 text-amber" />
                        {plan.totalPurchases}
                      </span>
                    </td>
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => setToggleTarget(plan)}
                        title="Toggle plan status"
                        className="cursor-pointer"
                      >
                        <StatusBadge
                          status={plan.isActive ? 'ACTIVE' : 'ARCHIVED'}
                          label={plan.isActive ? 'ACTIVE' : 'ARCHIVED'}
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
        onConfirm={confirmTogglePlan}
        title={toggleTarget?.isActive ? 'Archive practice plan?' : 'Activate practice plan?'}
        description={`${toggleTarget?.isActive ? 'Archive' : 'Publish'} "${toggleTarget?.name}" in student membership checkout.`}
        confirmLabel={toggleTarget?.isActive ? 'Archive Plan' : 'Activate Plan'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Practice Tier"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Plan name"
              required
              value={form.name}
              onChange={(e) => {
                const name = e.target.value
                setForm((prev) => ({
                  ...prev,
                  name,
                  slug: slugTouched ? prev.slug : slugifyText(name),
                }))
              }}
              placeholder="e.g. Monthly Unlimited Practice"
            />
            <Field
              label="Slug"
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setForm((prev) => ({ ...prev, slug: e.target.value }))
              }}
              placeholder="monthly-unlimited"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              label="Plan type"
              value={form.type}
              onChange={(e) => {
                const type = e.target.value
                setForm((prev) => ({
                  ...prev,
                  type,
                  interval: type === 'SUBSCRIPTION' ? (prev.interval === 'NONE' ? 'MONTH' : prev.interval) : 'NONE',
                  credits: type === 'CLASS_PACK' ? (prev.credits || '10') : type === 'TRIAL' ? '5' : type === 'DROP_IN' ? '1' : '',
                }))
              }}
            >
              {PLAN_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </SelectField>

            <SelectField
              label="Billing interval"
              value={form.type === 'SUBSCRIPTION' ? form.interval : 'NONE'}
              disabled={form.type !== 'SUBSCRIPTION'}
              onChange={(e) => setForm((prev) => ({ ...prev, interval: e.target.value }))}
            >
              {(form.type === 'SUBSCRIPTION' ? INTERVALS.filter((i) => i !== 'NONE') : ['NONE']).map((interval) => (
                <option key={interval} value={interval}>
                  {interval}
                </option>
              ))}
            </SelectField>

            <Field
              label="Price (₹ INR)"
              type="number"
              min="0"
              step="1"
              required
              value={form.priceRupees}
              onChange={(e) => setForm((prev) => ({ ...prev, priceRupees: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(form.type === 'CLASS_PACK' || form.type === 'TRIAL' || form.type === 'SUBSCRIPTION') && (
              <Field
                label={form.type === 'SUBSCRIPTION' ? 'Credits (blank = unlimited)' : 'Class credits'}
                type="number"
                min="1"
                required={form.type === 'CLASS_PACK' || form.type === 'TRIAL'}
                value={form.credits}
                onChange={(e) => setForm((prev) => ({ ...prev, credits: e.target.value }))}
              />
            )}
            {(form.type === 'CLASS_PACK' || form.type === 'DROP_IN') && (
              <Field
                label="Validity (days)"
                type="number"
                min="1"
                required
                value={form.validityDays}
                onChange={(e) => setForm((prev) => ({ ...prev, validityDays: e.target.value }))}
              />
            )}
            {form.type === 'TRIAL' && (
              <Field
                label="Trial days"
                type="number"
                min="1"
                required
                value={form.trialDays}
                onChange={(e) => setForm((prev) => ({ ...prev, trialDays: e.target.value }))}
              />
            )}
            <Field
              label="Recording access (days)"
              type="number"
              min="0"
              value={form.recordingAccessDays}
              onChange={(e) => setForm((prev) => ({ ...prev, recordingAccessDays: e.target.value }))}
            />
          </div>

          <TextAreaField
            label="Included features (one per line)"
            rows={3}
            value={form.featuresText}
            onChange={(e) => setForm((prev) => ({ ...prev, featuresText: e.target.value }))}
          />

          <TextAreaField
            label="Description (optional)"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Plan
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
