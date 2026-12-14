import { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  UserCheck,
  X,
} from 'lucide-react';
import { AppointmentModal } from '../components/Modals.jsx';
import {
  Badge,
  Button,
  ConfirmModal,
  DataTable,
  EmptyState,
  IconButton,
  InfoNotice,
  PageHeading,
  PatientBanner,
  PatientCell,
  SearchInput,
  useCommitWithToast,
  useToast,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { exportCsvFile, formatCurrency, formatDate, formatTime12, todayISO } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function AppointmentsPage({ opd = false, patientId }) {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [date, setDate] = useState(todayISO());
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppt, setEditingAppt] = useState(undefined);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [missedTarget, setMissedTarget] = useState(null);

  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);
  const bannerPatient = patientId ? findPatient(patientId) : null;

  const dayList = db.appointments.filter(
    (a) => a.date === date && (!patientId || a.patientId === patientId || a.patientId === bannerPatient?.code)
  );

  const filtered = dayList
    .filter((a) => {
      const p = findPatient(a.patientId);
      const d = db.doctors.find((x) => x.id === a.doctorId);
      return (
        (statusFilter === 'all' || a.status === statusFilter) &&
        `${p?.name || ''} ${a.patientId} ${d?.name || ''} ${a.id}`.toLowerCase().includes(query.toLowerCase())
      );
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  const shiftDate = (delta) => {
    const dt = new Date(`${date}T12:00:00`);
    dt.setDate(dt.getDate() + delta);
    setDate(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    );
  };

  const transitionStatus = (appt, nextStatus) => {
    const label =
      nextStatus === 'Arrived'
        ? 'Checked in for consultation'
        : nextStatus === 'In Consultation'
          ? 'Started consultation'
          : nextStatus === 'Done'
            ? 'Completed consultation'
            : 'Marked appointment as missed';

    commitToast(
      `${label} (${appt.id})`,
      appt.patientId,
      (draft) => {
        const target = draft.appointments.find((a) => a.id === appt.id);
        target.status = nextStatus;
        if (nextStatus === 'Arrived') target.arrivedAt = new Date().toISOString();
        if (nextStatus === 'In Consultation') target.startedAt = new Date().toISOString();
        if (nextStatus === 'Done') target.completedAt = new Date().toISOString();
      },
      `${appt.id} updated to ${nextStatus.toLowerCase()}.`
    );
  };

  const handleExport = () => {
    exportCsvFile(
      `medivault-appointments-${date}.csv`,
      ['Appointment', 'Patient ID', 'Patient', 'Doctor', 'Date', 'Time', 'Status'],
      filtered.map((a) => [
        a.id,
        a.patientId,
        findPatient(a.patientId)?.name || '',
        db.doctors.find((d) => d.id === a.doctorId)?.name || '',
        a.date,
        a.time,
        a.status,
      ])
    );
    toast('Appointment schedule exported.');
  };

  return (
    <>
      <PageHeading
        title={opd ? 'Outpatient queue' : 'Appointments'}
        description={
          opd
            ? "Manage arrival, consultation progress, and attendance for today's patients."
            : 'Book and manage doctor appointments across the hospital.'
        }
        actions={
          <>
            <Button onClick={handleExport}>
              <Download size={15} />
              Export schedule
            </Button>
            {!opd && (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingAppt(undefined);
                  setModalOpen(true);
                }}
              >
                <CalendarPlus size={15} />
                Book appointment
              </Button>
            )}
          </>
        }
      />

      {bannerPatient && <PatientBanner patient={bannerPatient} />}

      {opd && (
        <div className="mb-24">
          <InfoNotice>
            <strong>Reception-managed bookings.</strong> Appointment details are read-only here. OPD records patient
            arrival and consultation timestamps.
          </InfoNotice>
        </div>
      )}

      <section className="panel">
        <div className="appointment-date-bar">
          <div className="date-control">
            <IconButton label="Previous day" onClick={() => shiftDate(-1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <CalendarDays size={16} />
            <input
              type="date"
              aria-label="Schedule date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
            <IconButton label="Next day" onClick={() => shiftDate(1)}>
              <ChevronRight size={16} />
            </IconButton>
            <Button size="sm" onClick={() => setDate(todayISO())}>
              Today
            </Button>
          </div>
          <div className="attendance-summary">
            <span>
              <i className="mini-dot" />
              {dayList.filter((a) => a.status === 'Done').length} attended
            </span>
            <span>{dayList.filter((a) => a.status === 'Missed').length} missed</span>
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search patients, doctors, or appointments…" />
          <select
            className="filter-select"
            aria-label="Filter appointment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {['Booked', 'Arrived', 'In Consultation', 'Done', 'Missed', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        <DataTable
          rows={filtered}
          footerLabel="appointments"
          columns={[
            {
              key: 'patient',
              label: 'Patient',
              render: (a) => (
                <PatientCell patient={findPatient(a.patientId)} onClick={() => navigate(`/patients/${a.patientId}`)} />
              ),
            },
            {
              key: 'doctor',
              label: 'Consulting doctor',
              render: (a) => {
                const doc = db.doctors.find((d) => d.id === a.doctorId);
                return (
                  <>
                    <span className="medium">{doc?.name || '—'}</span>
                    <span className="cell-secondary">{doc?.department || '—'}</span>
                  </>
                );
              },
            },
            {
              key: 'time',
              label: 'Appointment',
              render: (a) => (
                <>
                  <span className="medium">{formatTime12(a.time)}</span>
                  <span className="cell-secondary">{a.id}</span>
                </>
              ),
            },
            { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
            {
              key: 'detail',
              label: opd ? 'Consultation tracking' : 'Consultation fee',
              render: (a) =>
                opd ? (
                  <div className="timestamp-cell">
                    {a.arrivedAt ? (
                      <span>Arrived {new Date(a.arrivedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                    ) : (
                      <span className="muted">Not checked in</span>
                    )}
                    {a.startedAt && (
                      <span>Started {new Date(a.startedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                    )}
                    {a.completedAt && (
                      <span>Completed {new Date(a.completedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                    )}
                  </div>
                ) : (
                  <>
                    <span className="medium">{formatCurrency(db.doctors.find((d) => d.id === a.doctorId)?.fee || 0, 0)}</span>
                    <span className="cell-secondary">Booked by {a.createdBy}</span>
                  </>
                ),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (a) => (
                <div className="table-actions">
                  {opd ? (
                    <>
                      {a.status === 'Booked' && (
                        <>
                          <Button
                            size="sm"
                            disabled={!user?.permissions.includes('Patient check-in')}
                            onClick={() => transitionStatus(a, 'Arrived')}
                          >
                            <UserCheck size={13} />
                            Check in
                          </Button>
                          <IconButton
                            label="Mark appointment missed"
                            disabled={!user?.permissions.includes('Consultation tracking')}
                            onClick={() => setMissedTarget(a)}
                          >
                            <X size={15} />
                          </IconButton>
                        </>
                      )}
                      {a.status === 'Arrived' && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!user?.permissions.includes('Consultation tracking')}
                          onClick={() => transitionStatus(a, 'In Consultation')}
                        >
                          Start consultation
                          <ArrowRight size={13} />
                        </Button>
                      )}
                      {a.status === 'In Consultation' && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!user?.permissions.includes('Consultation tracking')}
                          onClick={() => transitionStatus(a, 'Done')}
                        >
                          <Check size={13} />
                          Complete
                        </Button>
                      )}
                      {['Done', 'Missed', 'Cancelled'].includes(a.status) && <span className="muted">Recorded</span>}
                    </>
                  ) : a.status === 'Booked' ? (
                    <>
                      <IconButton
                        label="Reschedule appointment"
                        onClick={() => {
                          setEditingAppt(a);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton label="Cancel appointment" onClick={() => setCancelTarget(a)}>
                        <X size={15} />
                      </IconButton>
                    </>
                  ) : (
                    <span className="muted">{a.status === 'Cancelled' ? 'Cancelled' : 'Managed by OPD'}</span>
                  )}
                </div>
              ),
            },
          ]}
          empty={
            <EmptyState
              title="No appointments found"
              description={
                opd
                  ? 'Reception bookings for this date will appear here automatically.'
                  : 'Select another date, clear your filters, or book an appointment.'
              }
              action={() => {
                if (query || statusFilter !== 'all' || date !== todayISO()) {
                  setQuery('');
                  setStatusFilter('all');
                  setDate(todayISO());
                } else if (opd) {
                  navigate('/patients');
                } else {
                  setModalOpen(true);
                }
              }}
              actionLabel={
                query || statusFilter !== 'all' || date !== todayISO()
                  ? 'Reset schedule filters'
                  : opd
                    ? 'View patient directory'
                    : 'Book appointment'
              }
            />
          }
        />
      </section>

      <AppointmentModal open={modalOpen} onClose={() => setModalOpen(false)} patientId={patientId} appointment={editingAppt} />

      <ConfirmModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel this appointment?"
        description={`${cancelTarget?.id} will remain in the patient's record as Cancelled. The time slot will be released.`}
        confirmLabel="Cancel appointment"
        danger
        onConfirm={() => {
          if (!cancelTarget) return;
          commitToast(
            'Cancelled a doctor appointment',
            cancelTarget.patientId,
            (draft) => {
              draft.appointments.find((a) => a.id === cancelTarget.id).status = 'Cancelled';
            },
            'Appointment cancelled.'
          );
        }}
      />

      <ConfirmModal
        open={!!missedTarget}
        onClose={() => setMissedTarget(null)}
        title="Mark appointment as missed?"
        description="This records that the patient did not attend. The appointment remains visible in attendance history."
        confirmLabel="Mark as missed"
        onConfirm={() => missedTarget && transitionStatus(missedTarget, 'Missed')}
      />
    </>
  );
}
