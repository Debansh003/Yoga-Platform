
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Star,
} from 'lucide-react'

function Hero() {
  return (
    <section
      id="home"
      className="relative overflow-hidden pb-20 pt-28 sm:pt-36 md:pb-28"
    >
      <div className="pointer-events-none absolute left-1/2 top-1/4 -z-10 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-[#E9E2D0]/40 blur-3xl" />

      <div className="pointer-events-none absolute right-10 top-1/3 -z-10 h-80 w-80 rounded-full bg-[#6B8F71]/10 blur-2xl" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">

        {/* LEFT CONTENT */}

        <div className="space-y-7 text-center lg:col-span-7 lg:text-left">

          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#6B8F71]/20 bg-[#E9E2D0]/60 px-4 py-2 text-xs font-medium tracking-wide text-[#233D32] sm:text-sm">
            <Sparkles size={16} className="shrink-0 text-[#6B8F71]" />
            Find Your Balance • Transform Your Life
          </div>

          <h1 className="font-heading text-4xl font-bold leading-tight tracking-tight text-[#233D32] sm:text-5xl lg:text-6xl">
            Discover Your{' '}
            <span className="font-normal italic text-[#6B8F71]">
              Inner Peace
            </span>{' '}
            Through Yoga
          </h1>

          <p className="mx-auto max-w-2xl text-base font-light leading-relaxed text-[#292D2A]/80 sm:text-xl lg:mx-0">
            Build a healthier, stronger, and more mindful lifestyle
            with expert-led yoga classes designed for every level.
          </p>

          <div className="flex flex-col items-center justify-center gap-4 pt-2 sm:flex-row lg:justify-start">

            <Link
              to="/login"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#233D32] px-8 py-4 text-sm font-semibold text-[#F8F7F2] shadow-md transition-all hover:bg-[#6B8F71] hover:shadow-lg sm:w-auto sm:text-base"
            >
              Get Started
              <ArrowRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

            <a
              href="#classes"
              className="inline-flex w-full items-center justify-center rounded-full border border-[#233D32]/20 bg-[#F8F7F2]/60 px-8 py-4 text-sm font-medium text-[#233D32] transition hover:border-[#233D32] hover:bg-white sm:w-auto sm:text-base"
            >
              Explore Classes
            </a>

          </div>

          {/* TRUST HIGHLIGHTS */}

          <div className="flex flex-col flex-wrap items-center justify-center gap-4 border-t border-[#E9E2D0]/80 pt-7 text-xs text-[#292D2A]/70 sm:flex-row sm:gap-6 sm:text-sm lg:justify-start">

            <div className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-[#6B8F71]" />
              100+ Live & On-Demand Classes
            </div>

            <div className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-[#6B8F71]" />
              Certified Global Instructors
            </div>

            <div className="flex items-center gap-1.5 font-medium text-[#233D32]">
              <div className="flex text-amber-500">
                {[...Array(5)].map((_, index) => (
                  <Star
                    key={index}
                    size={14}
                    fill="currentColor"
                  />
                ))}
              </div>
              4.9/5 from 15k+ Yogis
            </div>

          </div>
        </div>

        {/* RIGHT IMAGE */}

        <div className="relative flex justify-center pt-4 lg:col-span-5 lg:pt-0">

          <div className="relative w-full max-w-md">

            <div className="absolute -inset-3 -z-10 rotate-[-2deg] rounded-[2.5rem] border-2 border-dashed border-[#6B8F71]/30" />

            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-[#E9E2D0] bg-[#E9E2D0]/30 shadow-2xl">

              <img
                src="https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80"
                alt="Woman practicing yoga in a peaceful studio"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-105"
              />

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#233D32]/40 via-transparent to-transparent" />

            </div>

            {/* DAILY SCHEDULE CARD */}

            <div className="absolute -bottom-5 left-2 right-2 flex items-center gap-3 rounded-2xl border border-[#E9E2D0] bg-[#F8F7F2]/95 p-4 shadow-xl backdrop-blur-md sm:-left-4 sm:right-auto">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6B8F71]/15 text-[#6B8F71]">
                <Sparkles size={20} />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#292D2A]/60">
                  Daily Schedule
                </p>

                <p className="text-sm font-semibold text-[#233D32]">
                  Morning & Evening Live
                </p>
              </div>

            </div>

            {/* CERTIFICATION CARD */}

            <div className="absolute -right-4 -top-5 hidden items-center gap-3 rounded-2xl bg-[#233D32] p-4 text-[#F8F7F2] shadow-xl sm:flex">

              <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />

              <span className="text-xs font-medium tracking-wide">
                500h E-RYT Certified
              </span>

            </div>

          </div>
        </div>

      </div>
    </section>
  )
}

export default Hero
