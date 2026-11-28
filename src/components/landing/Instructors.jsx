
import { Link } from 'react-router-dom'
import { Award, ArrowRight } from 'lucide-react'

function Instructors() {
  const instructors = [
    {
      name: 'Aria Sharma',
      specialization: 'Hatha & Ashtanga Yoga',
      bio: 'Trained in Rishikesh with over 14 years of teaching experience. Aria emphasizes anatomical safety, alignment, and mindful stillness.',
      credentials: '500h E-RYT • Rishikesh Yogpeeth',
      image:
        'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Marcus Vance',
      specialization: 'Dynamic Vinyasa & Prana Flow',
      bio: 'Former movement artist who integrates rhythmic breathing with playful, energizing sequences that elevate both stamina and mental focus.',
      credentials: 'E-RYT 500 • Certified Kinesiologist',
      image:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Priya Nair',
      specialization: 'Yin Yoga, Breathwork & Sound Healing',
      bio: 'Specializing in the parasympathetic nervous system, Priya guides transformative restorative sessions that heal burnout and fatigue.',
      credentials: 'MA Yoga Therapy • Sound Practitioner',
      image:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'David Chen',
      specialization: 'Power Yoga & Posture Alignment',
      bio: 'Focuses on building functional core strength, injury prevention, and building confidence in advanced arm balances and inversions.',
      credentials: 'YACEP Provider • 10+ Yrs Coaching',
      image:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80',
    },
  ]

  return (
    <section
      id="instructors"
      className="relative bg-[#F4F7F4]/50 py-14 sm:py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Section heading */}

        <div className="mx-auto mb-10 max-w-3xl space-y-3 text-center sm:mb-16 sm:space-y-4 md:mb-20">

          <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
            Certified Masters & Guides
          </span>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
            Meet Our Expert Instructors
          </h2>

          <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
            Our teachers hold the highest international accreditations
            and share a deep commitment to guiding you with warmth,
            patience, and precise knowledge.
          </p>

        </div>

        {/* Instructor cards */}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-8">

          {instructors.map((instructor) => (
            <div
              key={instructor.name}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E9E2D0] bg-white shadow-sm transition-all duration-300 hover:border-[#6B8F71]/50 hover:shadow-xl sm:rounded-3xl"
            >

              {/* Instructor image */}

              <div className="relative aspect-[4/5] overflow-hidden bg-[#E9E2D0]/30">

                <img
                  src={instructor.image}
                  alt={instructor.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                {/* Credentials overlay */}

                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#233D32]/80 via-transparent to-transparent p-4 opacity-100 transition-opacity sm:p-5 sm:opacity-0 sm:group-hover:opacity-100">

                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#F8F7F2]">
                    <Award className="h-3.5 w-3.5 shrink-0 text-[#E9E2D0]" />
                    {instructor.credentials}
                  </span>

                </div>

              </div>

              {/* Instructor information */}

              <div className="flex flex-1 flex-col justify-between space-y-3 p-5 sm:p-6">

                <div className="space-y-1.5">

                  <h3 className="font-heading text-base font-bold text-[#233D32] sm:text-lg">
                    {instructor.name}
                  </h3>

                  <p className="text-xs font-semibold uppercase tracking-wide text-[#6B8F71]">
                    {instructor.specialization}
                  </p>

                  <p className="line-clamp-3 pt-1 text-xs font-light leading-relaxed text-[#292D2A]/70 sm:line-clamp-none">
                    {instructor.bio}
                  </p>

                </div>

                <div className="border-t border-[#E9E2D0]/60 pt-3">

                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#233D32] transition-colors hover:text-[#6B8F71]"
                  >
                    Practice with {instructor.name.split(' ')[0]}
                    <ArrowRight size={13} />
                  </Link>

                </div>

              </div>

            </div>
          ))}

        </div>

      </div>
    </section>
  )
}

export default Instructors
