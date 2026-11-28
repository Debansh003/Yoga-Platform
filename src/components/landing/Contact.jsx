
import { Mail, MapPin, Clock } from 'lucide-react'

function Contact() {
  const contactDetails = [
    {
      icon: Mail,
      title: 'Email Assistance',
      description: 'We respond promptly within 24 business hours.',
      detail: 'support@zenflow.yoga',
      type: 'email',
    },
    {
      icon: Clock,
      title: 'Live Studio Hours',
      description: 'Classes running 7 days a week across timezones.',
      detail: 'Daily 5:30 AM – 9:30 PM IST',
      type: 'text',
    },
    {
      icon: MapPin,
      title: 'Sanctuary Headquarters',
      description: 'Virtual streams with studios in Rishikesh & Bengaluru.',
      detail: '108 Prana Way, Rishikesh, UK',
      type: 'text',
    },
  ]

  return (
    <section
      id="contact"
      className="relative bg-[#F8F7F2] py-14 sm:py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Heading */}

        <div className="mx-auto mb-10 max-w-3xl space-y-3 text-center sm:mb-16 sm:space-y-4">

          <span className="text-xs font-semibold uppercase tracking-widest text-[#6B8F71] sm:text-sm">
            We Are Here To Assist You
          </span>

          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#233D32] sm:text-4xl lg:text-5xl">
            Connect With Our Team
          </h2>

          <p className="text-sm font-light leading-relaxed text-[#292D2A]/75 sm:text-lg">
            Have questions regarding personalized yoga plans, corporate
            memberships, or technical onboarding? Our support guides are
            ready to assist.
          </p>

        </div>

        {/* Contact information cards */}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 sm:gap-8">

          {contactDetails.map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="flex flex-col items-center space-y-3 rounded-2xl border border-[#E9E2D0] bg-white p-6 text-center shadow-sm transition-all hover:border-[#6B8F71]/40 hover:shadow-lg sm:rounded-3xl sm:p-8"
              >

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E9E2D0]/50 text-[#233D32] sm:h-12 sm:w-12 sm:rounded-2xl">
                  <Icon size={23} strokeWidth={1.8} />
                </div>

                <h3 className="font-heading text-base font-semibold text-[#233D32] sm:text-lg">
                  {item.title}
                </h3>

                <p className="text-xs font-light text-[#292D2A]/70">
                  {item.description}
                </p>

                {item.type === 'email' ? (
                  <a
                    href="mailto:support@zenflow.yoga"
                    className="break-all pt-1 text-xs font-semibold text-[#6B8F71] hover:underline sm:pt-2 sm:text-sm"
                  >
                    {item.detail}
                  </a>
                ) : (
                  <p className="pt-1 text-xs font-semibold text-[#233D32] sm:pt-2 sm:text-sm">
                    {item.detail}
                  </p>
                )}

              </div>
            )
          })}

        </div>

      </div>
    </section>
  )
}

export default Contact
