import { useState, type FormEvent } from 'react'
import { useCreateRecord } from '../../api/queries'
import type { RecordType } from '../../api/types'
import { validateRecord, type FieldErrors, type RecordField } from '../../lib/validation'
import { ErrorMessage } from '../states'

const empty = { type: 'NOTE' as RecordType, title: '', content: '' }

/** Doctors only (record:write). The author is set by the API from the token. */
export function RecordForm({ patientId }: { patientId: string }) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({})
  const create = useCreateRecord(patientId)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const result = validateRecord(form)
    if (!result.ok) return setErrors(result.errors)
    setErrors({})
    create.mutate(result.value, { onSuccess: () => setForm(empty) })
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5" aria-label="Add note or diagnosis" noValidate>
      <h3 className="font-semibold text-slate-900">Add note / diagnosis</h3>
      <fieldset disabled={create.isPending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <div>
            <label className="label" htmlFor="record-type">Type</label>
            <select
              id="record-type"
              className="input"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as RecordType })}
            >
              <option value="NOTE">Note</option>
              <option value="DIAGNOSIS">Diagnosis</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="record-title">Title</label>
            <input
              id="record-title"
              className="input"
              maxLength={120}
              value={form.title}
              aria-invalid={!!errors.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="record-content">Content</label>
          <textarea
            id="record-content"
            className="input min-h-28"
            maxLength={5000}
            value={form.content}
            aria-invalid={!!errors.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
          {errors.content && <p className="mt-1 text-xs text-red-600">{errors.content}</p>}
        </div>
        {create.error && <ErrorMessage error={create.error} />}
        {create.isSuccess && <p className="text-sm text-emerald-700">Saved.</p>}
        <button type="submit" className="btn-primary">
          {create.isPending ? 'Saving…' : 'Save entry'}
        </button>
      </fieldset>
    </form>
  )
}
