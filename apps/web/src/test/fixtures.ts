import type { Me } from '../api/types'

/** /api/me responses for the seeded personas (as the real API returns them). */
export const ME = {
  doctor: {
    sub: '11111111-1111-4111-8111-111111111111',
    username: 'doctor1',
    name: 'Asha Mehta',
    email: 'doctor1@minicare.local',
    roles: ['doctor'],
    permissions: ['patient:read', 'record:read', 'record:write'],
    patientId: null,
  },
  nurse: {
    sub: '22222222-2222-4222-8222-222222222222',
    username: 'nurse1',
    name: 'Ravi Kulkarni',
    email: 'nurse1@minicare.local',
    roles: ['nurse'],
    permissions: ['patient:read', 'record:read', 'vitals:write'],
    patientId: null,
  },
  patient: {
    sub: '33333333-3333-4333-8333-333333333331',
    username: 'patient1',
    name: 'Neha Sharma',
    email: 'patient1@minicare.local',
    roles: ['patient'],
    permissions: ['patient:read:own', 'record:read:own'],
    patientId: 'a1000000-0000-4000-8000-000000000001',
  },
} satisfies Record<string, Me>
