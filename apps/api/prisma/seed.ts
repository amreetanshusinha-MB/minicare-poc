/**
 * Idempotent seed: every row has a fixed UUID and is written with upsert,
 * so running it again restores the same data instead of duplicating it.
 * All clinical data is fictional.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type {
  Gender,
  RecordType,
} from '../src/generated/prisma/client.js';

const DOCTOR = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Asha Mehta', // no title: the UI adds "Dr." from the role
};
const NURSE = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Ravi Kulkarni',
};

interface SeedPatient {
  id: string;
  keycloakUserId: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string | null;
  bloodGroup: string | null;
  records: { id: string; type: RecordType; title: string; content: string; createdAt: string }[];
  vitals: {
    id: string;
    systolic: number;
    diastolic: number;
    pulse: number;
    temperatureC: string;
    spo2: number | null;
    recordedAt: string;
  }[];
}

const patients: SeedPatient[] = [
  {
    id: 'a1000000-0000-4000-8000-000000000001',
    keycloakUserId: '33333333-3333-4333-8333-333333333331', // patient1
    firstName: 'Neha',
    lastName: 'Sharma',
    dateOfBirth: '1991-03-14',
    gender: 'FEMALE',
    phone: '+91 90000 00001',
    bloodGroup: 'B+',
    records: [
      {
        id: 'b1000000-0000-4000-8000-000000000001',
        type: 'DIAGNOSIS',
        title: 'Iron-deficiency anaemia (mild)',
        content: 'Hb 10.8 g/dL. Start oral iron 100 mg daily for 3 months; recheck CBC in 8 weeks.',
        createdAt: '2026-10-02T09:30:00Z',
      },
      {
        id: 'b1000000-0000-4000-8000-000000000002',
        type: 'NOTE',
        title: 'Follow-up visit',
        content: 'Reports less fatigue. Tolerating iron well. Continue current plan.',
        createdAt: '2026-11-20T10:15:00Z',
      },
    ],
    vitals: [
      { id: 'c1000000-0000-4000-8000-000000000001', systolic: 112, diastolic: 74, pulse: 82, temperatureC: '36.7', spo2: 98, recordedAt: '2026-10-02T09:10:00Z' },
      { id: 'c1000000-0000-4000-8000-000000000002', systolic: 116, diastolic: 76, pulse: 76, temperatureC: '36.6', spo2: 99, recordedAt: '2026-11-20T09:55:00Z' },
    ],
  },
  {
    id: 'a1000000-0000-4000-8000-000000000002',
    keycloakUserId: '33333333-3333-4333-8333-333333333332', // patient2
    firstName: 'Arjun',
    lastName: 'Verma',
    dateOfBirth: '1984-08-22',
    gender: 'MALE',
    phone: '+91 90000 00002',
    bloodGroup: 'O+',
    records: [
      {
        id: 'b1000000-0000-4000-8000-000000000003',
        type: 'DIAGNOSIS',
        title: 'Essential hypertension (stage 1)',
        content: 'Average BP 142/92 over three visits. Start amlodipine 5 mg OD; low-salt diet; review in 4 weeks.',
        createdAt: '2026-09-15T11:00:00Z',
      },
    ],
    vitals: [
      { id: 'c1000000-0000-4000-8000-000000000003', systolic: 144, diastolic: 93, pulse: 78, temperatureC: '36.8', spo2: 97, recordedAt: '2026-09-15T10:40:00Z' },
      { id: 'c1000000-0000-4000-8000-000000000004', systolic: 132, diastolic: 86, pulse: 72, temperatureC: '36.6', spo2: 98, recordedAt: '2026-10-14T10:20:00Z' },
    ],
  },
  {
    id: 'a1000000-0000-4000-8000-000000000003',
    keycloakUserId: null, // no login
    firstName: 'Priya',
    lastName: 'Nair',
    dateOfBirth: '1958-01-05',
    gender: 'FEMALE',
    phone: '+91 90000 00003',
    bloodGroup: 'A+',
    records: [
      {
        id: 'b1000000-0000-4000-8000-000000000004',
        type: 'DIAGNOSIS',
        title: 'Type 2 diabetes mellitus',
        content: 'HbA1c 7.9%. Continue metformin 500 mg BD; add dietary counselling. Repeat HbA1c in 3 months.',
        createdAt: '2026-08-28T08:45:00Z',
      },
      {
        id: 'b1000000-0000-4000-8000-000000000005',
        type: 'NOTE',
        title: 'Foot examination',
        content: 'No ulcers. Monofilament sensation intact bilaterally. Advised daily foot checks.',
        createdAt: '2026-11-05T09:20:00Z',
      },
    ],
    vitals: [
      { id: 'c1000000-0000-4000-8000-000000000005', systolic: 128, diastolic: 80, pulse: 84, temperatureC: '36.9', spo2: 96, recordedAt: '2026-08-28T08:30:00Z' },
      { id: 'c1000000-0000-4000-8000-000000000006', systolic: 126, diastolic: 78, pulse: 80, temperatureC: '36.7', spo2: null, recordedAt: '2026-11-05T09:00:00Z' },
    ],
  },
  {
    id: 'a1000000-0000-4000-8000-000000000004',
    keycloakUserId: null, // no login
    firstName: 'Rohan',
    lastName: 'Deshpande',
    dateOfBirth: '2001-11-30',
    gender: 'MALE',
    phone: null,
    bloodGroup: null,
    records: [
      {
        id: 'b1000000-0000-4000-8000-000000000006',
        type: 'NOTE',
        title: 'Sprained right ankle',
        content: 'Inversion injury playing football. No bony tenderness (Ottawa negative). RICE, paracetamol PRN, review in 1 week.',
        createdAt: '2026-12-01T17:10:00Z',
      },
    ],
    vitals: [
      { id: 'c1000000-0000-4000-8000-000000000007', systolic: 118, diastolic: 72, pulse: 88, temperatureC: '37.1', spo2: 99, recordedAt: '2026-12-01T16:50:00Z' },
      { id: 'c1000000-0000-4000-8000-000000000008', systolic: 120, diastolic: 76, pulse: 70, temperatureC: '36.8', spo2: 99, recordedAt: '2026-12-08T11:30:00Z' },
    ],
  },
];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

async function main(): Promise<void> {
  for (const { records, vitals, id, dateOfBirth, ...p } of patients) {
    const patient = { ...p, dateOfBirth: new Date(dateOfBirth) };
    await prisma.patient.upsert({ where: { id }, create: { id, ...patient }, update: patient });

    for (const { id: recordId, createdAt, ...r } of records) {
      const data = {
        ...r,
        patientId: id,
        authorId: DOCTOR.id,
        authorName: DOCTOR.name,
        createdAt: new Date(createdAt),
      };
      await prisma.medicalRecord.upsert({ where: { id: recordId }, create: { id: recordId, ...data }, update: data });
    }

    for (const { id: vitalId, recordedAt, ...v } of vitals) {
      const data = {
        ...v,
        patientId: id,
        recordedById: NURSE.id,
        recordedByName: NURSE.name,
        recordedAt: new Date(recordedAt),
      };
      await prisma.vitalSign.upsert({ where: { id: vitalId }, create: { id: vitalId, ...data }, update: data });
    }
  }

  const [p, r, v] = await Promise.all([
    prisma.patient.count(),
    prisma.medicalRecord.count(),
    prisma.vitalSign.count(),
  ]);
  console.log(`Seed complete: ${p} patients, ${r} medical records, ${v} vital signs.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
