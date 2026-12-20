import { useRecords } from '../../api/queries'
import { formatDateTime } from '../../lib/format'
import { useMe } from '../../me/use-me'
import { EmptyState, ErrorMessage, Loading } from '../states'
import { RecordForm } from './RecordForm'

export function RecordsPanel({ patientId }: { patientId: string }) {
  const { can } = useMe()
  const records = useRecords(patientId)

  return (
    <div className="space-y-4">
      {can('record:write') && <RecordForm patientId={patientId} />}
      <section className="card divide-y divide-slate-100" aria-label="Medical records">
        {records.isPending && <Loading />}
        {records.error && <div className="p-4"><ErrorMessage error={records.error} /></div>}
        {records.data?.length === 0 && <EmptyState>No records yet.</EmptyState>}
        {records.data?.map((record) => (
          <article key={record.id} className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  record.type === 'DIAGNOSIS' ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'
                }`}
              >
                {record.type === 'DIAGNOSIS' ? 'Diagnosis' : 'Note'}
              </span>
              <h3 className="font-medium text-slate-900">{record.title}</h3>
            </div>
            <p className="mt-2 text-sm whitespace-pre-line text-slate-700">{record.content}</p>
            <p className="mt-2 text-xs text-slate-500">
              Dr. {record.authorName} · {formatDateTime(record.createdAt)}
            </p>
          </article>
        ))}
      </section>
    </div>
  )
}
