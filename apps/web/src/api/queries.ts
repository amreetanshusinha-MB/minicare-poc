import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateRecordInput,
  CreateVitalsInput,
  MedicalRecord,
  PatientListItem,
  PatientProfile,
  VitalSign,
} from './types'
import { useApi } from './use-api'

export const queryKeys = {
  patients: (search: string) => ['patients', search] as const,
  patient: (id: string) => ['patient', id] as const,
  ownPatient: ['patient', 'me'] as const,
  records: (patientId: string) => ['records', patientId] as const,
  vitals: (patientId: string) => ['vitals', patientId] as const,
}

export function usePatients(search: string) {
  const api = useApi()
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
  return useQuery({
    queryKey: queryKeys.patients(search.trim()),
    queryFn: ({ signal }) => api<PatientListItem[]>(`/patients${query}`, { signal }),
    placeholderData: (previous) => previous,
  })
}

export function usePatient(id: string) {
  const api = useApi()
  return useQuery({
    queryKey: queryKeys.patient(id),
    queryFn: ({ signal }) => api<PatientProfile>(`/patients/${encodeURIComponent(id)}`, { signal }),
  })
}

export function useOwnPatient() {
  const api = useApi()
  return useQuery({
    queryKey: queryKeys.ownPatient,
    queryFn: ({ signal }) => api<PatientProfile>('/patients/me', { signal }),
  })
}

export function useRecords(patientId: string) {
  const api = useApi()
  return useQuery({
    queryKey: queryKeys.records(patientId),
    queryFn: ({ signal }) => api<MedicalRecord[]>(`/patients/${patientId}/records?limit=50`, { signal }),
  })
}

export function useVitals(patientId: string) {
  const api = useApi()
  return useQuery({
    queryKey: queryKeys.vitals(patientId),
    queryFn: ({ signal }) => api<VitalSign[]>(`/patients/${patientId}/vitals?limit=50`, { signal }),
  })
}

export function useCreateRecord(patientId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateRecordInput) =>
      api<MedicalRecord>(`/patients/${patientId}/records`, { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.records(patientId) }),
  })
}

export function useCreateVitals(patientId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateVitalsInput) =>
      api<VitalSign>(`/patients/${patientId}/vitals`, { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.vitals(patientId) }),
  })
}
