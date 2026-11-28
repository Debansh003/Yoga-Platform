import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, AlertCircle, RefreshCw, Inbox } from 'lucide-react'
import { apiRequest as centralizedApiRequest } from '../../../lib/api'

export async function apiRequest(path, options = {}) {
  return centralizedApiRequest(path, options)
}

export function useApiData(path, initialValue = []) {
  const [data, setData] = useState(initialValue)
  const [loading, setLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    if (!path) return
    setLoading(true)
    setError('')
    try { setData(await apiRequest(path)) }
    catch (err) { setError(err.message || 'Unable to load data') }
    finally { setLoading(false) }
  }, [path])
  useEffect(() => { reload() }, [reload])
  return { data, setData, loading, error, reload }
}

export function useApiAction() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const run = async (path, options = {}) => {
    setLoading(true); setError(''); setSuccess('')
    try { const result = await apiRequest(path, options); setSuccess('Saved successfully.'); return result }
    catch (err) { setError(err.message || 'The action could not be completed.'); return null }
    finally { setLoading(false) }
  }
  return { run, loading, error, success, setError, setSuccess }
}

export function Page({ title, description, icon: Icon, actions, children }) {
  return <main className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">{Icon && <span className="rounded-2xl bg-[#E8EFE5] p-3 text-[#47664A]"><Icon size={22}/></span>}<div><h1 className="font-outfit text-2xl font-semibold text-[#29352F] sm:text-3xl">{title}</h1><p className="mt-1 max-w-2xl text-sm text-[#718075]">{description}</p></div></div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>{children}
  </main>
}
export function Panel({ title, description, actions, children, className = '' }) {
  return <section className={`rounded-2xl border border-[#E1E8DE] bg-white p-5 shadow-sm ${className}`}><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div>{title && <h2 className="font-outfit text-lg font-semibold text-[#29352F]">{title}</h2>}{description && <p className="mt-1 text-sm text-[#7B887D]">{description}</p>}</div>{actions}</div>{children}</section>
}
export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = variant === 'primary' ? 'bg-[#47664A] text-white hover:bg-[#38543B]' : variant === 'danger' ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'border border-[#DCE5D9] bg-white text-[#435347] hover:bg-[#F5F8F3]'
  return <button className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`} {...props}>{children}</button>
}
export function Field({ label, className = '', ...props }) {
  return <label className={`block space-y-1.5 text-sm font-medium text-[#435347] ${className}`}>{label}<input className="w-full rounded-xl border border-[#DCE5D9] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#789779] focus:ring-2 focus:ring-[#E5EEE2]" {...props}/></label>
}
export function SelectField({ label, children, className = '', ...props }) {
  return <label className={`block space-y-1.5 text-sm font-medium text-[#435347] ${className}`}>{label}<select className="w-full rounded-xl border border-[#DCE5D9] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#789779]" {...props}>{children}</select></label>
}
export function Notice({ children, type = 'error' }) {
  if (!children) return null
  return <div role="status" className={`flex items-start gap-2 rounded-xl p-3 text-sm ${type === 'error' ? 'bg-red-50 text-red-700' : 'bg-[#EDF5EA] text-[#426247]'}`}>{type === 'error' ? <AlertCircle size={17}/> : null}<span>{children}</span></div>
}
export function DataState({ loading, error, empty, onRetry }) {
  if (loading) return <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#718075]"><LoaderCircle className="animate-spin" size={18}/> Loading…</div>
  if (error) return <div className="space-y-3 py-8 text-center"><Notice>{error}</Notice><Button variant="secondary" onClick={onRetry}><RefreshCw size={15}/> Try again</Button></div>
  if (empty) return <div className="flex flex-col items-center py-10 text-center text-[#879388]"><Inbox size={28}/><p className="mt-2 text-sm">No records to display yet.</p></div>
  return null
}
export function Metric({ label, value, detail, icon: Icon }) {
  return <div className="rounded-2xl border border-[#E1E8DE] bg-white p-4"><div className="flex items-center justify-between text-sm text-[#718075]"><span>{label}</span>{Icon && <Icon size={18}/>}</div><p className="mt-3 font-outfit text-2xl font-semibold text-[#29352F]">{value ?? '—'}</p>{detail && <p className="mt-1 text-xs text-[#879388]">{detail}</p>}</div>
}
export function DataTable({ columns, rows, emptyText = 'No records found.' }) {
  if (!rows?.length) return <div className="py-8 text-center text-sm text-[#879388]">{emptyText}</div>
  return <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-[#E8EDE6] text-xs uppercase tracking-wide text-[#829084]">{columns.map(c=><th key={c.key} className="px-3 py-3 font-semibold">{c.label}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={row.id ?? i} className="border-b border-[#F0F3EE] last:border-0">{columns.map(c=><td key={c.key} className="px-3 py-3 text-[#4F5D52]">{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>
}
export function EmptyHint({ children }) { return <p className="rounded-xl bg-[#F6F8F4] p-4 text-sm leading-6 text-[#718075]">{children}</p> }
