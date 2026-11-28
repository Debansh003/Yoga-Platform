
import { Bell } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, DataState, Button } from './components/InstructorUI'

export default function InstructorNotifications() {
  const { data, loading, error, reload } = useApiData('/api/instructor/notifications', {})
  const rows=Array.isArray(data)?data:data?.notifications||[];
  const action=useApiAction();
  async function markRead(id){const result=await action.run(`/api/instructor/notifications/${id}/read`,{method:'PATCH'});if(result)reload()}
  async function markAll(){const result=await action.run('/api/instructor/notifications/read-all',{method:'PATCH'});if(result)reload()}
  return <Page title="Notifications" description="Review account, class and student updates." icon={Bell}>
    { <Panel title="Recent notifications" actions={rows.some((item)=>!item.read)?<Button onClick={markAll} disabled={action.loading}>Mark all read</Button>:null}><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<div className="divide-y divide-[#EEF2EC]">{rows.map((n,i)=><article key={n.id??i} className="py-4"><div className="flex justify-between gap-3"><h3 className="font-medium text-[#344438]">{n.title||n.type||'Notification'}</h3><span className="text-xs text-[#879388]">{n.createdAt?new Date(n.createdAt).toLocaleString('en-IN'):''}</span></div><p className="mt-1 text-sm text-[#718075]">{n.message||n.body||''}</p>{!n.read&&<button type="button" onClick={()=>markRead(n.id)} className="mt-2 text-xs font-semibold text-[#47664A]">Mark read</button>}</article>)}</div>}</Panel> }
  </Page>
}
