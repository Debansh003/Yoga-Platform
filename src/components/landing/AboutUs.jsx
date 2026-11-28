
import { Heart, Sun, ShieldCheck } from 'lucide-react'

function AboutUs() {
  const pillars = [
    {
      icon: Sun,
      title: 'Ancient Wisdom, Modern Rhythm',
      description:
        'We distill centuries-old yogic traditions into accessible daily rituals that fit seamlessly into busy modern life.',
    },
    {
      icon: Heart,
      title: 'Compassionate Inclusivity',
      description:
        'Every body, age, and background has a rightful place on the mat. We honor individuality over rigid perfection.',
    },
    {
      icon: ShieldCheck,
      title: 'Anatomical Integrity',
      description:
        'Every session is grounded in safe functional biomechanics to protect your joints, spine, and lifelong health.',
    },
  ]

  return (
    <section
      id="about"
      className="relative bg-[#F8F7F2] py-14 sm:py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-16">

          {/* Left: Image */}

          <div className="relative lg:col-span-5">

            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E9E2D0] shadow-xl sm:aspect-[3/4] sm:rounded-3xl">

              <img
                src="https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80"
                alt="A tranquil yoga gathering in natural light"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />

              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#233D32]/80 via-transparent to-transparent p-5 sm:p-8">

                <blockquote className="font-serif text-xs italic leading-relaxed text-white sm:text-sm">
                  "Yoga is not about touching your toes, it is what you learn on the way down."
                </blockquote>

              </div>

            </div>

          </div>

          {/* Right: Story and philosophy */}

          <div className="space-y-6 sm:space-y-8 lg:col-span-7">

            <div className="space-y-3">

              <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
                About ZenFlow
              </span>

              <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
                A Sanctuary for Calm, Strength, and Lifelong Vitality
              </h2>

              <p className="pt-1 text-sm font-light leading-relaxed text-[#292D2A]/80 sm:pt-2 sm:text-lg">
                ZenFlow was founded on a simple conviction: that genuine mindfulness and
                vitality shouldn't require escaping to an ashram. By combining live
                teacher-led classes with intelligent tracking and a compassionate
                global community, we bring the sanctuary directly to your home.
              </p>

            </div>

            {/* Three philosophy pillars */}

            <div className="space-y-5 pt-1 sm:space-y-6 sm:pt-2">

              {pillars.map((pillar) => {
                const Icon = pillar.icon

                return (
                  <div
                    key={pillar.title}
                    className="flex items-start gap-3 sm:gap-4"
                  >

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9E2D0]/60 text-[#233D32] sm:h-12 sm:w-12 sm:rounded-2xl">
                      <Icon
                        size={24}
                        strokeWidth={1.8}
                      />
                    </div>

                    <div>

                      <h3 className="font-heading text-sm font-semibold text-[#233D32] sm:text-base">
                        {pillar.title}
                      </h3>

                      <p className="pt-0.5 text-xs font-light leading-relaxed text-[#292D2A]/70 sm:text-sm">
                        {pillar.description}
                      </p>

                    </div>

                  </div>
                )
              })}

            </div>

          </div>

        </div>

      </div>
    </section>
  )
}

export default AboutUs
