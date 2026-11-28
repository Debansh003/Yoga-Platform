
import { Link } from 'react-router-dom'
import { Clock, BarChart2, ArrowRight } from 'lucide-react'

function YogaClasses() {
  const classes = [
    {
      title: 'Hatha Yoga',
      description:
        'Classic postures, sustained holds, and deliberate breath control to develop structural alignment, balance, and quiet focus.',
      level: 'Beginner • All Levels',
      duration: '45 min',
      image:
        'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
      tag: 'Foundations',
    },
    {
      title: 'Vinyasa Yoga',
      description:
        'Dynamic, synchronized sequences linking breath with fluid movement to awaken prana, build core heat, and cultivate flow state.',
      level: 'Intermediate',
      duration: '55 min',
      image:
        'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80',
      tag: 'Fluid Motion',
    },
    {
      title: 'Power Yoga',
      description:
        'Vigorous, strength-focused flows designed to build functional muscular stamina, burn tension, and elevate your cardiovascular vitality.',
      level: 'Advanced',
      duration: '60 min',
      image:
        'https://images.unsplash.com/photo-1599447421416-3414500d18a5?auto=format&fit=crop&w=800&q=80',
      tag: 'High Energy',
    },
    {
      title: 'Meditation & Pranayama',
      description:
        'Ancient yogic breathing techniques paired with guided mindfulness to soothe the nervous system and quiet mental turbulence.',
      level: 'All Levels',
      duration: '25 min',
      image:
        'https://images.unsplash.com/photo-1508672019048-805c876b67e2?auto=format&fit=crop&w=800&q=80',
      tag: 'Mindfulness',
    },
    {
      title: 'Beginner Yoga',
      description:
        'A safe, welcoming introduction to basic standing poses, gentle stretches, props usage, and calming yogic breathing essentials.',
      level: 'Beginner',
      duration: '40 min',
      image:
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
      tag: 'Gentle Start',
    },
    {
      title: 'Relaxation & Stress Relief',
      description:
        'Restorative postures using bolsters and gentle floor stretches to deeply release spinal tension, anxiety, and fatigue.',
      level: 'All Levels',
      duration: '50 min',
      image:
        'https://images.unsplash.com/photo-1510894347713-fc3ed6fdf539?auto=format&fit=crop&w=800&q=80',
      tag: 'Restorative',
    },
  ]

  return (
    <section
      id="classes"
      className="relative bg-[#F4F7F4]/40 py-14 sm:py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Section heading */}

        <div className="mb-10 flex flex-col justify-between gap-4 sm:mb-16 sm:gap-6 md:flex-row md:items-end">

          <div className="max-w-2xl space-y-2 sm:space-y-3">

            <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
              Curated Curriculum
            </span>

            <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
              Explore Our Yoga Programs
            </h2>

            <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
              Designed by master practitioners to nurture physical
              resilience and mental clarity, tailored to where you
              are on your path today.
            </p>

          </div>

          <Link
            to="/login"
            className="group inline-flex self-start items-center gap-2 border-b border-[#233D32]/30 pb-1 text-xs font-semibold text-[#233D32] transition-colors hover:border-[#6B8F71] hover:text-[#6B8F71] sm:text-sm md:self-auto"
          >
            <span>View All 50+ Classes</span>
            <ArrowRight
              size={16}
              className="transition-transform group-hover:translate-x-1"
            />
          </Link>

        </div>

        {/* Yoga program cards */}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 sm:gap-8">

          {classes.map((cls) => (
            <div
              key={cls.title}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E9E2D0] bg-white shadow-sm transition-all duration-300 hover:border-[#6B8F71]/50 hover:shadow-xl sm:rounded-3xl"
            >

              {/* Image */}

              <div className="relative aspect-[16/10] overflow-hidden bg-[#E9E2D0]/30">

                <img
                  src={cls.image}
                  alt={cls.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                <div className="absolute left-3.5 top-3.5 sm:left-4 sm:top-4">
                  <span className="rounded-full bg-[#233D32]/85 px-3 py-1 text-[11px] font-medium text-[#F8F7F2] backdrop-blur-md sm:text-xs">
                    {cls.tag}
                  </span>
                </div>

              </div>

              {/* Card content */}

              <div className="flex flex-1 flex-col justify-between space-y-4 p-5 sm:p-7">

                <div className="space-y-2 sm:space-y-2.5">

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#292D2A]/60 sm:gap-4 sm:text-xs">

                    <div className="flex items-center gap-1.5">
                      <Clock size={14} className="shrink-0 text-[#6B8F71]" />
                      <span>{cls.duration}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <BarChart2 size={14} className="shrink-0 text-[#6B8F71]" />
                      <span>{cls.level}</span>
                    </div>

                  </div>

                  <h3 className="font-heading text-lg font-semibold text-[#233D32] transition-colors group-hover:text-[#6B8F71] sm:text-xl">
                    {cls.title}
                  </h3>

                  <p className="line-clamp-3 text-xs font-light leading-relaxed text-[#292D2A]/70 sm:text-sm">
                    {cls.description}
                  </p>

                </div>

                <div className="border-t border-[#E9E2D0]/60 pt-3 sm:pt-4">

                  <Link
                    to="/login"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F8F7F2] py-2.5 text-xs font-semibold text-[#233D32] transition-colors hover:bg-[#6B8F71] hover:text-[#F8F7F2] sm:text-sm"
                  >
                    <span>Practice This Style</span>
                    <ArrowRight size={16} />
                  </Link>

                </div>

              </div>

            </div>
          ))}

        </div>

        {/* Bottom CTA */}

        <div className="mt-14 text-center">

          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#233D32] px-8 py-3.5 text-sm font-medium text-[#233D32] transition-colors hover:bg-[#233D32] hover:text-[#F8F7F2]"
          >
            <span>View Complete Schedule & All Classes</span>
            <ArrowRight size={16} />
          </Link>

        </div>

      </div>
    </section>
  )
}

export default YogaClasses
