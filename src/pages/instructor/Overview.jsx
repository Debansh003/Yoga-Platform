
import { CalendarDays, LayoutDashboard, Star, Users, Wallet } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable, Metric } from './components/InstructorUI'

export default function InstructorOverview() {
  const { data, loading, error, reload } = useApiData('/api/instructor/overview', {})
  const summary = data?.summary || data || {}; const sessions = data?.upcomingSessions || data?.sessions || []; 
  return <Page title="Instructor Overview" description="A snapshot of your teaching activity and upcoming work." icon={LayoutDashboard}>
    { <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Upcoming classes" value={summary.upcomingClasses ?? summary.upcoming ?? '—'} icon={CalendarDays}/><Metric label="Total students" value={summary.totalStudents ?? '—'} icon={Users}/><Metric label="Average rating" value={summary.averageRating ?? '—'} icon={Star}/><Metric label="Monthly earnings" value={summary.monthlyEarnings ?? '—'} icon={Wallet}/></div><Panel title="Upcoming sessions"><DataState loading={loading} error={error} empty={!sessions.length} onRetry={reload}/>{!loading&&!error&&sessions.length>0&&<DataTable rows={sessions} columns={[{key:'title',label:'Class'},{key:'startsAt',label:'Starts'},{key:'studentsCount',label:'Students'},{key:'status',label:'Status'}]}/>}</Panel></> }
  </Page>
}
