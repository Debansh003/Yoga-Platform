import { useState } from 'react'
import { Bell, Mail, Save, Settings } from 'lucide-react'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  DataState,
  Notice,
  Page,
  Panel,
} from './components/InstructorUI'
import { useApiAction, useApiData } from './components/instructorUtils'

export default function InstructorSettings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/settings', {})
  const settings = data?.settings || {}
  const action = useApiAction()

  return (
    <Page
      eyebrow="PREFERENCES"
      title="Instructor Settings"
      description="Control how ZenFlow keeps you informed about upcoming sessions and studio activity."
      icon={Settings}
    >
      {loading || error ? (
        <Panel title="Notification preferences" icon={Bell}>
          <DataState loading={loading} error={error} empty={false} onRetry={reload} />
        </Panel>
      ) : (
        <SettingsForm
          key={`${settings.emailUpdates}-${settings.classAlerts}`}
          settings={settings}
          action={action}
          reload={reload}
        />
      )}
    </Page>
  )
}

function SettingsForm({ settings, action, reload }) {
  const toast = useToast()
  const [emailUpdates, setEmailUpdates] = useState(settings.emailUpdates !== false)
  const [classAlerts, setClassAlerts] = useState(settings.classAlerts !== false)

  async function save(event) {
    event.preventDefault()
    const result = await action.run(
      '/api/instructor/settings',
      {
        method: 'PATCH',
        body: JSON.stringify({ emailUpdates, classAlerts }),
      },
      'Preferences saved.',
    )
    if (result) {
      toast.success('Settings saved', 'Your instructor notification preferences were updated.')
      reload()
    }
  }

  return (
    <Panel
      title="Notification preferences"
      description="Choose which studio reminders and email summaries you receive."
      icon={Bell}
    >
      <form onSubmit={save} className="max-w-2xl space-y-4">
        <ToggleCard
          icon={Mail}
          title="Email updates"
          description="Receive account announcements, payout notices, and schedule summaries via email."
          checked={emailUpdates}
          onChange={setEmailUpdates}
        />

        <ToggleCard
          icon={Bell}
          title="Class reminders & alerts"
          description="Get timely reminders before your live sessions begin and when roster changes occur."
          checked={classAlerts}
          onChange={setClassAlerts}
        />

        <Notice>{action.error}</Notice>
        <Notice type="success">{action.success}</Notice>

        <div className="pt-2">
          <Button type="submit" loading={action.loading}>
            <Save size={16} /> Save Settings
          </Button>
        </div>
      </form>
    </Panel>
  )
}

function ToggleCard({ icon: Icon, title, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-hairline bg-canvas/50 p-4">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
          <Icon size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold text-text">{title}</p>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">{description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-primary' : 'bg-border-subtle'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
            checked ? 'translate-x-5.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  )
}
