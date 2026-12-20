import type { PatientProfile } from '../../api/types'
import { formatDate, formatGender } from '../../lib/format'

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{value}</dd>
    </div>
  )
}

export function ProfileCard({ patient }: { patient: PatientProfile }) {
  return (
    <section className="card p-6" aria-label="Patient profile">
      <div className="flex items-center gap-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-teal-100 text-lg font-semibold text-teal-800">
          {patient.firstName[0]}
          {patient.lastName[0]}
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{patient.name}</h1>
          <p className="text-sm text-slate-500">
            {formatGender(patient.gender)} · {patient.age} years
          </p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="Date of birth" value={formatDate(patient.dateOfBirth)} />
        <Field label="Blood group" value={patient.bloodGroup ?? '—'} />
        <Field label="Phone" value={patient.phone ?? '—'} />
        <Field label="Portal login" value={patient.hasLogin ? 'Yes' : 'No'} />
      </dl>
    </section>
  )
}
