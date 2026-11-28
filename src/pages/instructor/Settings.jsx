import { useState } from 'react'
import { Save, Settings } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, Button, Notice } from './components/InstructorUI'

export default function InstructorSettings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/settings', {})
  const settings=data?.settings||{}
  const action=useApiAction()
  return <Page title="Instructor Settings" description="Manage your instructor account preferences." icon={Settings}>
    { loading ? <Panel title="Notification preferences"><p className="text-sm text-[#718075]">Loading settings...</p></Panel> : error ? <Panel title="Notification preferences"><p className="text-sm text-red-600">{error}</p><Button onClick={reload}>Retry</Button></Panel> : <SettingsForm key={`${settings.emailUpdates}-${settings.classAlerts}`} settings={settings} action={action} reload={reload} /> }
  </Page>
}

function SettingsForm({ settings, action, reload }) {
  const [emailUpdates,setEmailUpdates]=useState(settings.emailUpdates!==false)
  const [classAlerts,setClassAlerts]=useState(settings.classAlerts!==false)
  async function save(event) {
    event.preventDefault()
    const result=await action.run('/api/instructor/settings',{method:'PATCH',body:JSON.stringify({emailUpdates,classAlerts})})
    if(result) reload()
  }
  return (
    <Panel title="Notification preferences" description="Saved notification preferences for your instructor account.">
      <form onSubmit={save} className="max-w-xl space-y-5">
        <label className="flex items-center justify-between gap-4 text-sm text-[#435347]"><span><strong className="block">Email updates</strong><span className="text-xs text-[#879388]">Receive account and platform updates by email.</span></span><input type="checkbox" checked={emailUpdates} onChange={e=>setEmailUpdates(e.target.checked)} className="h-4 w-4 accent-[#47664A]"/></label>
        <label className="flex items-center justify-between gap-4 text-sm text-[#435347]"><span><strong className="block">Class alerts</strong><span className="text-xs text-[#879388]">Receive reminders about upcoming classes.</span></span><input type="checkbox" checked={classAlerts} onChange={e=>setClassAlerts(e.target.checked)} className="h-4 w-4 accent-[#47664A]"/></label>
        <Notice>{action.error}</Notice><Notice type="success">{action.success}</Notice>
        <Button disabled={action.loading}><Save size={16}/> Save settings</Button>
      </form>
    </Panel>
  )
}
