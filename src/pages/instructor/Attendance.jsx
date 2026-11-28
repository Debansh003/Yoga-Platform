
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ClipboardCheck } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, DataState, DataTable, SelectField, Field, Button, Notice } from './components/InstructorUI'

export default function InstructorAttendance() {
  const { sessionId: routeSessionId } = useParams()
  const navigate = useNavigate()
  const sessionsData = useApiData('/api/instructor/sessions', {})
  const [selectedSession, setSelectedSession] = useState(routeSessionId || '')
  const activeSessionId = routeSessionId || selectedSession
  const rosterPath = activeSessionId ? `/api/instructor/sessions/${activeSessionId}/attendance` : null
  const rosterData = useApiData(rosterPath, {})
  const action = useApiAction()
  const sessions = sessionsData.data?.sessions || []
  const roster = rosterData.data?.roster || []

  function selectSession(event) {
    const id = event.target.value
    setSelectedSession(id)
    navigate(id ? `/instructor/attendance/${id}` : '/instructor/attendance', { replace: true })
  }

  async function updateAttendance(row, status, reason) {
    if (!reason || reason.trim().length < 4) {
      action.setError('A justification reason is required.')
      return
    }
    const result = await action.run(`/api/instructor/sessions/${activeSessionId}/attendance`, {
      method: 'PATCH',
      body: JSON.stringify({
        attendanceId: row.attendanceId || undefined,
        bookingId: row.bookingId,
        newStatus: status,
        overrideNote: reason,
      }),
    })
    if (result) rosterData.reload()
  }

  return <Page title="Attendance" description="Review attendance for the sessions you teach." icon={ClipboardCheck}>
    { <>
      <Panel title="Select a session">
        <DataState loading={sessionsData.loading} error={sessionsData.error} empty={!sessions.length} onRetry={sessionsData.reload} />
        {!sessionsData.loading && !sessionsData.error && sessions.length > 0 && (
          <SelectField label="Scheduled session" value={activeSessionId} onChange={selectSession}>
            <option value="">Select a session</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.title} - {new Date(session.startsAt).toLocaleString('en-IN')}
              </option>
            ))}
          </SelectField>
        )}
      </Panel>
      {activeSessionId && (
        <Panel title="Session attendance" description={rosterData.data?.session ? `${rosterData.data.session.title} · ${new Date(rosterData.data.session.startsAt).toLocaleString('en-IN')}` : undefined}>
          <Notice>{action.error}</Notice>
          <Notice type="success">{action.success}</Notice>
          <DataState loading={rosterData.loading} error={rosterData.error} empty={!roster.length} onRetry={rosterData.reload} />
          {!rosterData.loading && !rosterData.error && roster.length > 0 && (
            <DataTable
              rows={roster}
              columns={[
                { key: 'name', label: 'Student' },
                { key: 'attendanceStatus', label: 'Current status' },
                { key: 'bookingId', label: 'Update', render: (row) => <AttendanceUpdate row={row} onUpdate={updateAttendance} /> },
              ]}
            />
          )}
        </Panel>
      )}
    </> }
  </Page>
}

function AttendanceUpdate({ row, onUpdate }) {
  const [status, setStatus] = useState(row.attendanceStatus === 'SCHEDULED' ? 'ATTENDED' : row.attendanceStatus)
  const [reason, setReason] = useState('')
  return (
    <div className="flex min-w-[260px] flex-col gap-2">
      <SelectField label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="ATTENDED">Present</option>
        <option value="MISSED">Absent</option>
        <option value="LATE">Late</option>
        <option value="EXCUSED">Excused</option>
      </SelectField>
      <Field label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Required override reason" />
      <Button onClick={() => onUpdate(row, status, reason)}>Save</Button>
    </div>
  )
}
