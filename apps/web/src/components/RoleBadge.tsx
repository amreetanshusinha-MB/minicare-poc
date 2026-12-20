import type { Persona } from '../api/types'

const styles: Record<Persona, string> = {
  doctor: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  nurse: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  patient: 'bg-amber-100 text-amber-800 ring-amber-200',
}

export function RoleBadge({ persona }: { persona: Persona }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${styles[persona]}`}>
      {persona}
    </span>
  )
}
