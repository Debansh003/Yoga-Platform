
import { FolderOpen } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable } from './components/InstructorUI'

export default function InstructorResources() {
  const { data, loading, error, reload } = useApiData('/api/instructor/resources', {})
  const rows=Array.isArray(data)?data:data?.resources||[];
  return <Page title="Teaching Resources" description="Access teaching materials and resources shared with instructors." icon={FolderOpen}>
    { <Panel title="Resources"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'title',label:'Resource'},{key:'type',label:'Type'},{key:'updatedAt',label:'Updated'},{key:'url',label:'Open',render:r=>r.url?<a href={r.url} target="_blank" rel="noreferrer" className="text-[#47664A] underline">Open resource</a>:'—'}]}/>}</Panel> }
  </Page>
}
