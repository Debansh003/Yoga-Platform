
import { useState } from 'react'
import { BookOpen, Plus } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, DataState, DataTable, Field, SelectField, Button, Notice } from './components/InstructorUI'

export default function InstructorClasses() {
  const { data, loading, error, reload } = useApiData('/api/instructor/classes', {})
  const rows=Array.isArray(data)?data:data?.classes||[];
  const action = useApiAction()
  const [form, setForm] = useState({ title: '', description: '', style: 'HATHA', level: 'ALL_LEVELS', durationMin: 60, capacity: 30 })

  async function createClass(event) {
    event.preventDefault()
    const result = await action.run('/api/instructor/classes', { method: 'POST', body: JSON.stringify({ ...form, durationMin: Number(form.durationMin), capacity: Number(form.capacity) }) })
    if (result) {
      setForm({ title: '', description: '', style: 'HATHA', level: 'ALL_LEVELS', durationMin: 60, capacity: 30 })
      reload()
    }
  }

  async function archiveClass(id) {
    if (!window.confirm('Archive this class?')) return
    const result = await action.run(`/api/instructor/classes/${id}`, { method: 'DELETE' })
    if (result) reload()
  }

  return <Page title="My Classes" description="View and manage the classes assigned to your instructor account." icon={BookOpen}>
    { <>
      <Panel title="Create a class">
        <form onSubmit={createClass} className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" required value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})}/>
          <SelectField label="Style" value={form.style} onChange={(e)=>setForm({...form,style:e.target.value})}>{['HATHA','VINYASA','YIN','ASHTANGA','POWER','PRENATAL','MEDITATION','BREATHWORK'].map((value)=><option key={value}>{value}</option>)}</SelectField>
          <Field label="Description" required value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})}/>
          <SelectField label="Level" value={form.level} onChange={(e)=>setForm({...form,level:e.target.value})}>{['ALL_LEVELS','BEGINNER','INTERMEDIATE','ADVANCED'].map((value)=><option key={value}>{value}</option>)}</SelectField>
          <Field label="Duration (minutes)" type="number" min="15" max="180" value={form.durationMin} onChange={(e)=>setForm({...form,durationMin:e.target.value})}/>
          <Field label="Capacity" type="number" min="1" max="500" value={form.capacity} onChange={(e)=>setForm({...form,capacity:e.target.value})}/>
          <div className="sm:col-span-2"><Button disabled={action.loading}><Plus size={16}/> Create class</Button></div>
        </form>
        <Notice>{action.error}</Notice>
        <Notice type="success">{action.success}</Notice>
      </Panel>
      <Panel title="Classes" description="Your assigned and published classes."><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'title',label:'Class'},{key:'style',label:'Style'},{key:'level',label:'Level'},{key:'durationMin',label:'Duration (min)'},{key:'isActive',label:'Active',render:(row)=>row.isActive?'Yes':'Archived'},{key:'id',label:'Action',render:(row)=>row.isActive?<button type="button" onClick={()=>archiveClass(row.id)} className="text-sm font-semibold text-red-700">Archive</button>:null}]}/>}</Panel>
    </> }
  </Page>
}
