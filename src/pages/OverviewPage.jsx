import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  CalendarDays,
  CalendarPlus,
  CheckCheck,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  FlaskConical,
  Plus,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { HorizontalBarList, TrendLineChart } from '../components/Charts.jsx';
import { AppointmentModal, PatientFormModal } from '../components/Modals.jsx';
import { Avatar, Badge, Button, DataTable, EmptyState, PageHeading, PatientCell, SectionHeading } from '../components/UI.jsx';
import { canAccessRoute, useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { ENCOUNTER_CLASS_LABELS } from '../utils/clinicalRefs.js';
import { formatInt, formatRelativeTime, formatTime12, todayISO } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function OverviewPage() {
  const { db, user } = useHospital();
  const { data: dataset, resolvePatient } = useDataset();
  const [chartView, setChartView] = useState('timeline');
  const [regOpen, setRegOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);

  if (!user) return null;

  const role = user.role;
  const linkedDocId = db.doctors.find((d) => d.staffId === user.id)?.id;
  const todayAppts = db.appointments.filter(
    (a) => a.date === todayISO() && a.status !== 'Cancelled' && (role !== 'Doctor' || a.doctorId === linkedDocId)
  );
  const activeAdmissions = db.admissions.filter((a) => a.status === 'Admitted');
  const availableBeds = db.beds.length - activeAdmissions.length;
  const pendingLabs = db.labOrders.filter((l) => l.status === 'Pending');

  const analytics = dataset?.analytics;
  const totalPatients = (analytics?.patientsTotal || 0) + db.localPatients.length;

  const kpisByRole = {
    Admin: [
      { label: 'Total patients (CSV)', value: totalPatients, note: `${analytics ? `${formatInt(analytics.patientsLiving)} living · ${formatInt(analytics.patientsDeceased)} deceased` : 'Loading dataset…'}`, icon: UsersRound, path: 'analytics', accent: true },
      { label: 'Providers & facilities', value: analytics?.providersTotal || db.doctors.length, note: `${formatInt(analytics?.organizationsTotal || 0)} organizations · ${formatInt(db.staff.filter((s) => s.active).length)} local staff`, icon: Building2, path: 'organizations' },
      { label: 'Available beds', value: availableBeds, note: `${db.beds.length} configured across 3 wards`, icon: BedDouble, path: 'beds' },
      { label: 'Clinical observations', value: analytics?.observationsTotal || 0, note: 'Indexed across 32 patient shards', icon: FlaskConical, path: 'analytics' },
    ],
    Reception: [
      { label: 'Patient directory', value: totalPatients, note: `${db.localPatients.length} newly registered locally`, icon: UsersRound, path: 'patients', accent: true },
      { label: "Today's appointments", value: todayAppts.length, note: `${todayAppts.filter((a) => a.status === 'Booked').length} awaiting arrival`, icon: CalendarDays, path: 'appointments' },
      { label: 'Historical encounters', value: analytics?.encountersTotal || 0, note: 'Across 6 encounter classes', icon: ClipboardCheck, path: 'organizations' },
      { label: 'Providers on directory', value: analytics?.providersTotal || db.doctors.length, note: `${formatInt(analytics?.organizationsTotal || 0)} healthcare facilities`, icon: Stethoscope, path: 'doctors' },
    ],
    Laboratory: [
      { label: 'Lab test requests', value: db.labOrders.length, note: `${pendingLabs.length} pending sample collection`, icon: FlaskConical, path: 'laboratory', accent: true },
      { label: 'Samples collected', value: db.labOrders.filter((l) => l.status === 'Sample Collected').length, note: 'Ready for upload & processing', icon: ClipboardCheck, path: 'laboratory' },
      { label: 'Reports completed', value: db.labOrders.filter((l) => ['Completed', 'Printed', 'Collected'].includes(l.status)).length, note: 'Stored in report archive', icon: FileCheck2, path: 'reports' },
      { label: 'Dataset observations', value: analytics?.observationsTotal || 0, note: 'Includes lab, vitals & surveys', icon: Activity, path: 'analytics' },
    ],
    Doctor: [
      { label: 'Patient cohort', value: totalPatients, note: `${formatInt(analytics?.activeConditionsCount || 0)} active recorded conditions`, icon: UsersRound, path: 'patients', accent: true },
      { label: "Today's schedule", value: todayAppts.length, note: `${todayAppts.filter((a) => a.status === 'In Consultation').length} in consultation`, icon: CalendarDays, path: 'consultations' },
      { label: 'Recorded prescriptions', value: analytics?.medicationsTotal || 0, note: `${formatInt(analytics?.activeMedicationsCount || 0)} ongoing courses`, icon: Stethoscope, path: 'analytics' },
      { label: 'Admission requests', value: db.admissions.filter((a) => a.doctorId === linkedDocId && a.status === 'Authorized').length, note: 'Authorized, awaiting bed allocation', icon: BedDouble, path: 'authorizations' },
    ],
    OPD: [
      { label: "Today's appointments", value: todayAppts.length, note: 'Booked by Reception', icon: CalendarDays, path: 'queue', accent: true },
      { label: 'Waiting patients', value: todayAppts.filter((a) => a.status === 'Arrived').length, note: 'Checked in and ready', icon: Clock3, path: 'queue' },
      { label: 'Consultations done', value: todayAppts.filter((a) => a.status === 'Done').length, note: 'Completed visits today', icon: CheckCheck, path: 'queue' },
      { label: 'Outpatient encounters (CSV)', value: analytics?.encounterClasses?.find((c) => c.label === 'outpatient')?.count || 0, note: 'Historical outpatient records', icon: ClipboardCheck, path: 'patients' },
    ],
    IPD: [
      { label: 'Patients admitted', value: activeAdmissions.length, note: 'Currently occupying beds', icon: UsersRound, path: 'admissions', accent: true },
      { label: 'Available beds', value: availableBeds, note: `${db.beds.length} total configured beds`, icon: BedDouble, path: 'beds' },
      { label: 'Awaiting admission', value: db.admissions.filter((a) => a.status === 'Authorized').length, note: 'Doctor-authorized requests', icon: Clock3, path: 'admissions' },
      { label: 'Inpatient encounters (CSV)', value: analytics?.encounterClasses?.find((c) => c.label === 'inpatient')?.count || 0, note: 'Historical inpatient episodes', icon: FileCheck2, path: 'patients' },
    ],
  };

  const primaryCTA = {
    Admin: { label: 'Cohort analytics', icon: Activity, perm: 'Staff accounts', run: () => navigate('/analytics') },
    Reception: { label: 'Register patient', icon: Plus, perm: 'Patient registration', run: () => setRegOpen(true) },
    Laboratory: { label: 'View test requests', icon: FlaskConical, perm: 'Test requests', run: () => navigate('/laboratory') },
    Doctor: { label: 'Open patient directory', icon: UsersRound, perm: 'Clinical records', run: () => navigate('/patients') },
    OPD: { label: 'Open outpatient queue', icon: ClipboardCheck, perm: 'Read booking details', run: () => navigate('/queue') },
    IPD: { label: 'Manage admissions', icon: BedDouble, perm: 'Authorized admissions', run: () => navigate('/admissions') },
  }[role];

  const quickActions = {
    Admin: [
      { title: 'Explore cohort analytics', note: 'Conditions, meds, allergies & vitals', icon: Activity, run: () => navigate('/analytics'), perm: [] },
      { title: 'Browse organizations & payers', note: '1,127 facilities & 10 payers', icon: Building2, run: () => navigate('/organizations'), perm: [] },
      { title: 'Manage staff accounts', note: 'Access, roles, and permissions', icon: UsersRound, run: () => navigate('/staff'), perm: ['Staff accounts'] },
    ],
    Reception: [
      { title: 'Register a patient', note: 'Create a connected patient record', icon: UserPlus, run: () => setRegOpen(true), perm: ['Patient registration'] },
      { title: 'Book an appointment', note: 'Schedule a consulting doctor slot', icon: CalendarPlus, run: () => setBookOpen(true), perm: ['Appointment booking'] },
      { title: 'Open patient directory', note: 'Search 1,163 CSV patient profiles', icon: Search, run: () => navigate('/patients'), perm: [] },
    ],
    Laboratory: [
      { title: 'Collect a sample', note: 'View pending test requests', icon: FlaskConical, run: () => navigate('/laboratory'), perm: ['Test requests'] },
      { title: 'Manage completed reports', note: 'Upload, review, and print reports', icon: FileCheck2, run: () => navigate('/reports'), perm: ['Report storage'] },
      { title: 'Browse lab observations', note: 'Review 163,502 cohort lab rows', icon: Search, run: () => navigate('/patients'), perm: [] },
    ],
    Doctor: [
      { title: 'Open patient directory', note: 'Review full clinical history & vitals', icon: Stethoscope, run: () => navigate('/patients'), perm: [] },
      { title: 'Cohort clinical analytics', note: 'Top diagnoses, drugs & allergies', icon: Activity, run: () => navigate('/analytics'), perm: [] },
      { title: 'Inspect patient MV-1001', note: 'Conditions, meds, allergies & encounters', icon: ClipboardCheck, run: () => navigate('/patients/MV-1001'), perm: [] },
    ],
    OPD: [
      { title: 'Check in a patient', note: 'Record patient arrival', icon: ClipboardCheck, run: () => navigate('/queue'), perm: ['Patient check-in'] },
      { title: 'Find a patient record', note: 'Search shared patient directory', icon: Search, run: () => navigate('/patients'), perm: [] },
      { title: 'Browse providers', note: 'Specialties and schedules', icon: Stethoscope, run: () => navigate('/doctors'), perm: [] },
    ],
    IPD: [
      { title: 'Process an admission', note: 'Doctor-authorized admission queue', icon: UsersRound, run: () => navigate('/admissions'), perm: ['Authorized admissions'] },
      { title: 'Find an available bed', note: 'Live ward and room availability', icon: BedDouble, run: () => navigate('/beds'), perm: ['Bed allocation'] },
      { title: 'Inspect inpatient history', note: 'View dataset inpatient episodes', icon: ClipboardCheck, run: () => navigate('/patients'), perm: [] },
    ],
  }[role];

  const resolveOpPatient = (pid) =>
    db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);

  const timelineData = useMemo(() => {
    const raw = analytics?.encountersTimeline || [];
    return raw.slice(-10);
  }, [analytics]);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  // Role-specific operational table below the chart
  let opsTitle = "Today's appointments";
  let opsDesc = 'Live outpatient schedule synced with patient records';
  let opsRoute = role === 'OPD' ? '/queue' : role === 'Doctor' ? '/consultations' : '/appointments';
  let opsTable = (
    <DataTable
      rows={todayAppts}
      pageSize={5}
      footerLabel="appointments"
      columns={[
        {
          key: 'patient',
          label: 'Patient',
          render: (row) => (
            <PatientCell patient={resolveOpPatient(row.patientId)} onClick={() => navigate(`/patients/${row.patientId}`)} />
          ),
        },
        {
          key: 'doctor',
          label: 'Doctor',
          render: (row) => {
            const doc = db.doctors.find((d) => d.id === row.doctorId);
            return (
              <div>
                <span className="medium">{doc?.name || '—'}</span>
                <span className="cell-secondary">{doc?.department || '—'}</span>
              </div>
            );
          },
        },
        {
          key: 'time',
          label: 'Time',
          render: (row) => <span className="table-time">{formatTime12(row.time)}</span>,
        },
        {
          key: 'status',
          label: 'Status',
          render: (row) => <Badge status={row.status} />,
        },
        {
          key: 'action',
          label: '',
          render: (row) => (
            <button
              className="row-arrow"
              aria-label={`View ${row.patientId}`}
              onClick={() => navigate(`/patients/${row.patientId}`)}
            >
              <ArrowUpRight size={17} />
            </button>
          ),
        },
      ]}
      empty={
        <EmptyState
          title="No appointments today"
          description={role === 'Reception' ? 'Book an appointment to add it to the daily schedule.' : 'Appointments booked by reception will appear here.'}
          action={() => (role === 'Reception' ? setBookOpen(true) : navigate('/patients'))}
          actionLabel={role === 'Reception' ? 'Book appointment' : 'View patients'}
        />
      }
    />
  );

  if (role === 'Admin') {
    opsTitle = 'Staff directory';
    opsDesc = 'Authorized hospital workspace staff accounts';
    opsRoute = '/staff';
    opsTable = (
      <DataTable
        rows={db.staff}
        pageSize={5}
        footerLabel="staff members"
        columns={[
          {
            key: 'staff',
            label: 'Staff member',
            render: (s) => (
              <div className="person-cell">
                <Avatar name={s.name} />
                <div>
                  <strong className="medium">{s.name}</strong>
                  <span className="cell-secondary">{s.email}</span>
                </div>
              </div>
            ),
          },
          { key: 'role', label: 'Role', render: (s) => s.role },
          { key: 'department', label: 'Department', render: (s) => s.department },
          { key: 'status', label: 'Status', render: (s) => <Badge status={s.active ? 'Active' : 'Inactive'} /> },
          {
            key: 'action',
            label: '',
            render: () => (
              <button className="row-arrow" aria-label="Manage staff accounts" onClick={() => navigate('/staff')}>
                <ArrowUpRight size={17} />
              </button>
            ),
          },
        ]}
      />
    );
  } else if (role === 'Laboratory') {
    opsTitle = 'Recent test requests';
    opsDesc = 'Doctor-requested diagnostics linked by Patient ID';
    opsRoute = '/laboratory';
    opsTable = (
      <DataTable
        rows={db.labOrders}
        pageSize={5}
        footerLabel="requests"
        columns={[
          {
            key: 'patient',
            label: 'Patient',
            render: (l) => (
              <PatientCell patient={resolveOpPatient(l.patientId)} onClick={() => navigate(`/patients/${l.patientId}`)} />
            ),
          },
          {
            key: 'test',
            label: 'Investigation',
            render: (l) => <span className="medium">{db.tests.find((t) => t.id === l.testId)?.name}</span>,
          },
          { key: 'id', label: 'Request ID', render: (l) => <span className="mono">{l.id}</span> },
          { key: 'status', label: 'Status', render: (l) => <Badge status={l.status} /> },
        ]}
      />
    );
  } else if (role === 'IPD') {
    opsTitle = 'Current admissions';
    opsDesc = 'Authorized admissions and active inpatients';
    opsRoute = '/admissions';
    opsTable = (
      <DataTable
        rows={db.admissions.filter((a) => a.status !== 'Discharged')}
        pageSize={5}
        footerLabel="admissions"
        columns={[
          {
            key: 'patient',
            label: 'Patient',
            render: (a) => (
              <PatientCell patient={resolveOpPatient(a.patientId)} onClick={() => navigate(`/patients/${a.patientId}`)} />
            ),
          },
          { key: 'ward', label: 'Ward category', render: (a) => a.category },
          {
            key: 'bed',
            label: 'Allocated bed',
            render: (a) => db.beds.find((b) => b.id === a.bedId)?.number || <span className="muted">Awaiting allocation</span>,
          },
          { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
        ]}
      />
    );
  }

  return (
    <>
      <PageHeading
        title="Hospital overview"
        description={`Welcome back, ${user.name.replace('Dr. ', '').split(' ')[0]}. Live workspace synced with ${formatInt(totalPatients)} patient records and ${formatInt(analytics?.encountersTotal || 0)} clinical encounters.`}
        actions={
          <>
            <span className="today-date">
              <CalendarDays size={15} />
              {todayFormatted}
            </span>
            <Button
              variant="primary"
              disabled={!user.permissions.includes(primaryCTA.perm)}
              onClick={primaryCTA.run}
            >
              <primaryCTA.icon size={16} />
              {primaryCTA.label}
            </Button>
          </>
        }
      />

      <div className="overview-subheading">
        <span className="workspace-indicator">
          <span className="system-dot" />
          {role} workspace
        </span>
        <span>
          <ShieldCheck size={13} /> Dataset &amp; department records synchronized
        </span>
      </div>

      <div className="metric-grid">
        {kpisByRole[role].map((card) => {
          const Icon = card.icon;
          const allowed = card.path === 'analytics' || card.path === 'organizations' || canAccessRoute(user, card.path);
          return (
            <button
              key={card.label}
              disabled={!allowed}
              className={`metric-card ${card.accent ? 'metric-accent' : ''}`}
              onClick={() => navigate(`/${card.path}`)}
            >
              <div className="metric-top">
                <span className="metric-label">{card.label}</span>
                <span className="metric-icon">
                  <Icon size={18} />
                </span>
              </div>
              <div className="metric-value">
                {formatInt(card.value)}
                <ArrowUpRight size={18} />
              </div>
              <div className="metric-note">
                {card.accent && <span className="mini-dot" />}
                {card.note}
              </div>
            </button>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="panel visits-panel">
            <SectionHeading
              title={chartView === 'timeline' ? 'Historical encounter volume' : 'Encounter distribution by class'}
              description={
                chartView === 'timeline'
                  ? 'Annual encounters across wellness, ambulatory, outpatient, urgent care & inpatient episodes (encounters.csv)'
                  : 'All 61,459 clinical encounters grouped by ENCOUNTERCLASS'
              }
              action={
                <select
                  aria-label="Chart view"
                  className="compact-select"
                  value={chartView}
                  onChange={(e) => setChartView(e.target.value)}
                >
                  <option value="timeline">Annual encounter trend</option>
                  <option value="classes">Encounter classes</option>
                </select>
              }
            />

            {chartView === 'timeline' ? (
              <>
                <div className="chart-legend">
                  <span>
                    <i className="legend-mark green" />
                    Total encounters
                  </span>
                  <span>
                    <i className="legend-mark neutral" />
                    Wellness visits
                  </span>
                </div>
                <TrendLineChart
                  data={timelineData}
                  xKey="year"
                  series={[
                    { key: 'total', label: 'Total encounters' },
                    { key: 'wellness', label: 'Wellness visits' },
                  ]}
                  ariaLabel="Annual clinical encounter volume from encounters.csv"
                />
              </>
            ) : (
              <HorizontalBarList
                items={analytics?.encounterClasses || []}
                labelTransform={(cls) => ENCOUNTER_CLASS_LABELS[cls] || cls}
              />
            )}
          </section>

          <section className="panel appointments-panel">
            <SectionHeading
              title={opsTitle}
              description={opsDesc}
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate(opsRoute)}>
                  View all
                  <ArrowRight size={15} />
                </Button>
              }
            />
            {opsTable}
          </section>
        </div>

        <div className="dashboard-aside">
          <section className="panel quick-actions-panel">
            <SectionHeading title="Quick actions" />
            <div className="quick-actions">
              {quickActions.map((act) => {
                const Icon = act.icon;
                const enabled = act.perm.every((p) => user.permissions.includes(p));
                return (
                  <button key={act.title} disabled={!enabled} className="quick-action" onClick={act.run}>
                    <span className="quick-action-icon">
                      <Icon size={19} />
                    </span>
                    <span>
                      <strong>{act.title}</strong>
                      <small>{act.note}</small>
                    </span>
                    <ArrowUpRight size={16} className="quick-action-arrow" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel activity-panel">
            <SectionHeading
              title="Recent activity"
              action={
                <span className="live-indicator">
                  <span />
                  Live
                </span>
              }
            />
            <div className="activity-list">
              {db.activities.slice(0, 5).map((act, idx) => (
                <button
                  key={act.id}
                  className="activity-item"
                  onClick={() => {
                    if (role === 'Admin') navigate('/activity');
                    else if (resolveOpPatient(act.entity)) navigate(`/patients/${act.entity}`);
                  }}
                >
                  <span className={`activity-symbol ${idx === 0 ? 'activity-symbol-accent' : ''}`}>
                    {act.role === 'Doctor' ? (
                      <Stethoscope size={15} />
                    ) : act.role === 'Laboratory' ? (
                      <FlaskConical size={15} />
                    ) : act.role === 'IPD' ? (
                      <BedDouble size={15} />
                    ) : act.role === 'OPD' ? (
                      <ClipboardCheck size={15} />
                    ) : (
                      <UserPlus size={15} />
                    )}
                  </span>
                  <span>
                    <span className="activity-copy">{act.action}</span>
                    <span className="activity-meta">
                      <span className="mono">{act.entity}</span>
                      <span className="dot-separator" />
                      {formatRelativeTime(act.at)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <button
              className="activity-view-all"
              onClick={() => navigate(role === 'Admin' ? '/activity' : '/patients')}
            >
              {role === 'Admin' ? 'View activity log' : 'View patient directory'}
              <ArrowRight size={15} />
            </button>
          </section>

          <div className="connected-note">
            <ShieldCheck size={21} />
            <div>
              <strong>One patient. Verified relational history.</strong>
              <p>
                Every profile links real CSV encounters, conditions, medications, allergies, and sharded vital
                observations without exposing sensitive IDs.
              </p>
            </div>
          </div>
        </div>
      </div>

      <PatientFormModal open={regOpen} onClose={() => setRegOpen(false)} />
      <AppointmentModal open={bookOpen} onClose={() => setBookOpen(false)} />
    </>
  );
}
