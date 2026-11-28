
import { Link } from 'react-router-dom'
import { Check, Sparkles } from 'lucide-react'

function Membership() {
  const plans = [
    {
      name: 'Free Trial',
      badge: '7-Day Experience',
      description:
        'Experience the full spectrum of ZenFlow live and on-demand classes without any commitment.',
      price: 'Free',
      period: 'for 7 days',
      priceNote: '(Demo Placeholder)',
      popular: false,
      benefits: [
        'Access to select daily live classes',
        'Library of 20+ foundational flows',
        'Community chat & instructor Q&A',
        'Multi-device access (Web & Mobile)',
        'Zero cancellation fees',
      ],
      buttonText: 'Get Started Free',
    },
    {
      name: 'Monthly Membership',
      badge: 'Most Popular',
      description:
        'Complete freedom and unlimited access to all live streams, masterclasses, and on-demand archives.',
      price: '₹1,499',
      period: '/ month',
      priceNote: '(Configurable Pricing Placeholder)',
      popular: true,
      benefits: [
        'Unlimited live interactive daily sessions',
        'Full archive of 200+ on-demand classes',
        'Direct alignment feedback from teachers',
        'Personalized practice recommendation engine',
        'Progress & streak analytics',
        'Exclusive weekend workshop access',
      ],
      buttonText: 'Get Started Monthly',
    },
    {
      name: 'Annual Membership',
      badge: 'Best Long-Term Value',
      description:
        'Deepen your practice for an entire year. Includes exclusive retreats discounts and 1-on-1 consultations.',
      price: '₹11,999',
      period: '/ year',
      priceNote: '(Configurable Pricing Placeholder)',
      popular: false,
      benefits: [
        'Everything in Monthly Membership',
        'Save over 30% compared to monthly billing',
        'Two complimentary 1-on-1 instructor sessions',
        'Priority waitlist for limited capacity masterclasses',
        'Offline downloading in the ZenFlow app',
        'Downloadable yoga journey certification',
      ],
      buttonText: 'Get Started Annual',
    },
  ]

  return (
    <section
      id="membership"
      className="relative bg-[#F8F7F2] py-14 sm:py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Heading */}

        <div className="mx-auto mb-10 max-w-3xl space-y-3 text-center sm:mb-16 sm:space-y-4">

          <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
            Transparent Memberships
          </span>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
            Choose Your Path to Wellness
          </h2>

          <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
            Invest in your daily health with mindful pricing.
            Switch or pause your membership whenever life invites
            you to change pace.
          </p>

        </div>

        {/* Pricing cards */}

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 sm:gap-8">

          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col justify-between rounded-2xl p-6 transition-all duration-300 sm:rounded-3xl sm:p-8 ${
                plan.popular
                  ? 'border-2 border-[#6B8F71] bg-[#233D32] text-[#F8F7F2] shadow-2xl lg:-translate-y-2'
                  : 'border border-[#E9E2D0] bg-white text-[#292D2A] shadow-sm hover:border-[#6B8F71]/50 hover:shadow-xl'
              }`}
            >

              <div>

                {/* Badge */}

                <div className="mb-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${
                      plan.popular
                        ? 'bg-[#6B8F71] text-white'
                        : 'bg-[#E9E2D0] text-[#233D32]'
                    }`}
                  >
                    {plan.popular && <Sparkles size={13} />}
                    {plan.badge}
                  </span>
                </div>

                {/* Plan information */}

                <div className="space-y-3">

                  <h3
                    className={`font-heading text-xl font-bold sm:text-2xl ${
                      plan.popular ? 'text-white' : 'text-[#233D32]'
                    }`}
                  >
                    {plan.name}
                  </h3>

                  <p
                    className={`text-xs font-light leading-relaxed sm:text-sm ${
                      plan.popular
                        ? 'text-[#F8F7F2]/80'
                        : 'text-[#292D2A]/70'
                    }`}
                  >
                    {plan.description}
                  </p>

                  {/* Price */}

                  <div className="border-b border-current/10 pb-3 pt-3 sm:pb-4 sm:pt-4">

                    <div className="flex items-baseline gap-1">

                      <span
                        className={`font-heading text-3xl font-bold sm:text-5xl ${
                          plan.popular ? 'text-white' : 'text-[#233D32]'
                        }`}
                      >
                        {plan.price}
                      </span>

                      <span
                        className={`text-xs sm:text-sm ${
                          plan.popular
                            ? 'text-[#F8F7F2]/70'
                            : 'text-[#292D2A]/60'
                        }`}
                      >
                        {plan.period}
                      </span>

                    </div>

                    <p
                      className={`mt-1 text-[10px] sm:text-[11px] ${
                        plan.popular
                          ? 'text-[#E9E2D0]/70'
                          : 'text-[#6B8F71]'
                      }`}
                    >
                      {plan.priceNote}
                    </p>

                  </div>

                  {/* Benefits */}

                  <div className="space-y-3 pt-3 sm:pt-4">

                    <p
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        plan.popular
                          ? 'text-[#E9E2D0]'
                          : 'text-[#6B8F71]'
                      }`}
                    >
                      What's Included:
                    </p>

                    <ul className="space-y-2 text-xs font-light sm:text-sm">

                      {plan.benefits.map((benefit) => (
                        <li
                          key={benefit}
                          className="flex items-start gap-2.5"
                        >
                          <Check
                            size={16}
                            className="mt-0.5 shrink-0 text-[#6B8F71]"
                          />

                          <span
                            className={
                              plan.popular
                                ? 'text-[#F8F7F2]/90'
                                : 'text-[#292D2A]/85'
                            }
                          >
                            {benefit}
                          </span>

                        </li>
                      ))}

                    </ul>

                  </div>

                </div>
              </div>

              {/* CTA */}

              <div className="mb-0 mt-6 pt-2 sm:mt-8">

                <Link
                  to="/login"
                  className={`inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-xs font-semibold transition-all duration-200 sm:py-3.5 sm:text-sm ${
                    plan.popular
                      ? 'bg-[#6B8F71] text-white shadow-md hover:bg-[#57785D] hover:shadow-lg'
                      : 'bg-[#233D32] text-[#F8F7F2] shadow-sm hover:bg-[#6B8F71]'
                  }`}
                >
                  {plan.buttonText}
                </Link>

              </div>

            </div>
          ))}

        </div>

        {/* Pricing disclaimer */}

        <p className="mt-12 text-center text-xs text-[#292D2A]/50">
          * Prices shown are sample tier placeholders. Final plans
          and GST/taxes will be confirmed inside your membership portal.
        </p>

      </div>
    </section>
  )
}

export default Membership
