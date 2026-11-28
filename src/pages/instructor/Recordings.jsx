
import { Clapperboard } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable } from './components/InstructorUI'

export default function InstructorRecordings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/recordings', {})
  const rows=Array.isArray(data)?data:data?.recordings||[];
  return <Page title="Recordings" description="Find recordings of your completed classes." icon={Clapperboard}>
    { <Panel title="Class recordings"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'title',label:'Recording'},{key:'className',label:'Class'},{key:'createdAt',label:'Recorded'},{key:'url',label:'Video',render:r=>r.url?<a className="text-[#47664A] underline" href={r.url} target="_blank" rel="noreferrer">Watch</a>:'—'}]}/>}</Panel> }
  </Page>
}
