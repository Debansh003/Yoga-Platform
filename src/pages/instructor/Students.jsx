import { useState } from 'react'
import { Users } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable } from './components/InstructorUI'

export default function InstructorStudents() {
  const { data, loading, error, reload } = useApiData('/api/instructor/students', {})
  const rows=Array.isArray(data)?data:data?.students||[];const [query,setQuery]=useState('');const filtered=rows.filter(s=>`${s.name||''} ${s.level||''}`.toLowerCase().includes(query.toLowerCase()));
  return <Page title="My Students" description="View students enrolled in your classes." icon={Users}>
    { <Panel title="Students" actions={<input aria-label="Search students" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search students…" className="rounded-xl border border-[#DCE5D9] px-3 py-2 text-sm outline-none"/>}><DataState loading={loading} error={error} empty={!filtered.length} onRetry={reload}/>{!loading&&!error&&filtered.length>0&&<DataTable rows={filtered} columns={[{key:'name',label:'Student',render:r=>r.name||'—'},{key:'level',label:'Experience'},{key:'attendanceCount',label:'Attended'},{key:'lastAttendedAt',label:'Last session',render:r=>r.lastAttendedAt?new Date(r.lastAttendedAt).toLocaleString('en-IN'):'—'}]}/>}</Panel> }
  </Page>
}
