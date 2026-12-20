import { useState } from 'react'
import type { PatientProfile } from '../../api/types'
import { ProfileCard } from './ProfileCard'
import { RecordsPanel } from './RecordsPanel'
import { VitalsPanel } from './VitalsPanel'

type Tab = 'records' | 'vitals'

/** Profile + Records/Vitals tabs. Forms appear only for users with write permissions. */
export function PatientChart({ patient }: { patient: PatientProfile }) {
  const [tab, setTab] = useState<Tab>('records')
  const tabClass = (t: Tab) =>
    `border-b-2 px-1 pb-3 text-sm font-medium ${
      tab === t ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'
    }`

  return (
    <div className="space-y-6">
      <ProfileCard patient={patient} />
      <div role="tablist" className="flex gap-6 border-b border-slate-200">
        <button role="tab" aria-selected={tab === 'records'} className={tabClass('records')} onClick={() => setTab('records')}>
          Records
        </button>
        <button role="tab" aria-selected={tab === 'vitals'} className={tabClass('vitals')} onClick={() => setTab('vitals')}>
          Vitals
        </button>
      </div>
      <div role="tabpanel">
        {tab === 'records' ? <RecordsPanel patientId={patient.id} /> : <VitalsPanel patientId={patient.id} />}
      </div>
    </div>
  )
}
