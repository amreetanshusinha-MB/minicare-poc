import type { Persona } from '../api/types'
import { RoleBadge } from '../components/RoleBadge'

/** DEV ONLY (lazy-loaded behind import.meta.env.DEV): seeded Keycloak demo users. */
const personas: { username: string; persona: Persona; name: string; sees: string }[] = [
  { username: 'doctor1', persona: 'doctor', name: 'Dr. Asha Mehta', sees: 'All patients; adds notes & diagnoses' },
  { username: 'nurse1', persona: 'nurse', name: 'Ravi Kulkarni', sees: 'All patients; records vitals' },
  { username: 'patient1', persona: 'patient', name: 'Neha Sharma', sees: 'Only her own record (read-only)' },
  { username: 'patient2', persona: 'patient', name: 'Arjun Verma', sees: 'Only his own record (read-only)' },
]

export default function DemoPersonas() {
  return (
    <section className="card mt-16 max-w-3xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 bg-amber-50 px-5 py-3">
        <h2 className="text-sm font-semibold text-amber-900">Demo personas</h2>
        <span className="text-xs font-medium text-amber-800">DEV only · password for all: <code>Passw0rd!</code></span>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs tracking-wide text-slate-500 uppercase">
          <tr>
            <th className="px-5 py-2 font-medium">Username</th>
            <th className="px-5 py-2 font-medium">Role</th>
            <th className="px-5 py-2 font-medium">Name</th>
            <th className="px-5 py-2 font-medium">Can</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {personas.map((p) => (
            <tr key={p.username}>
              <td className="px-5 py-2.5 font-mono text-slate-900">{p.username}</td>
              <td className="px-5 py-2.5"><RoleBadge persona={p.persona} /></td>
              <td className="px-5 py-2.5 text-slate-700">{p.name}</td>
              <td className="px-5 py-2.5 text-slate-600">{p.sees}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
