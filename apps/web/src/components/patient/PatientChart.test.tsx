import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Me, PatientProfile } from '../../api/types'
import { MeContext } from '../../me/use-me'
import { can } from '../../me/permissions'
import { ME } from '../../test/fixtures'
import { PatientChart } from './PatientChart'

// The API is mocked: these tests are about what the UI shows per permission.
const api = vi.fn()
vi.mock('../../api/use-api', () => ({ useApi: () => api }))

const patient: PatientProfile = {
  id: 'a1000000-0000-4000-8000-000000000001',
  name: 'Neha Sharma',
  firstName: 'Neha',
  lastName: 'Sharma',
  gender: 'FEMALE',
  dateOfBirth: '1991-03-14',
  age: 35,
  phone: null,
  bloodGroup: 'B+',
  hasLogin: true,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

function renderAs(me: Me) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MeContext.Provider value={{ me, isLoading: false, error: null, can: (p) => can(me, p) }}>
        <PatientChart patient={patient} />
      </MeContext.Provider>
    </QueryClientProvider>,
  )
}

describe('PatientChart per persona', () => {
  beforeEach(() => {
    api.mockReset().mockResolvedValue([])
  })

  it('doctor sees the "Add note / diagnosis" form', async () => {
    renderAs(ME.doctor)
    expect(await screen.findByRole('form', { name: 'Add note or diagnosis' })).toBeInTheDocument()
  })

  it('nurse does not see the record form, but sees "Record vitals" on the Vitals tab', async () => {
    renderAs(ME.nurse)
    await screen.findByText('No records yet.')
    expect(screen.queryByRole('form', { name: 'Add note or diagnosis' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Vitals' }))
    expect(await screen.findByRole('form', { name: 'Record vitals' })).toBeInTheDocument()
  })

  it('doctor does not see the vitals form', async () => {
    renderAs(ME.doctor)
    await userEvent.click(screen.getByRole('tab', { name: 'Vitals' }))
    await screen.findByText('No vitals recorded yet.')
    expect(screen.queryByRole('form', { name: 'Record vitals' })).not.toBeInTheDocument()
  })

  it('patient sees a read-only chart (no forms at all)', async () => {
    renderAs(ME.patient)
    await screen.findByText('No records yet.')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Vitals' }))
    await screen.findByText('No vitals recorded yet.')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })
})
