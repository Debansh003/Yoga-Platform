import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  CreditCard,
  Receipt,
  Sparkles,
  Tag,
} from 'lucide-react'
import { api } from '../lib/api'

const checkoutScriptUrl = 'https://checkout.razorpay.com/v1/checkout.js'
const EMPTY_LIST = Object.freeze([])

function formatAmount(amountPaise, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amountPaise) / 100)
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—'
}

function formatInterval(interval) {
  return { MONTH: 'Monthly', QUARTER: 'Quarterly', YEAR: 'Annual', NONE: 'One-time' }[interval] || interval
}

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${checkoutScriptUrl}"]`)
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve()
        return
      }
      existing.addEventListener('load', resolve, { once: true })
      existing.addEventListener('error', () => {
        existing.remove()
        reject(new Error('Unable to load Razorpay Checkout.'))
      }, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = checkoutScriptUrl
    script.async = true
    script.onload = () => {
      script.dataset.loaded = 'true'
      resolve()
    }
    script.onerror = () => {
      script.remove()
      reject(new Error('Unable to load Razorpay Checkout.'))
    }
    document.body.appendChild(script)
  })
}

function Membership() {
  const [billingInterval, setBillingInterval] = useState('MONTH')
  const [couponCode, setCouponCode] = useState('')
  const [checkoutPlanId, setCheckoutPlanId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()
  const membershipQuery = useQuery({
    queryKey: ['student-membership'],
    queryFn: async () => {
      const [plansResult, subscriptionResult, paymentsResult] = await Promise.all([
        api.get('/api/plans'),
        api.get('/api/me/subscription'),
        api.get('/api/payments?limit=50'),
      ])
      return {
        plans: plansResult.plans || [],
        subscription: subscriptionResult,
        payments: paymentsResult.payments || [],
      }
    },
  })
  const plans = membershipQuery.data?.plans || EMPTY_LIST
  const membership = membershipQuery.data?.subscription
  const payments = membershipQuery.data?.payments || EMPTY_LIST

  const intervals = useMemo(() => {
    const supportedIntervals = new Set(
      plans.filter((plan) => plan.type === 'SUBSCRIPTION').map((plan) => plan.interval)
    )
    return [
      ['MONTH', 'Monthly'],
      ['QUARTER', 'Quarterly'],
      ['YEAR', 'Annual'],
    ].filter(([value]) => supportedIntervals.has(value))
  }, [plans])

  const effectiveBillingInterval = intervals.some(([value]) => value === billingInterval)
    ? billingInterval
    : intervals[0]?.[0] || billingInterval

  const visiblePlans = useMemo(
    () => plans.filter((plan) => plan.type !== 'SUBSCRIPTION' || plan.interval === effectiveBillingInterval),
    [plans, effectiveBillingInterval]
  )

  async function refreshMembership() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['student-membership'] }),
      queryClient.invalidateQueries({ queryKey: ['user-state'] }),
    ])
  }

  async function startCheckout(plan) {
    if (checkoutPlanId) return
    setCheckoutPlanId(plan.id)
    setError('')
    setMessage('')
    try {
      const checkout = await api.post('/api/checkout', {
        planId: plan.id,
        billingInterval: plan.interval,
        ...(couponCode.trim() ? { promoCode: couponCode.trim() } : {}),
      })

      if (checkout.isZeroCost) {
        setMessage(`${checkout.planName} is active on your account.`)
        await refreshMembership()
        setCheckoutPlanId(null)
        return
      }

      await loadRazorpayCheckout()
      if (!window.Razorpay) throw new Error('Razorpay Checkout did not initialize.')

      let verificationStarted = false
      const razorpay = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: 'Yoga Platform',
        description: checkout.planName,
        order_id: checkout.orderId,
        prefill: {
          name: membership?.user?.name || '',
          email: membership?.user?.email || '',
        },
        theme: { color: '#58765b' },
        handler: async (response) => {
          verificationStarted = true
          try {
            const verified = await api.post('/api/checkout/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            if (verified.status !== 'SUCCEEDED') {
              throw new Error('Razorpay has not confirmed this payment yet.')
            }
            setMessage(`${verified.planName || checkout.planName} payment verified.`)
            await refreshMembership()
          } catch (verificationError) {
            setError(`${verificationError.message} The payment remains pending until verified by the server.`)
            await refreshMembership().catch(() => {})
          } finally {
            setCheckoutPlanId(null)
          }
        },
        modal: {
          ondismiss: () => {
            if (!verificationStarted) setCheckoutPlanId(null)
          },
        },
      })
      razorpay.on('payment.failed', async (event) => {
        const orderId = event.error?.metadata?.order_id
        const paymentId = event.error?.metadata?.payment_id
        try {
          if (orderId && paymentId) {
            await api.post('/api/checkout/fail', {
              orderId,
              paymentId,
              failureReason: event.error?.description,
            })
          }
        } catch (failureError) {
          setError(failureError.message || 'Unable to confirm the payment failure.')
        } finally {
          setCheckoutPlanId(null)
          setMessage('Payment was not completed. No plan has been activated.')
          await refreshMembership().catch(() => {})
        }
      })
      razorpay.open()
    } catch (checkoutError) {
      setError(checkoutError.message || 'Unable to start checkout.')
      setCheckoutPlanId(null)
    }
  }

  const activeSubscription = membership?.subscription

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-[#7b927b] font-medium">STUDENT DASHBOARD</p>
        <h1 className="text-3xl font-bold text-[#354d39] mt-1">Membership & Subscriptions</h1>
        <p className="text-sm text-gray-500 mt-2">Review your actual plan, payment history, and available membership options.</p>
      </div>

      {(error || membershipQuery.isError) && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || membershipQuery.error?.message || 'Unable to load membership information.'}</div>}
      {message && <div role="status" className="rounded-xl border border-[#cbd8c8] bg-[#edf3e9] px-4 py-3 text-sm text-[#47634a]">{message}</div>}

      <section className="bg-white border border-[#e6ebe3] rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#58765b] bg-[#edf3e9] px-3 py-1.5 rounded-full w-fit">
          <Sparkles size={14} /> CURRENT MEMBERSHIP
        </div>
        {membershipQuery.isLoading ? (
          <p className="text-sm text-gray-500 mt-5" role="status">Loading membership…</p>
        ) : membershipQuery.isError ? (
          <p className="text-sm text-red-700 mt-4">Membership details could not be loaded.</p>
        ) : activeSubscription ? (
          <div className="mt-4">
            <h2 className="text-2xl font-bold text-[#354d39]">{activeSubscription.plan.name}</h2>
            <p className="text-sm text-gray-500 mt-1">
              Status: {activeSubscription.status.replaceAll('_', ' ').toLowerCase()} · Period ends {formatDate(activeSubscription.currentPeriodEnd)}
            </p>
            <div className="flex flex-wrap gap-8 mt-6">
              <div>
                <p className="text-xs text-gray-400">Available credits</p>
                <p className="font-bold text-lg text-[#354d39]">
                  {activeSubscription.creditsRemaining === null ? 'Unlimited' : activeSubscription.creditsRemaining}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Plan interval</p>
                <p className="font-bold text-lg text-[#354d39]">{formatInterval(activeSubscription.plan.interval)}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <h2 className="text-xl font-bold text-[#354d39]">No subscription on record</h2>
            <p className="text-sm text-gray-500 mt-2">Choose an available plan below. No trial or balance is assumed when none exists.</p>
          </div>
        )}
        <p className="text-xs text-gray-500 mt-5">
          Checkout processes one-time plan payments. Automatic recurring charges are not enabled.
        </p>
      </section>

      <section className="space-y-5" id="plans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#354d39]">Available plans</h2>
            <p className="text-sm text-gray-500 mt-1">Prices and benefits are loaded from active database plans.</p>
          </div>
          {intervals.length > 1 && (
            <div className="flex gap-1 bg-[#edf1e9] p-1 rounded-xl w-fit">
              {intervals.map(([value, label]) => (
                <button key={value} onClick={() => setBillingInterval(value)} className={`px-4 py-2 rounded-lg text-sm font-medium ${effectiveBillingInterval === value ? 'bg-[#58765b] text-white' : 'text-gray-600'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {membershipQuery.isLoading ? (
          <div className="bg-white border border-[#e6ebe3] rounded-2xl p-8 text-center text-sm text-gray-500" role="status">Loading plans…</div>
        ) : membershipQuery.isError ? (
          <div className="bg-white border border-[#e6ebe3] rounded-2xl p-8 text-center text-sm text-red-700">Plans could not be loaded.</div>
        ) : visiblePlans.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visiblePlans.map((plan) => (
              <article key={plan.id} className="bg-white border border-[#e6ebe3] rounded-2xl p-6 flex flex-col">
                <h3 className="font-bold text-xl text-[#354d39]">{plan.name}</h3>
                <p className="text-sm text-gray-500 mt-2 min-h-10">{plan.description || formatInterval(plan.interval)}</p>
                <p className="text-3xl font-bold text-[#354d39] mt-5">{formatAmount(plan.priceInr)}</p>
                <p className="text-xs text-gray-500 mt-1">{formatInterval(plan.interval)} · {plan.type.replaceAll('_', ' ').toLowerCase()}</p>
                {plan.credits !== null && <p className="text-sm text-gray-600 mt-4">{plan.credits} class credits</p>}
                <ul className="space-y-2 mt-4 flex-1">
                  {(plan.features || []).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-gray-600">
                      <Check size={16} className="text-[#58765b] mt-0.5 shrink-0" /> {feature}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={Boolean(checkoutPlanId)}
                  onClick={() => startCheckout(plan)}
                  className="mt-6 w-full bg-[#58765b] hover:bg-[#47634a] disabled:opacity-60 text-white rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  {checkoutPlanId === plan.id ? 'Starting checkout…' : 'Choose plan'}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-dashed border-[#cbd8c8] rounded-2xl p-8 text-center">
            <CreditCard size={30} className="mx-auto text-[#78947a]" />
            <p className="text-sm text-gray-500 mt-3">{plans.length ? 'No subscription plans use this interval.' : 'No active plans are available.'}</p>
          </div>
        )}

        <div className="max-w-md">
          <label htmlFor="promo-code" className="text-sm font-medium text-[#354d39]">Promo code (optional)</label>
          <div className="relative mt-2">
            <Tag size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input id="promo-code" value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Verified by the server at checkout" className="w-full border border-[#e0e7dd] rounded-xl py-3 pl-10 pr-3 text-sm outline-none focus:border-[#78947a]" />
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#e6ebe3] rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="bg-[#edf3e9] text-[#58765b] p-3 rounded-xl"><Receipt size={20} /></div>
          <div>
            <h2 className="font-bold text-lg text-[#354d39]">Billing & Transaction History</h2>
            <p className="text-xs text-gray-500">Database records and server-verified payment status. Amounts are displayed in rupees.</p>
          </div>
        </div>
        {membershipQuery.isLoading ? <p className="py-8 text-center text-sm text-gray-500" role="status">Loading payment history…</p> : membershipQuery.isError ? <p className="py-8 text-center text-sm text-red-700">Payment history could not be loaded.</p> : payments.length ? (
          <div className="mt-5 divide-y divide-[#edf0e9]">
            {payments.map((payment) => (
              <div key={payment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold text-[#354d39]">{payment.planName || '—'}</p>
                  <p className="text-xs text-gray-500 mt-1">{formatDate(payment.paidAt || payment.createdAt)} · {payment.method || 'Payment method pending'}</p>
                </div>
                <div className="sm:text-right">
                  <p className="font-semibold text-[#354d39]">{formatAmount(payment.amount, payment.currency)}</p>
                  <p className="text-xs text-gray-500 mt-1">{payment.status.replaceAll('_', ' ').toLowerCase()}</p>
                  {payment.refunds?.length > 0 && payment.refunds.map((refund, index) => (
                    <p key={`${refund.createdAt}-${index}`} className="text-xs text-gray-500 mt-1">
                      Refund {formatAmount(refund.amount, payment.currency)} · {refund.status.toLowerCase()}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-center py-8 text-sm text-gray-500">No payment records found.</p>}
      </section>

      {membership?.history?.length > 0 && (
        <section className="bg-white border border-[#e6ebe3] rounded-3xl p-6">
          <h2 className="font-bold text-lg text-[#354d39]">Subscription history</h2>
          <div className="mt-3 divide-y divide-[#edf0e9]">
            {membership.history.map((subscription) => (
              <div key={subscription.id} className="flex justify-between gap-3 py-3 text-sm">
                <span>{subscription.plan.name} · {subscription.status.toLowerCase()}</span>
                <span className="text-gray-500">{formatDate(subscription.currentPeriodStart)} – {formatDate(subscription.currentPeriodEnd)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  )
}

export default Membership
