import { useState } from 'react'
import { CalendarClock, Clock, Plus, Trash2 } from 'lucide-react'
import {
  Button,
  ConfirmDialog,
  DataState,
  Field,
  Notice,
  Page,
  Panel,
  SelectField,
} from './components/InstructorUI'
import { useApiAction, useApiData } from './components/instructorUtils'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function InstructorAvailability() {
  const { data, loading, error, reload } = useApiData('/api/instructor/availability', {})
  const slots = Array.isArray(data) ? data : data?.availability || []
  const [day, setDay] = useState('Monday')
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const action = useApiAction()

  async function addSlot(event) {
    event.preventDefault()
    const result = await action.run(
      '/api/instructor/availability',
      {
        method: 'POST',
        body: JSON.stringify({ day, start, end }),
      },
      'Availability window added.',
    )
    if (result) reload()
  }

  async function confirmDeleteSlot() {
    if (!deleteTarget) return
    const result = await action.run(
      `/api/instructor/availability/${deleteTarget.id}`,
      { method: 'DELETE' },
      'Availability slot removed.',
    )
    setDeleteTarget(null)
    if (result) reload()
  }

  return (
    <Page
      eyebrow="TEACHING WINDOWS"
      title="Weekly Availability"
      description="Set your recurring weekly hours so your scheduled sessions stay aligned with studio availability."
      icon={CalendarClock}
    >
      <Panel
        title="Add weekly window"
        description="Pick a weekday and time interval (24-hour format)."
        icon={Plus}
      >
        <form onSubmit={addSlot} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <SelectField label="Weekday" value={day} onChange={(event) => setDay(event.target.value)}>
            {DAYS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectField>
          <Field
            label="Start time"
            type="time"
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
          <Field
            label="End time"
            type="time"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
          <Button type="submit" loading={action.loading}>
            <Plus size={16} /> Add Slot
          </Button>
        </form>
        <Notice>{action.error}</Notice>
        <Notice type="success">{action.success}</Notice>
      </Panel>

      <Panel
        title="Weekly schedule grid"
        description="Click + on any weekday to preselect that day above."
        icon={Clock}
      >
        <DataState
          loading={loading}
          error={error}
          empty={false}
          onRetry={reload}
        />

        {!loading && !error && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {DAYS.map((weekday) => {
              const daySlots = slots
                .filter((s) => s.day === weekday)
                .sort((a, b) => String(a.start).localeCompare(String(b.start)))
              const isSelected = day === weekday

              return (
                <div
                  key={weekday}
                  className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary-tint/25'
                      : 'border-border-hairline bg-canvas/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-hairline">
                      <span className="font-heading text-sm font-semibold text-text">
                        {weekday.slice(0, 3)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDay(weekday)}
                        title={`Preselect ${weekday}`}
                        className="w-6 h-6 rounded-lg bg-elevated hover:bg-primary-tint text-muted hover:text-primary flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    {daySlots.length ? (
                      <ul className="mt-2.5 space-y-2">
                        {daySlots.map((slot) => (
                          <li
                            key={slot.id}
                            className="group flex items-center justify-between gap-1 rounded-xl border border-border-subtle bg-surface px-2.5 py-2 text-xs font-medium text-text"
                          >
                            <span className="truncate">
                              {slot.start} – {slot.end}
                            </span>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(slot)}
                              aria-label={`Delete ${weekday} ${slot.start}-${slot.end} slot`}
                              className="p-1 rounded-md text-text-subtle hover:text-rose hover:bg-rose-tint transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 size={13} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-center text-[11px] text-text-subtle">No slots</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteSlot}
        title="Delete availability slot?"
        description={`Remove ${deleteTarget?.day} (${deleteTarget?.start} – ${deleteTarget?.end}) from your weekly availability?`}
        confirmLabel="Remove Slot"
        loading={action.loading}
      />
    </Page>
  )
}
