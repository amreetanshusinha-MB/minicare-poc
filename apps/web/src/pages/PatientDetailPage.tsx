import { Link, useParams } from 'react-router'
import { usePatient } from '../api/queries'
import { PatientChart } from '../components/patient/PatientChart'
import { ErrorMessage, Loading } from '../components/states'
import { useMe } from '../me/use-me'

/**
 * Any id is requested from the API as-is. A patient opening someone else's
 * id gets the API's 404 "Patient not found": the UI does not special-case it
 * (that is the IDOR demo; ownership is enforced server-side only).
 */
export function PatientDetailPage() {
  const { id = '' } = useParams()
  const { can } = useMe()
  const patient = usePatient(id)

  return (
    <div className="space-y-4">
      {can('patient:read') && (
        <Link to="/patients" className="text-sm font-medium text-teal-700 hover:underline">← All patients</Link>
      )}
      {patient.isPending && <Loading />}
      {patient.error && <ErrorMessage error={patient.error} />}
      {patient.data && <PatientChart patient={patient.data} />}
    </div>
  )
}
