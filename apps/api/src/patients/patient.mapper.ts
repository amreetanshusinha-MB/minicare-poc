import type { Patient } from '../generated/prisma/client.js';
import type { PatientListItemDto } from './dto/patient-list-item.dto.js';
import type { PatientProfileDto } from './dto/patient-profile.dto.js';

/** `@db.Date` values arrive as UTC midnight; keep just the calendar date. */
function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Age in whole years on `today` (UTC). */
export function ageOn(dateOfBirth: Date, today: Date = new Date()): number {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const birthdayPassed =
    today.getUTCMonth() > dateOfBirth.getUTCMonth() ||
    (today.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      today.getUTCDate() >= dateOfBirth.getUTCDate());
  if (!birthdayPassed) age -= 1;
  return age;
}

export function toPatientListItem(patient: Patient): PatientListItemDto {
  return {
    id: patient.id,
    name: `${patient.firstName} ${patient.lastName}`,
    gender: patient.gender,
    dateOfBirth: toIsoDate(patient.dateOfBirth),
    age: ageOn(patient.dateOfBirth),
  };
}

export function toPatientProfile(patient: Patient): PatientProfileDto {
  return {
    id: patient.id,
    firstName: patient.firstName,
    lastName: patient.lastName,
    name: `${patient.firstName} ${patient.lastName}`,
    gender: patient.gender,
    dateOfBirth: toIsoDate(patient.dateOfBirth),
    age: ageOn(patient.dateOfBirth),
    phone: patient.phone,
    bloodGroup: patient.bloodGroup,
    hasLogin: patient.keycloakUserId !== null,
    createdAt: patient.createdAt.toISOString(),
    updatedAt: patient.updatedAt.toISOString(),
  };
}
