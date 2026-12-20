import { useState, type FormEvent } from 'react'
import { useCreateVitals } from '../../api/queries'
import { validateVitals, type FieldErrors, type VitalsField, type VitalsForm as Form } from '../../lib/validation'
import { ErrorMessage } from '../states'

const empty: Form = { systolic: '', diastolic: '', pulse: '', temperatureC: '', spo2: '' }

const fields: { name: VitalsField; label: string; placeholder: string; step?: string }[] = [
  { name: 'systolic', label: 'Systolic (mmHg)', placeholder: '120' },
  { name: 'diastolic', label: 'Diastolic (mmHg)', placeholder: '80' },
  { name: 'pulse', label: 'Pulse (bpm)', placeholder: '72' },
  { name: 'temperatureC', label: 'Temp (°C)', placeholder: '36.8', step: '0.1' },
  { name: 'spo2', label: 'SpO₂ (%) optional', placeholder: '98' },
]

/** Nurses only (vitals:write). The recorder is set by the API from the token. */
export function VitalsForm({ patientId }: { patientId: string }) {
  const [form, setForm] = useState<Form>(empty)
  const [errors, setErrors] = useState<FieldErrors<VitalsField>>({})
  const create = useCreateVitals(patientId)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const result = validateVitals(form)
    if (!result.ok) return setErrors(result.errors)
    setErrors({})
    create.mutate(result.value, { onSuccess: () => setForm(empty) })
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5" aria-label="Record vitals" noValidate>
      <h3 className="font-semibold text-slate-900">Record vitals</h3>
      <fieldset disabled={create.isPending} className="space-y-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {fields.map(({ name, label, placeholder, step }) => (
            <div key={name}>
              <label className="label" htmlFor={`vitals-${name}`}>{label}</label>
              <input
                id={`vitals-${name}`}
                className="input"
                type="number"
                inputMode="decimal"
                step={step ?? '1'}
                placeholder={placeholder}
                value={form[name]}
                aria-invalid={!!errors[name]}
                onChange={(e) => setForm({ ...form, [name]: e.target.value })}
              />
              {errors[name] && <p className="mt-1 text-xs text-red-600">{errors[name]}</p>}
            </div>
          ))}
        </div>
        {create.error && <ErrorMessage error={create.error} />}
        {create.isSuccess && <p className="text-sm text-emerald-700">Vitals recorded.</p>}
        <button type="submit" className="btn-primary">
          {create.isPending ? 'Saving…' : 'Save vitals'}
        </button>
      </fieldset>
    </form>
  )
}
