import { Clock, XCircle, PauseCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function InstructorAccountStatus({ status }) {
  const config = {
    PENDING: {
      icon: Clock,
      title: 'Instructor application pending',
      text: 'Your application is awaiting administrator review.',
      link: '/dashboard/instructor-application',
      linkText: 'View application',
    },
    REJECTED: {
      icon: XCircle,
      title: 'Instructor application rejected',
      text: 'Your application was not approved. You may revise and resubmit it.',
      link: '/dashboard/instructor-application',
      linkText: 'Resubmit application',
    },
    SUSPENDED: {
      icon: PauseCircle,
      title: 'Instructor account suspended',
      text: 'Your instructor access is paused until an administrator reinstates the account.',
      link: '/',
      linkText: 'Return home',
    },
  }
  const item = config[status] || config.SUSPENDED
  const Icon = item.icon

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
      <section className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <Icon className="mx-auto w-8 h-8 text-[var(--primary-sage)]" />
        <h1 className="mt-4 font-outfit text-2xl font-bold text-[var(--text-primary)]">{item.title}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{item.text}</p>
        <Link to={item.link} className="mt-6 inline-flex rounded-xl bg-[var(--primary-sage)] px-4 py-2.5 text-sm font-semibold text-white">
          {item.linkText}
        </Link>
      </section>
    </main>
  )
}
