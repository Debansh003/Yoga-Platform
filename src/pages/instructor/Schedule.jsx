
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Plus } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, DataState, DataTable, Field, SelectField, Button, Notice } from './components/InstructorUI'

export default function InstructorSchedule() {
  const { data, loading, error, reload } = useApiData('/api/instructor/sessions', {})
  const classesData = useApiData('/api/instructor/classes', {})
  const action = useApiAction()
  const rows=(Array.isArray(data)?data:data?.sessions||[]).slice().sort((a,b)=>new Date(a.startsAt||a.date)-new Date(b.startsAt||b.date))
  const classes=Array.isArray(classesData.data)?classesData.data:classesData.data?.classes||[]
  const [classId,setClassId]=useState('')
  const [date,setDate]=useState('')
  const [startTime,setStartTime]=useState('09:00')
  const [endTime,setEndTime]=useState('10:00')
  const [capacity,setCapacity]=useState(30)

  async function createSession(event) {
    event.preventDefault()
    if (!classId || !date) {
      action.setError('Select a class and date.')
      return
    }
    const startsAt=new Date(`${date}T${startTime}`)
    const endsAt=new Date(`${date}T${endTime}`)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      action.setError('End time must be after start time.')
      return
    }
    const result=await action.run('/api/instructor/sessions',{
      method:'POST',
      body:JSON.stringify({classId,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),capacity:Number(capacity)})
    })
    if(result) reload()
  }

  async function cancelSession(id) {
    const reason=window.prompt('Cancellation reason','Schedule change')
    if(!reason) return
    const result=await action.run(`/api/instructor/sessions/${id}/cancel`,{
      method:'POST',
      body:JSON.stringify({reason})
    })
    if(result) reload()
  }

  return <Page title="Teaching Schedule" description="See your upcoming teaching sessions in chronological order." icon={CalendarDays}>
    { <>
      <Panel title="Create session">
        <form onSubmit={createSession} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <SelectField label="Class" value={classId} onChange={(event)=>setClassId(event.target.value)}>
            <option value="">Select a class</option>
            {classes.filter((item)=>item.isActive).map((item)=><option key={item.id} value={item.id}>{item.title}</option>)}
          </SelectField>
          <Field label="Date" type="date" value={date} onChange={(event)=>setDate(event.target.value)} />
          <Field label="Start time" type="time" value={startTime} onChange={(event)=>setStartTime(event.target.value)} />
          <Field label="End time" type="time" value={endTime} onChange={(event)=>setEndTime(event.target.value)} />
          <Field label="Capacity" type="number" min="1" max="500" value={capacity} onChange={(event)=>setCapacity(event.target.value)} />
          <div className="lg:col-span-5"><Button disabled={action.loading}><Plus size={16}/> Create session</Button></div>
        </form>
        <Notice>{action.error}</Notice>
        <Notice type="success">{action.success}</Notice>
      </Panel>
      <Panel title="Schedule"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'startsAt',label:'Date and time',render:(row)=>new Date(row.startsAt).toLocaleString('en-IN')},{key:'title',label:'Class'},{key:'bookedCount',label:'Students'},{key:'status',label:'Status'},{key:'id',label:'Actions',render:(row)=>row.status==='CANCELLED'?null:<div className="flex flex-col gap-2"><Link to={`/instructor/attendance/${row.id}`} className="text-sm font-semibold text-[#47664A] underline">Manage attendance</Link><button type="button" onClick={()=>cancelSession(row.id)} className="text-left text-sm font-semibold text-red-700">Cancel</button></div>}]}/>}</Panel>
    </> }
  </Page>
}
