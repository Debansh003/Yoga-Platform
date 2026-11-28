
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X, Sparkles } from 'lucide-react'

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }

    window.addEventListener('scroll', handleScroll)

    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Classes', href: '#classes' },
    { label: 'Membership', href: '#membership' },
    { label: 'Instructors', href: '#instructors' },
    { label: 'About Us', href: '#about' },
    { label: 'Contact', href: '#contact' },
  ]

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-[#F8F7F2]/95 backdrop-blur-md shadow-sm border-b border-[#E9E2D0]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center justify-between">

          <a href="#home" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#233D32] text-[#F8F7F2]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6"
              >
                <path d="M12 3c-1.5 3-4 6-4 9a4 4 0 0 0 8 0c0-3-2.5-6-4-9z" />
                <path d="M7 10c-2.5 1.5-4 4-4 6.5A4.5 4.5 0 0 0 7.5 21c3 0 4.5-2 4.5-5" />
                <path d="M17 10c2.5 1.5 4 4 4 6.5A4.5 4.5 0 0 1 16.5 21c-3 0-4.5-2-4.5-5" />
              </svg>
            </div>

            <div className="flex flex-col">
              <span className="font-heading text-2xl font-semibold leading-none text-[#233D32]">
                ZenFlow
              </span>
              <span className="mt-1 text-[10px] font-medium uppercase tracking-widest text-[#6B8F71]">
                Yoga Sanctuary
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="relative py-2 text-sm font-medium text-[#292D2A]/80 transition-colors hover:text-[#233D32] after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-[#6B8F71] after:transition-all hover:after:w-full"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:block">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-full bg-[#233D32] px-6 py-2.5 text-sm font-medium text-[#F8F7F2] shadow-sm transition hover:bg-[#6B8F71]"
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-xl p-2 text-[#233D32] hover:bg-[#E9E2D0]/50 md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="space-y-3 border-b border-[#E9E2D0] bg-[#F8F7F2]/95 px-4 pb-6 pt-3 shadow-xl backdrop-blur-md md:hidden">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-xl px-4 py-3 text-sm font-medium text-[#292D2A] hover:bg-[#E9E2D0]/60"
            >
              {link.label}
            </a>
          ))}

          <Link
            to="/login"
            onClick={() => setMobileMenuOpen(false)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#233D32] px-5 py-3 font-semibold text-[#F8F7F2]"
          >
            <Sparkles size={16} />
            Get Started
          </Link>
        </div>
      )}
    </header>
  )
}

export default Navbar
