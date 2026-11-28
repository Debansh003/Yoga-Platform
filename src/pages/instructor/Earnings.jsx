
import { CheckCircle2, Clock, Wallet } from 'lucide-react'
import { useApiData, Page, Panel, DataState, DataTable, Metric } from './components/InstructorUI'

export default function InstructorEarnings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/earnings', {})
  const summary=data?.summary||{};const rows=data?.payouts||data?.transactions||data?.earnings||[];
  const formatCurrency=(value)=>value===null||value===undefined?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value);
  return <Page title="Earnings" description="Track class revenue, payouts and payment history." icon={Wallet}>
    { <><div className="grid gap-4 sm:grid-cols-3"><Metric label="This month" value={formatCurrency(summary.thisMonth)} icon={Wallet}/><Metric label="Pending payouts" value={formatCurrency(summary.pendingPayout)} icon={Clock}/><Metric label="Completed payouts" value={formatCurrency(summary.completedPayout ?? summary.paid)} icon={CheckCircle2}/></div><Panel title="Payout history"><DataState loading={loading} error={error} empty={!rows.length} onRetry={reload}/>{!loading&&!error&&rows.length>0&&<DataTable rows={rows} columns={[{key:'period',label:'Period'},{key:'sessionsCount',label:'Sessions'},{key:'amount',label:'Amount',render:(row)=>formatCurrency(row.amount)},{key:'status',label:'Status'},{key:'paidAt',label:'Paid at',render:(row)=>row.paidAt?new Date(row.paidAt).toLocaleString('en-IN'):'—'}]}/>}</Panel></> }
  </Page>
}
