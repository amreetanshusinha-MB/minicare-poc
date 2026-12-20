import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { usePatients } from '../api/queries'
import { EmptyState, ErrorMessage, Loading } from '../components/states'
import { formatDate, formatGender } from '../lib/format'

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** Staff list (patient:read). Search is done by the API (?search=). */
export function PatientsPage() {
  const [search, setSearch] = useState('')
  const patients = usePatients(useDebounced(search, 250))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-500">Everyone registered at the clinic.</p>
        </div>
        <div className="w-full sm:w-72">
          <label className="label" htmlFor="patient-search">Search</label>
          <input
            id="patient-search"
            className="input"
            type="search"
            placeholder="Name, e.g. sharma"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <section className="card overflow-hidden">
        {patients.isPending && <Loading />}
        {patients.error && <div className="p-4"><ErrorMessage error={patients.error} /></div>}
        {patients.data?.length === 0 && <EmptyState>No patients match “{search}”.</EmptyState>}
        {patients.data && patients.data.length > 0 && (
          <ul className={`divide-y divide-slate-100 ${patients.isFetching ? 'opacity-60' : ''}`}>
            {patients.data.map((p) => (
              <li key={p.id}>
                <Link to={`/patients/${p.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                  <div>
                    <p className="font-medium text-slate-900">{p.name}</p>
                    <p className="text-sm text-slate-500">
                      {formatGender(p.gender)} · {p.age} yrs · born {formatDate(p.dateOfBirth)}
                    </p>
                  </div>
                  <span className="text-slate-400" aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
