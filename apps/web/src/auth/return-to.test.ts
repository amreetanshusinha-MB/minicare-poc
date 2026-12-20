import { describe, expect, it } from 'vitest'
import { safeReturnTo } from './return-to'

describe('safeReturnTo', () => {
  it('returns same-origin paths', () => {
    expect(safeReturnTo({ returnTo: '/patients/abc?tab=vitals' })).toBe('/patients/abc?tab=vitals')
  })

  it.each([undefined, null, {}, { returnTo: 42 }])('falls back to "/" for %s', (state) => {
    expect(safeReturnTo(state)).toBe('/')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'patients', '/callback?code=x'])(
    'blocks open redirects / loops: %s',
    (returnTo) => {
      expect(safeReturnTo({ returnTo })).toBe('/')
    },
  )
})
