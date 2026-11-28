
import { Star } from 'lucide-react'
import { useApiData, Page, Panel, DataState, Metric } from './components/InstructorUI'

export default function InstructorReviews() {
  const { data, loading, error, reload } = useApiData('/api/instructor/reviews', {})
  const rows=Array.isArray(data)?data:data?.reviews||[];const avg=data?.averageRating;
  return <Page title="Student Reviews" description="Read feedback and ratings from students." icon={Star}>
    { <><Metric label="Average rating" value={avg??'—'} detail="Based on available student feedback" icon={Star}/><Panel title="Reviews"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<div className="space-y-3">{rows.map((r,i)=><article key={r.id??i} className="rounded-xl border border-[#E8EDE6] p-4"><div className="flex justify-between gap-3"><strong className="text-sm text-[#344438]">{r.studentName||'Student'}</strong><span className="text-sm text-amber-600">{r.rating ? `${r.rating}/5 ★` : 'No rating'}</span></div><p className="mt-2 text-sm leading-6 text-[#718075]">{r.comment||r.review||'No written comment.'}</p><p className="mt-2 text-xs text-[#98A298]">{r.createdAt||r.date||''}</p></article>)}</div>}</Panel></> }
  </Page>
}
