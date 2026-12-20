import { describe, expect, it } from 'vitest'
import { ME } from '../test/fixtures'
import { can, canAny, displayName, homePathFor, primaryPersona } from './permissions'

describe('can / canAny', () => {
  it('reads permissions from /me only', () => {
    expect(can(ME.doctor, 'record:write')).toBe(true)
    expect(can(ME.nurse, 'record:write')).toBe(false)
    expect(can(ME.nurse, 'vitals:write')).toBe(true)
    expect(can(ME.patient, 'patient:read')).toBe(false)
    expect(can(ME.patient, 'patient:read:own')).toBe(true)
  })

  it('is false while /me is not loaded', () => {
    expect(can(undefined, 'patient:read')).toBe(false)
  })

  it('canAny is any-of, like the API', () => {
    expect(canAny(ME.patient, ['patient:read', 'patient:read:own'])).toBe(true)
    expect(canAny(ME.patient, ['patient:read', 'record:write'])).toBe(false)
  })
})

describe('homePathFor', () => {
  it('sends staff to the patient list and patients to My health', () => {
    expect(homePathFor(ME.doctor)).toBe('/patients')
    expect(homePathFor(ME.nurse)).toBe('/patients')
    expect(homePathFor(ME.patient)).toBe('/my-health')
    expect(homePathFor({ ...ME.patient, permissions: [] })).toBe('/not-allowed')
  })
})

describe('displayName / primaryPersona', () => {
  it('adds "Dr." for doctors only', () => {
    expect(displayName(ME.doctor)).toBe('Dr. Asha Mehta')
    expect(displayName(ME.nurse)).toBe('Ravi Kulkarni')
    expect(displayName({ ...ME.patient, name: null })).toBe('patient1')
  })

  it('picks the persona for the badge', () => {
    expect(primaryPersona(ME.nurse)).toBe('nurse')
    expect(primaryPersona(undefined)).toBeUndefined()
  })
})
