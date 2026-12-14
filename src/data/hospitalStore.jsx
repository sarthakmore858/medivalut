import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { navigate } from '../utils/router.js';
import { shiftDaysISO, todayISO } from '../utils/format.js';

export const ROLES = ['Admin', 'Reception', 'Laboratory', 'Doctor', 'OPD', 'IPD'];

export const ROLE_PERMISSIONS = {
  Admin: ['Staff accounts', 'Doctor profiles', 'Departments', 'Diagnostic catalog', 'Bed configuration', 'Activity log'],
  Reception: ['Patient registration', 'Patient demographics', 'Appointment booking'],
  Laboratory: ['Test requests', 'Sample collection', 'Report storage'],
  Doctor: ['Clinical records', 'Test requests', 'Admission authorization'],
  OPD: ['Read booking details', 'Patient check-in', 'Consultation tracking'],
  IPD: ['Authorized admissions', 'Bed allocation', 'Ward transfers', 'Discharge processing'],
};

const ROLE_ROUTES = {
  Admin: ['overview', 'staff', 'doctors', 'departments', 'tests', 'beds', 'analytics', 'organizations', 'activity'],
  Reception: ['overview', 'patients', 'appointments', 'doctors', 'organizations'],
  Laboratory: ['overview', 'patients', 'laboratory', 'reports', 'analytics'],
  Doctor: ['overview', 'patients', 'consultations', 'authorizations', 'analytics', 'doctors'],
  OPD: ['overview', 'queue', 'patients', 'doctors'],
  IPD: ['overview', 'admissions', 'beds', 'patients'],
};

const ROUTE_REQUIRED_PERMISSION = {
  staff: ['Staff accounts'],
  departments: ['Departments'],
  tests: ['Diagnostic catalog'],
  activity: ['Activity log'],
  doctors: ['Doctor profiles', 'Appointment booking', 'Read booking details', 'Clinical records'],
  appointments: ['Appointment booking'],
  laboratory: ['Test requests'],
  reports: ['Report storage'],
  consultations: ['Clinical records'],
  authorizations: ['Admission authorization'],
  queue: ['Read booking details'],
  admissions: ['Authorized admissions'],
  beds: ['Bed configuration', 'Bed allocation'],
};

export function canAccessRoute(user, segment) {
  if (!user || !ROLE_ROUTES[user.role]?.includes(segment)) return false;
  const required = ROUTE_REQUIRED_PERMISSION[segment];
  return !required || required.some((perm) => user.permissions.includes(perm));
}

export const ROUTE_TITLES = {
  overview: 'Overview',
  staff: 'Staff management',
  doctors: 'Providers & doctors',
  departments: 'Departments',
  tests: 'Diagnostic tests',
  beds: 'Bed management',
  activity: 'Activity log',
  patients: 'Patient directory',
  appointments: 'Appointments',
  laboratory: 'Test requests',
  reports: 'Report storage',
  consultations: 'Consultations',
  authorizations: 'Admission authorizations',
  queue: 'Outpatient queue',
  admissions: 'Inpatient admissions',
  organizations: 'Hospitals & payers',
  analytics: 'Cohort analytics',
  privacy: 'Privacy Policy',
  terms: 'Terms and Conditions',
  login: 'Sign in',
};

export const DEMO_ACCOUNTS = [
  { role: 'Admin', userId: 'admin.001', name: 'Olivia Vance', department: 'Administration' },
  { role: 'Reception', userId: 'reception.001', name: 'Sarah Mitchell', department: 'Front Office' },
  { role: 'Laboratory', userId: 'lab.001', name: 'Daniel Brooks', department: 'Laboratory' },
  { role: 'Doctor', userId: 'doctor.001', name: 'Dr. Amelia Carter', department: 'Cardiology' },
  { role: 'OPD', userId: 'opd.001', name: 'Emily Parker', department: 'Outpatient Care' },
  { role: 'IPD', userId: 'ipd.001', name: 'Michael Chen', department: 'Inpatient Care' },
];

const RECORDS_STORAGE_KEY = 'medivault-records-v2';
const SESSION_STORAGE_KEY = 'medivault-session-v1';

function createInitialStore() {
  const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

  const doctors = [
    { id: 'DR-001', staffId: 'ST-004', name: 'Dr. Amelia Carter', specialty: 'Cardiology', department: 'Cardiology', from: '09:00', to: '17:00', fee: 150, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
    { id: 'DR-002', staffId: 'ST-007', name: 'Dr. Robert Fox', specialty: 'General Practice', department: 'General Medicine', from: '08:00', to: '16:00', fee: 90, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
    { id: 'DR-003', staffId: 'ST-008', name: 'Dr. Jennifer Lee', specialty: 'Orthopedics', department: 'Orthopedics', from: '10:00', to: '18:00', fee: 180, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
    { id: 'DR-004', staffId: 'ST-009', name: 'Dr. David Kim', specialty: 'Neurology', department: 'Neurology', from: '09:00', to: '16:00', fee: 175, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
  ];

  const beds = ['General', 'Deluxe', 'ICU'].flatMap((cat, cIdx) =>
    Array.from({ length: cIdx === 0 ? 12 : 6 }, (_, i) => ({
      id: `BD-${cIdx + 1}${String(i + 1).padStart(2, '0')}`,
      category: cat,
      ward: cIdx === 0 ? 'Ward A' : cIdx === 1 ? 'Ward B' : 'Critical Care',
      room: `${cIdx + 1}0${Math.floor(i / 2) + 1}`,
      number: `${['G', 'D', 'ICU'][cIdx]}-${String(i + 1).padStart(2, '0')}`,
    }))
  );

  const staff = [
    ...DEMO_ACCOUNTS.map((acc, idx) => ({
      id: `ST-${String(idx + 1).padStart(3, '0')}`,
      ...acc,
      password: 'Medivault@123',
      active: true,
      email: `${acc.userId}@medivault.local`,
      permissions: ROLE_PERMISSIONS[acc.role],
    })),
    ...doctors.slice(1).map((doc, idx) => ({
      id: doc.staffId,
      userId: `doctor.00${idx + 2}`,
      name: doc.name,
      password: 'Medivault@123',
      role: 'Doctor',
      department: doc.department,
      email: `doctor.00${idx + 2}@medivault.local`,
      active: true,
      permissions: ROLE_PERMISSIONS.Doctor,
    })),
  ];

  // Operational demo appointments/orders mapped onto real MV-1001..MV-1012 CSV record codes
  const appointments = [
    { id: 'APT-2001', patientId: 'MV-1001', doctorId: 'DR-002', date: todayISO(), time: '09:00', status: 'Arrived', reason: 'Scheduled wellness & immunizations review', createdBy: 'Sarah Mitchell', arrivedAt: minsAgo(35) },
    { id: 'APT-2002', patientId: 'MV-1002', doctorId: 'DR-001', date: todayISO(), time: '09:30', status: 'In Consultation', reason: 'Ambulatory follow-up', createdBy: 'Sarah Mitchell', arrivedAt: minsAgo(48), startedAt: minsAgo(20) },
    { id: 'APT-2003', patientId: 'MV-1003', doctorId: 'DR-003', date: todayISO(), time: '10:00', status: 'Booked', reason: 'Outpatient evaluation', createdBy: 'Sarah Mitchell' },
    { id: 'APT-2004', patientId: 'MV-1004', doctorId: 'DR-004', date: todayISO(), time: '10:30', status: 'Done', reason: 'Clinical review', createdBy: 'Sarah Mitchell', arrivedAt: minsAgo(80), startedAt: minsAgo(60), completedAt: minsAgo(30) },
    { id: 'APT-2005', patientId: 'MV-1005', doctorId: 'DR-001', date: todayISO(), time: '11:00', status: 'Booked', reason: 'Annual checkup', createdBy: 'Sarah Mitchell' },
    { id: 'APT-2006', patientId: 'MV-1006', doctorId: 'DR-002', date: todayISO(), time: '11:30', status: 'Missed', reason: 'Routine visit', createdBy: 'Sarah Mitchell' },
  ];

  const tests = [
    { id: 'T-001', name: 'Complete Blood Count (CBC)', category: 'Hematology', charge: 35, turnaround: '4 hours' },
    { id: 'T-002', name: 'Lipid Panel', category: 'Biochemistry', charge: 55, turnaround: '6 hours' },
    { id: 'T-003', name: 'Basic Metabolic Panel', category: 'Biochemistry', charge: 40, turnaround: '4 hours' },
    { id: 'T-004', name: 'Hemoglobin A1c (HbA1c)', category: 'Endocrinology', charge: 45, turnaround: '6 hours' },
    { id: 'T-005', name: 'Liver Function Panel', category: 'Biochemistry', charge: 60, turnaround: '6 hours' },
    { id: 'T-006', name: 'Urinalysis', category: 'Clinical Pathology', charge: 25, turnaround: '4 hours' },
  ];

  const labOrders = [
    { id: 'LAB-3001', patientId: 'MV-1001', doctorId: 'DR-002', testId: 'T-001', status: 'Pending', requestedAt: minsAgo(45), notes: 'Routine baseline panel.' },
    { id: 'LAB-3002', patientId: 'MV-1002', doctorId: 'DR-001', testId: 'T-002', status: 'Sample Collected', requestedAt: minsAgo(90), collectedAt: minsAgo(55), notes: 'Fasting sample collected.' },
    { id: 'LAB-3003', patientId: 'MV-1004', doctorId: 'DR-004', testId: 'T-003', status: 'Completed', requestedAt: minsAgo(150), completedAt: minsAgo(75), result: 'Refer to recorded clinical observations in patient dossier for measured lab values.', notes: 'Follow-up lab verification.' },
  ];

  const admissions = [
    { id: 'IPD-4001', patientId: 'MV-1002', doctorId: 'DR-001', status: 'Authorized', category: 'General', reason: 'Short-stay observation', authorizedAt: minsAgo(25), emergency: false },
    { id: 'IPD-4002', patientId: 'MV-1007', doctorId: 'DR-002', status: 'Admitted', category: 'General', reason: 'Inpatient monitoring', authorizedAt: `${shiftDaysISO(-1)}T09:00:00`, admittedAt: `${shiftDaysISO(-1)}T10:15:00`, bedId: beds[0].id, emergency: false, dischargeAuthorized: true },
    { id: 'IPD-4003', patientId: 'MV-1008', doctorId: 'DR-003', status: 'Admitted', category: 'ICU', reason: 'Acute observation', authorizedAt: `${shiftDaysISO(-1)}T11:00:00`, admittedAt: `${shiftDaysISO(-1)}T11:30:00`, bedId: beds[18].id, emergency: true, dischargeAuthorized: false },
  ];

  const activities = [
    { id: 'ACT-1', actor: 'Sarah Mitchell', role: 'Reception', action: 'Checked appointment schedule', entity: 'MV-1001', at: minsAgo(8) },
    { id: 'ACT-2', actor: 'Dr. Amelia Carter', role: 'Doctor', action: 'Authorized inpatient observation', entity: 'MV-1002', at: minsAgo(25) },
    { id: 'ACT-3', actor: 'Daniel Brooks', role: 'Laboratory', action: 'Collected diagnostic sample', entity: 'MV-1002', at: minsAgo(55) },
    { id: 'ACT-4', actor: 'Michael Chen', role: 'IPD', action: 'Allocated ICU bed ICU-01', entity: 'MV-1008', at: minsAgo(95) },
  ];

  const departments = [
    'Administration',
    'Front Office',
    'Laboratory',
    'Cardiology',
    'General Medicine',
    'Orthopedics',
    'Neurology',
    'Outpatient Care',
    'Inpatient Care',
  ].map((name, idx) => ({ id: `DEP-${idx + 1}`, name, description: `${name} operations and staff` }));

  return {
    version: 2,
    localPatients: [], // Newly registered patients added via Reception during session
    patientOverrides: {}, // Optional phone/emergencyContact/address/bloodGroup updates keyed by patient id/code
    consultations: [], // Newly recorded clinical consultation notes in this workspace
    doctors,
    beds,
    staff,
    appointments,
    tests,
    labOrders,
    admissions,
    activities,
    departments,
    loginAttempts: {},
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 2 && Array.isArray(parsed.staff)) return parsed;
    }
  } catch {
    // ignore corrupted localStorage and fall back to seed
  }
  return createInitialStore();
}

const HospitalContext = createContext(null);

export function HospitalProvider({ children }) {
  const [db, setDb] = useState(loadStore);
  const [sessionUserId, setSessionUserId] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      return saved === null ? null : JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [storageError, setStorageError] = useState('');

  const user = db.staff.find((s) => s.id === sessionUserId && s.active) || null;

  useEffect(() => {
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(db));
    } catch {
      setStorageError('Browser storage is full or unavailable. Changes may not survive a reload.');
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUserId));
    } catch {
      setStorageError('Your session cannot be saved in this browser.');
    }
  }, [sessionUserId]);

  const commit = useCallback(
    (actionLabel, entityId, updater) => {
      try {
        const next = structuredClone(db);
        updater(next);
        next.activities.unshift({
          id: crypto.randomUUID(),
          actor: user?.name || 'System',
          role: user?.role || 'System',
          action: actionLabel,
          entity: entityId,
          at: new Date().toISOString(),
        });
        next.activities = next.activities.slice(0, 500);
        localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(next));
        setDb(next);
        setStorageError('');
        return true;
      } catch (err) {
        setStorageError(err instanceof Error ? err.message : 'Unable to save this change.');
        return false;
      }
    },
    [db, user]
  );

  const signIn = useCallback(
    (userIdInput, password) => {
      const normalized = userIdInput.trim().toLowerCase();
      const attempts = db.loginAttempts[normalized] || 0;
      if (attempts >= 5) {
        return {
          ok: false,
          error: 'This account is locked after five unsuccessful attempts. Contact your administrator to unlock it.',
        };
      }
      const staffMember = db.staff.find((s) => s.userId.toLowerCase() === normalized);
      if (staffMember && !staffMember.active) {
        return { ok: false, error: 'This staff account is inactive. Contact your administrator.' };
      }
      if (!staffMember || staffMember.password !== password) {
        const nextAttempts = attempts + 1;
        setDb((prev) => ({
          ...prev,
          loginAttempts: { ...prev.loginAttempts, [normalized]: nextAttempts },
        }));
        return {
          ok: false,
          error:
            nextAttempts >= 5
              ? 'Account locked after five incorrect attempts. Contact your administrator.'
              : `User ID or password is incorrect. ${5 - nextAttempts} attempt${5 - nextAttempts === 1 ? '' : 's'} remaining.`,
        };
      }

      setDb((prev) => ({
        ...prev,
        loginAttempts: { ...prev.loginAttempts, [normalized]: 0 },
        activities: [
          {
            id: crypto.randomUUID(),
            actor: staffMember.name,
            role: staffMember.role,
            action: 'Signed in to the workspace',
            entity: staffMember.userId,
            at: new Date().toISOString(),
          },
          ...prev.activities,
        ].slice(0, 500),
      }));
      setSessionUserId(staffMember.id);
      return { ok: true };
    },
    [db]
  );

  const signOut = useCallback(() => {
    setSessionUserId(null);
    navigate('/login');
  }, []);

  return (
    <HospitalContext.Provider value={{ db, user, commit, signIn, signOut, storageError }}>
      {children}
    </HospitalContext.Provider>
  );
}

export function useHospital() {
  const ctx = useContext(HospitalContext);
  if (!ctx) throw new Error('useHospital must be used inside HospitalProvider.');
  return ctx;
}
