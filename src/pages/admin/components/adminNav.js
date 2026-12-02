import {
  Activity,
  Award,
  BookOpen,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react'

export const ADMIN_NAV_GROUPS = [
  {
    groupName: 'Overview',
    items: [
      {
        id: 'overview',
        label: 'Executive Metrics',
        href: '/admin',
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    groupName: 'People & Governance',
    items: [
      {
        id: 'users',
        label: 'Users & Members',
        href: '/admin/users',
        icon: Users,
      },
      {
        id: 'instructors',
        label: 'Instructor Queue',
        href: '/admin/instructor-applications',
        icon: GraduationCap,
        badgeKey: 'pendingApplications',
      },
    ],
  },
  {
    groupName: 'Studio & Catalog',
    items: [
      {
        id: 'classes',
        label: 'Classes & Curriculum',
        href: '/admin/classes',
        icon: BookOpen,
      },
      {
        id: 'plans',
        label: 'Plans & Pricing',
        href: '/admin/plans',
        icon: CreditCard,
      },
      {
        id: 'coupons',
        label: 'Coupons & Promos',
        href: '/admin/coupons',
        icon: Ticket,
      },
      {
        id: 'certificates',
        label: 'Certificates & Templates',
        href: '/admin/certificates',
        icon: Award,
      },
    ],
  },
  {
    groupName: 'Finance & Ops',
    items: [
      {
        id: 'payments',
        label: 'Payments & Refunds',
        href: '/admin/payments',
        icon: ShieldCheck,
      },
      {
        id: 'health',
        label: 'Webhook Health',
        href: '/admin/health',
        icon: Activity,
      },
      {
        id: 'audit',
        label: 'Audit Ledger',
        href: '/admin/audit',
        icon: FileText,
      },
    ],
  },
]
