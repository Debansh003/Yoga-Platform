
import {
  Video,
  CreditCard,
  GraduationCap,
  TrendingUp,
  PlayCircle,
  Compass,
} from 'lucide-react'

function Features() {
  const features = [
    {
      icon: Video,
      title: 'Live Yoga Classes',
      description:
        'Join interactive live sessions with expert instructors. Real-time feedback, guided alignment, and community energy from your home.',
    },
    {
      icon: CreditCard,
      title: 'Flexible Memberships',
      description:
        'Choose plans that fit your lifestyle and budget. Seamless access with no hidden fees or strict lock-in commitments.',
    },
    {
      icon: GraduationCap,
      title: 'Expert Instructors',
      description:
        'Learn from experienced and certified yoga professionals dedicated to authentic anatomy, breathwork, and alignment.',
    },
    {
      icon: TrendingUp,
      title: 'Progress Tracking',
      description:
        'Track your consistency, attendance, and wellness journey with mindful streaks and personal practice insights.',
    },
    {
      icon: PlayCircle,
      title: 'On-Demand Sessions',
      description:
        'Practice anytime with recorded yoga classes. Filter by style, duration, teacher, or target muscle group whenever you need.',
    },
    {
      icon: Compass,
      title: 'Personalized Experience',
      description:
        'Discover classes based on your goals and experience—whether you seek deep flexibility, mental calm, or athletic strength.',
    },
  ]

  return (
    <section className="relative border-t border-[#E9E2D0]/60 bg-[#F8F7F2] py-14 sm:py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        <div className="mx-auto mb-10 max-w-3xl space-y-3 text-center sm:mb-16 sm:space-y-4 md:mb-20">

          <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
            Holistic Platform Features
          </span>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
            Everything You Need for Your Wellness Journey
          </h2>

          <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
            From your very first stretch to advanced mindful asanas,
            ZenFlow provides the space and tools to cultivate enduring
            inner and outer harmony.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 sm:gap-8">

          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <div
                key={feature.title}
                className="group relative flex flex-col justify-between rounded-2xl border border-[#E9E2D0] bg-white/70 p-6 shadow-sm transition-all duration-300 hover:border-[#6B8F71]/40 hover:bg-white hover:shadow-xl sm:rounded-3xl sm:p-8"
              >
                <div>

                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9E2D0]/50 text-[#233D32] transition-colors group-hover:bg-[#6B8F71]/15 group-hover:text-[#6B8F71] sm:mb-6 sm:h-14 sm:w-14">
                    <Icon size={27} strokeWidth={1.8} />
                  </div>

                  <h3 className="mb-2 font-heading text-lg font-semibold text-[#233D32] sm:mb-3 sm:text-xl">
                    {feature.title}
                  </h3>

                  <p className="text-xs font-light leading-relaxed text-[#292D2A]/70 sm:text-sm">
                    {feature.description}
                  </p>

                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[#E9E2D0]/40 pt-4 text-xs font-medium text-[#6B8F71] opacity-100 transition-opacity sm:mt-6 sm:pt-6 sm:opacity-0 sm:group-hover:opacity-100">
                  <span>Learn more</span>
                  <span>→</span>
                </div>

              </div>
            )
          })}

        </div>
      </div>
    </section>
  )
}

export default Features
