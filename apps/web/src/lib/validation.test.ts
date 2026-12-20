import { describe, expect, it } from 'vitest'
import { validateRecord, validateVitals, type VitalsForm } from './validation'

const valid: VitalsForm = { systolic: '120', diastolic: '80', pulse: '72', temperatureC: '36.8', spo2: '' }

describe('validateVitals (mirrors the API rules)', () => {
  it('accepts valid input and omits empty SpO₂', () => {
    expect(validateVitals(valid)).toEqual({
      ok: true,
      value: { systolic: 120, diastolic: 80, pulse: 72, temperatureC: 36.8 },
    })
    expect(validateVitals({ ...valid, spo2: '98' })).toMatchObject({ ok: true, value: { spo2: 98 } })
  })

  it.each([
    ['systolic', '49'], ['systolic', '261'],
    ['diastolic', '29'],
    ['pulse', '19'], ['pulse', '251'],
    ['temperatureC', '29.9'], ['temperatureC', '45.1'], ['temperatureC', '36.75'],
    ['spo2', '49'], ['spo2', '101'],
  ] as const)('rejects %s = %s', (field, value) => {
    const result = validateVitals({ ...valid, [field]: value })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[field]).toBeDefined()
  })

  it('rejects diastolic >= systolic', () => {
    const result = validateVitals({ ...valid, systolic: '110', diastolic: '120' })
    expect(result).toEqual({ ok: false, errors: { diastolic: 'Diastolic must be lower than systolic' } })
  })

  it('requires whole numbers for pressures and pulse', () => {
    expect(validateVitals({ ...valid, pulse: '72.5' })).toMatchObject({ ok: false })
  })
})

describe('validateRecord', () => {
  it('trims and limits title/content', () => {
    expect(validateRecord({ type: 'NOTE', title: '  Hi ', content: ' x ' })).toEqual({
      ok: true,
      value: { type: 'NOTE', title: 'Hi', content: 'x' },
    })
    expect(validateRecord({ type: 'NOTE', title: '   ', content: 'x' })).toMatchObject({ ok: false })
    expect(validateRecord({ type: 'NOTE', title: 'x'.repeat(121), content: 'x' })).toMatchObject({ ok: false })
  })
})
