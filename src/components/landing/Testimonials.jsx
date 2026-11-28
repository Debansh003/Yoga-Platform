
import { Star, Quote } from 'lucide-react'

function Testimonials() {
  const testimonials = [
    {
      name: 'Meera Krishnan',
      role: 'Member for 14 Months • Bangalore',
      rating: 5,
      avatar:
        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80',
      content:
        'ZenFlow completely transformed my desk posture and chronic lower back stiffness. The live alignment cues from Aria and Marcus feel just as personal and attentive as an in-person private studio.',
    },
    {
      name: 'Dr. Julian Harris',
      role: 'Practitioner for 8 Months • London',
      rating: 5,
      avatar:
        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
      content:
        'As a surgeon working unpredictable 12-hour shifts, having the freedom to join a 30-minute calming breathwork flow before dawn or wind down at midnight has been instrumental to my mental balance.',
    },
    {
      name: 'Ananya Deshmukh',
      role: 'Member for 2 Years • Mumbai',
      rating: 5,
      avatar:
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
      content:
        'The consistency tracking and streak badges kept me committed when my motivation wavered. ZenFlow isn’t just another video library—it’s an encouraging, deeply grounded sanctuary.',
    },
  ]

  return (
    <section className="relative border-t border-[#E9E2D0]/60 bg-[#F4F7F4]/40 py-14 sm:py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Heading */}

        <div className="mx-auto mb-10 max-w-3xl space-y-3 text-center sm:mb-16 sm:space-y-4 md:mb-20">

          <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
            Member Reflections
          </span>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
            What Our Members Say
          </h2>

          <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
            Real stories of quiet transformation, renewed vitality,
            and mindful grounding from practitioners across the globe.
          </p>

        </div>

        {/* Testimonials */}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 sm:gap-8">

          {testimonials.map((testimonial) => (
            <div
              key={testimonial.name}
              className="relative flex flex-col justify-between rounded-2xl border border-[#E9E2D0] bg-white p-6 shadow-sm transition-all duration-300 hover:border-[#6B8F71]/40 hover:shadow-xl sm:rounded-3xl sm:p-8"
            >

              <div className="space-y-3 sm:space-y-4">

                {/* Quote icon */}

                <Quote
                  className="h-7 w-7 rotate-180 text-[#6B8F71]/30 sm:h-8 sm:w-8"
                />

                {/* Star rating */}

                <div className="flex gap-1 text-amber-500">
                  {[...Array(testimonial.rating)].map((_, index) => (
                    <Star
                      key={index}
                      className="h-4 w-4 fill-current"
                    />
                  ))}
                </div>

                {/* Testimonial */}

                <p className="text-xs font-light italic leading-relaxed text-[#292D2A]/80 sm:text-sm">
                  &ldquo;{testimonial.content}&rdquo;
                </p>

              </div>

              {/* Author */}

              <div className="mt-5 flex items-center gap-3 border-t border-[#E9E2D0]/60 pt-4 sm:mt-6 sm:gap-3.5 sm:pt-6">

                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#6B8F71]/30 bg-[#E9E2D0]/40">

                  <img
                    src={testimonial.avatar}
                    alt={testimonial.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />

                </div>

                <div className="min-w-0">

                  <h4 className="font-heading text-xs font-bold text-[#233D32] sm:text-sm">
                    {testimonial.name}
                  </h4>

                  <p className="text-[10px] font-light text-[#292D2A]/60 sm:text-[11px]">
                    {testimonial.role}
                  </p>

                </div>

              </div>

            </div>
          ))}

        </div>

      </div>
    </section>
  )
}

export default Testimonials
