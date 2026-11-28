
import { Video } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable } from './components/InstructorUI'

export default function InstructorLive() {
  const { data, loading, error, reload } = useApiData('/api/instructor/sessions', {})
  const rows=Array.isArray(data)?data:data?.sessions||[];
  return <Page title="Live Sessions" description="View scheduled live classes and open their live-room links." icon={Video}>
    { <Panel title="Live sessions"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'title',label:'Session'},{key:'startsAt',label:'Start time'},{key:'status',label:'Status'},{key:'id',label:'Session ID',render:r=>r.id ? <a className="text-[#47664A] underline" href={`/instructor/live/${r.id}`}>Open session</a> : '—'}]}/>}</Panel> }
  </Page>
}
