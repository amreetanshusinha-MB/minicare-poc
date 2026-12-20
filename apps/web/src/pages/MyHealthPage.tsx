import { useOwnPatient } from '../api/queries'
import { PatientChart } from '../components/patient/PatientChart'
import { ErrorMessage, Loading } from '../components/states'

/** The patient's own chart (patient:read:own), read-only: patients have no write permissions. */
export function MyHealthPage() {
  const patient = useOwnPatient()
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Your health record at MiniCare. Read-only.</p>
      {patient.isPending && <Loading />}
      {patient.error && <ErrorMessage error={patient.error} />}
      {patient.data && <PatientChart patient={patient.data} />}
    </div>
  )
}
