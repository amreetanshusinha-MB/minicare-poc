import { useVitals } from '../../api/queries'
import { formatDateTime } from '../../lib/format'
import { useMe } from '../../me/use-me'
import { EmptyState, ErrorMessage, Loading } from '../states'
import { VitalsForm } from './VitalsForm'

export function VitalsPanel({ patientId }: { patientId: string }) {
  const { can } = useMe()
  const vitals = useVitals(patientId)

  return (
    <div className="space-y-4">
      {can('vitals:write') && <VitalsForm patientId={patientId} />}
      <section className="card overflow-x-auto" aria-label="Vital signs">
        {vitals.isPending && <Loading />}
        {vitals.error && <div className="p-4"><ErrorMessage error={vitals.error} /></div>}
        {vitals.data?.length === 0 && <EmptyState>No vitals recorded yet.</EmptyState>}
        {vitals.data && vitals.data.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Recorded</th>
                <th className="px-4 py-3 font-medium">BP (mmHg)</th>
                <th className="px-4 py-3 font-medium">Pulse</th>
                <th className="px-4 py-3 font-medium">Temp</th>
                <th className="px-4 py-3 font-medium">SpO₂</th>
                <th className="px-4 py-3 font-medium">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vitals.data.map((v, index) => (
                <tr key={v.id} className={index === 0 ? 'bg-teal-50/70 font-medium' : undefined}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {formatDateTime(v.recordedAt)}
                    {index === 0 && (
                      <span className="ml-2 rounded bg-teal-700 px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase">
                        Latest
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{v.systolic}/{v.diastolic}</td>
                  <td className="px-4 py-3">{v.pulse} bpm</td>
                  <td className="px-4 py-3">{v.temperatureC.toFixed(1)} °C</td>
                  <td className="px-4 py-3">{v.spo2 === null ? '—' : `${v.spo2}%`}</td>
                  <td className="px-4 py-3 text-slate-600">{v.recordedByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
