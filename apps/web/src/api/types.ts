/** Response shapes of the MiniCare API (see docs/api.md). */

export type Persona = 'doctor' | 'nurse' | 'patient'

export type Permission =
  | 'patient:read'
  | 'patient:read:own'
  | 'record:read'
  | 'record:read:own'
  | 'record:write'
  | 'vitals:write'

/** GET /api/me: the source of truth for every UI permission decision. */
export interface Me {
  sub: string
  username: string
  name: string | null
  email: string | null
  roles: Persona[]
  permissions: Permission[]
  patientId: string | null
}

export type Gender = 'MALE' | 'FEMALE' | 'OTHER'
export type RecordType = 'NOTE' | 'DIAGNOSIS'

export interface PatientListItem {
  id: string
  name: string
  gender: Gender
  dateOfBirth: string
  age: number
}

export interface PatientProfile extends PatientListItem {
  firstName: string
  lastName: string
  phone: string | null
  bloodGroup: string | null
  hasLogin: boolean
  createdAt: string
  updatedAt: string
}

export interface MedicalRecord {
  id: string
  patientId: string
  type: RecordType
  title: string
  content: string
  authorId: string
  authorName: string
  createdAt: string
}

export interface VitalSign {
  id: string
  patientId: string
  systolic: number
  diastolic: number
  pulse: number
  temperatureC: number
  spo2: number | null
  recordedById: string
  recordedByName: string
  recordedAt: string
}

export interface CreateRecordInput {
  type: RecordType
  title: string
  content: string
}

export interface CreateVitalsInput {
  systolic: number
  diastolic: number
  pulse: number
  temperatureC: number
  spo2?: number
}
