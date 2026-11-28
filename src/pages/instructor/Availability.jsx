import { useState } from 'react'
import { CalendarClock, Plus } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, Button, Field, SelectField, Notice, DataState, DataTable } from './components/InstructorUI'

export default function InstructorAvailability() {
  const { data, loading, error, reload } = useApiData('/api/instructor/availability', {})
  const slots = Array.isArray(data) ? data : data?.availability || []
  const [day, setDay] = useState('Monday')
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const action = useApiAction()

  async function addSlot(event) {
    event.preventDefault()
    const result = await action.run('/api/instructor/availability', {
      method: 'POST',
      body: JSON.stringify({ day, start, end }),
    })
    if (result) reload()
  }

  async function deleteSlot(id) {
    if (!window.confirm('Delete this availability slot?')) return
    const result = await action.run(`/api/instructor/availability/${id}`, { method: 'DELETE' })
    if (result) reload()
  }

  return (
    <Page title="Availability" description="Manage the time windows when students can book your classes." icon={CalendarClock}>
      <Panel title="Add availability">
        <form onSubmit={addSlot} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <SelectField label="Day" value={day} onChange={(event) => setDay(event.target.value)}>
            {['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </SelectField>
          <Field label="Start time" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
          <Field label="End time" type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
          <Button disabled={action.loading}><Plus size={16} /> Add slot</Button>
        </form>
        <Notice>{action.error}</Notice>
        <Notice type="success">{action.success}</Notice>
      </Panel>
      <Panel title="Saved availability">
        <DataState loading={loading} error={error} empty={!slots.length} onRetry={reload} />
        {!loading && !error && slots.length > 0 && (
          <DataTable
            rows={slots}
            columns={[
              { key: 'day', label: 'Day' },
              { key: 'start', label: 'From' },
              { key: 'end', label: 'To' },
              { key: 'id', label: 'Action', render: (row) => (
                <button type="button" onClick={() => deleteSlot(row.id)} className="text-sm font-semibold text-red-700">Delete</button>
              ) },
            ]}
          />
        )}
      </Panel>
    </Page>
  )
}
