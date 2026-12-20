import type { CreateRecordInput, CreateVitalsInput, RecordType } from '../api/types'

/** Client-side checks that mirror the API (UX only: the API validates again). */
export type FieldErrors<K extends string> = Partial<Record<K, string>>

export type VitalsField = 'systolic' | 'diastolic' | 'pulse' | 'temperatureC' | 'spo2'
export type VitalsForm = Record<VitalsField, string>

function parseInt(value: string): number | undefined {
  return /^\s*-?\d+\s*$/.test(value) ? Number(value) : undefined
}

function checkInt(value: string, min: number, max: number, label: string): string | undefined {
  const n = parseInt(value)
  if (value.trim() === '') return `${label} is required`
  if (n === undefined) return `${label} must be a whole number`
  if (n < min || n > max) return `${label} must be between ${min} and ${max}`
  return undefined
}

export function validateVitals(
  form: VitalsForm,
): { ok: true; value: CreateVitalsInput } | { ok: false; errors: FieldErrors<VitalsField> } {
  const errors: FieldErrors<VitalsField> = {}
  errors.systolic = checkInt(form.systolic, 50, 260, 'Systolic')
  errors.diastolic = checkInt(form.diastolic, 30, 160, 'Diastolic')
  errors.pulse = checkInt(form.pulse, 20, 250, 'Pulse')

  if (!errors.systolic && !errors.diastolic && Number(form.diastolic) >= Number(form.systolic)) {
    errors.diastolic = 'Diastolic must be lower than systolic'
  }

  const temp = form.temperatureC.trim()
  if (temp === '') errors.temperatureC = 'Temperature is required'
  else if (!/^\d{2}(\.\d)?$/.test(temp)) errors.temperatureC = 'Temperature must be like 36.8 (one decimal)'
  else if (Number(temp) < 30 || Number(temp) > 45) errors.temperatureC = 'Temperature must be between 30.0 and 45.0'

  if (form.spo2.trim() !== '') errors.spo2 = checkInt(form.spo2, 50, 100, 'SpO₂')

  const failed = Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<VitalsField>
  if (Object.keys(failed).length > 0) return { ok: false, errors: failed }

  return {
    ok: true,
    value: {
      systolic: Number(form.systolic),
      diastolic: Number(form.diastolic),
      pulse: Number(form.pulse),
      temperatureC: Number(temp),
      ...(form.spo2.trim() !== '' ? { spo2: Number(form.spo2) } : {}),
    },
  }
}

export type RecordField = 'title' | 'content'

export function validateRecord(form: {
  type: RecordType
  title: string
  content: string
}): { ok: true; value: CreateRecordInput } | { ok: false; errors: FieldErrors<RecordField> } {
  const title = form.title.trim()
  const content = form.content.trim()
  const errors: FieldErrors<RecordField> = {}
  if (title.length < 1) errors.title = 'Title is required'
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters'
  if (content.length < 1) errors.content = 'Content is required'
  else if (content.length > 5000) errors.content = 'Content must be at most 5000 characters'
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { type: form.type, title, content } }
}
