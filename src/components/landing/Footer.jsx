
import { Link } from 'react-router-dom'
import { Mail, MapPin, Heart } from 'lucide-react'

function Footer() {
  const currentYear = new Date().getFullYear()

  const quickLinks = [
    { label: 'Home', href: '/' },
    { label: 'Programs & Classes', href: '#classes' },
    { label: 'Membership Plans', href: '#membership' },
    { label: 'Meet Instructors', href: '#instructors' },
    { label: 'About Our Sanctuary', href: '#about' },
  ]

  const classStyles = [
    'Hatha Alignment',
    'Dynamic Vinyasa',
    'Power & Core Flow',
    'Meditation & Breath',
    'Restorative Yin Yoga',
    'Beginners Intensive',
  ]

  const socialLinks = [
    {
      label: 'Instagram',
      url: 'https://instagram.com',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
        </svg>
      ),
    },
    {
      label: 'YouTube',
      url: 'https://youtube.com',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      ),
    },
    {
      label: 'X / Twitter',
      url: 'https://twitter.com',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      label: 'LinkedIn',
      url: 'https://linkedin.com',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.761-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
        </svg>
      ),
    },
  ]

  return (
    <footer className="border-t border-[#233D32] bg-[#1A2F26] pb-8 pt-12 text-[#F8F7F2]/80 sm:pb-12 sm:pt-16">

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Main footer */}

        <div className="grid grid-cols-1 gap-8 border-b border-white/10 pb-8 sm:grid-cols-2 sm:gap-10 sm:pb-12 lg:grid-cols-5">

          {/* Brand */}

          <div className="space-y-4 sm:col-span-2">

            <Link to="/" className="group flex items-center gap-3">

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#6B8F71] text-[#F8F7F2] shadow-sm">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3c-1.5 3-4 6-4 9a4 4 0 0 0 8 0c0-3-2.5-6-4-9z" />
                  <path d="M7 10c-2.5 1.5-4 4-4 6.5A4.5 4.5 0 0 0 7.5 21c3 0 4.5-2 4.5-5" />
                  <path d="M17 10c2.5 1.5 4 4 4 6.5A4.5 4.5 0 0 1 16.5 21c-3 0-4.5-2-4.5-5" />
                </svg>
              </div>

              <span className="font-heading text-2xl font-bold tracking-tight text-white">
                ZenFlow
              </span>

            </Link>

            <p className="max-w-sm text-sm font-light leading-relaxed text-[#F8F7F2]/70">
              ZenFlow is a premium digital sanctuary offering live,
              expert-led yoga and mindfulness practices designed to
              cultivate balance, vitality, and inner serenity.
            </p>

            {/* Social links */}

            <div className="flex items-center gap-3 pt-2">

              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-[#6B8F71]"
                >
                  {social.icon}
                </a>
              ))}

            </div>

          </div>

          {/* Quick links */}

          <div className="space-y-3">

            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h3>

            <ul className="space-y-2 text-sm font-light">

              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}

              <li>
                <Link
                  to="/login"
                  className="transition-colors hover:text-white"
                >
                  Member Portal
                </Link>
              </li>

            </ul>

          </div>

          {/* Class styles */}

          <div className="space-y-3">

            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Class Styles
            </h3>

            <ul className="space-y-2 text-sm font-light">

              {classStyles.map((style) => (
                <li key={style}>
                  <a
                    href="#classes"
                    className="transition-colors hover:text-white"
                  >
                    {style}
                  </a>
                </li>
              ))}

            </ul>

          </div>

          {/* Contact */}

          <div className="space-y-3">

            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Contact & Studio
            </h3>

            <ul className="space-y-2.5 text-sm font-light">

              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#6B8F71]" />
                <a
                  href="mailto:support@zenflow.yoga"
                  className="hover:text-white"
                >
                  support@zenflow.yoga
                </a>
              </li>

              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#6B8F71]" />
                <span>108 Prana Way, Rishikesh, UK</span>
              </li>

              <li className="pt-2 text-xs leading-relaxed text-[#F8F7F2]/60">
                Daily interactive live stream schedules broadcast
                across global timezones.
              </li>

            </ul>

          </div>

        </div>

        {/* Copyright and legal links */}

        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-center text-xs text-[#F8F7F2]/60 md:flex-row md:text-left">

          <p>
            © {currentYear} ZenFlow Yoga Platform. All rights reserved.
          </p>

          <p className="flex flex-wrap items-center justify-center gap-1.5">
            Developed by{' '}
            <a
              href="https://github.com/Debansh003"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-white underline underline-offset-2 transition-colors hover:text-[#6B8F71]"
            >
              Debansh Deb
            </a>

            <span>•</span>

            <span className="flex items-center gap-1">
              Built with
              <Heart className="h-3 w-3 fill-current text-[#6B8F71]" />
              using React & Supabase
            </span>
          </p>

          <div className="flex items-center gap-6">

            <Link to="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>

            <Link to="/terms" className="hover:text-white">
              Terms & Conditions
            </Link>

          </div>

        </div>

      </div>

    </footer>
  )
}

export default Footer
