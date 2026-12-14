import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Download, Printer, Stethoscope, Upload } from 'lucide-react';
import { Brand } from './Brand.jsx';
import {
  Badge,
  Button,
  Field,
  FormModal,
  InfoNotice,
  Modal,
  PatientSelect,
  useCommitWithToast,
  useToast,
} from './UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { calculateAge, formatCurrency, formatDate, formatTime12, nowLocalDateTime, todayISO } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function AppointmentModal({ open, onClose, patientId = '', doctorId = '', appointment }) {
  const { db, user } = useHospital();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [pid, setPid] = useState(patientId);
  const [did, setDid] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('09:00');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setPid(appointment?.patientId || patientId);
      setDid(appointment?.doctorId || doctorId);
      setDate(appointment?.date || todayISO());
      setTime(appointment?.time || '09:00');
      setReason(appointment?.reason || '');
    }
  }, [open, patientId, doctorId, appointment]);

  if (user?.role !== 'Reception' || !user.permissions.includes('Appointment booking')) return null;

  const doc = db.doctors.find((d) => d.id === did);
  const bookedSlots = db.appointments.filter(
    (a) => a.doctorId === did && a.date === date && a.status !== 'Cancelled' && a.id !== appointment?.id
  );

  const slots = [];
  if (doc) {
    const [fh, fm] = doc.from.split(':').map(Number);
    const [th, tm] = doc.to.split(':').map(Number);
    for (let m = fh * 60 + fm; m < th * 60 + tm; m += 30) {
      slots.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!doc || !pid) {
      toast('Select a patient and doctor to continue.', 'error');
      return;
    }
    if (date < todayISO()) {
      toast('Appointments cannot be booked in the past.', 'error');
      return;
    }
    const dayName = new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
    if (!doc.days.includes(dayName)) {
      toast(`${doc.name} is not available on ${dayName}. Choose an available day.`, 'error');
      return;
    }
    if (time < doc.from || time >= doc.to) {
      toast(`Choose a time between ${formatTime12(doc.from)} and ${formatTime12(doc.to)}.`, 'error');
      return;
    }
    if (bookedSlots.some((a) => a.time === time)) {
      toast('This time is already booked. Please choose another available slot.', 'error');
      return;
    }

    const cleanId =
      appointment?.id || `APT-${Math.max(2000, ...db.appointments.map((a) => Number(a.id.split('-')[1]) || 0)) + 1}`;
    const payload = {
      ...appointment,
      id: cleanId,
      patientId: pid,
      doctorId: did,
      date,
      time,
      reason: reason || 'General consultation',
      status: appointment?.status || 'Booked',
      createdBy: appointment?.createdBy || user.name,
    };

    const saved = commitToast(
      appointment ? 'Rescheduled an appointment' : 'Booked a doctor appointment',
      pid,
      (draft) => {
        if (appointment) {
          draft.appointments = draft.appointments.map((a) => (a.id === cleanId ? payload : a));
        } else {
          draft.appointments.push(payload);
        }
      },
      appointment
        ? `Appointment rescheduled to ${formatDate(date)} at ${formatTime12(time)}.`
        : `${cleanId} booked. The appointment is now visible in OPD and the doctor's schedule.`
    );
    if (saved) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={appointment ? 'Reschedule appointment' : 'Book an appointment'}
      description="Booking details are shared with OPD and the consulting doctor."
      wide
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body stack">
          <PatientSelect value={pid} onChange={setPid} />
          <Field label="Consulting doctor" required>
            <select
              value={did}
              required
              onChange={(e) => {
                setDid(e.target.value);
                const selected = db.doctors.find((d) => d.id === e.target.value);
                if (selected) setTime(selected.from);
              }}
            >
              <option value="">Select a doctor</option>
              {db.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.department} ({formatCurrency(d.fee, 0)})
                </option>
              ))}
            </select>
          </Field>

          {doc && (
            <div className="doctor-booking-info">
              <span>
                <Stethoscope size={16} />
                {doc.specialty}
              </span>
              <span>
                {formatTime12(doc.from)} – {formatTime12(doc.to)}
              </span>
              <strong>{formatCurrency(doc.fee, 0)} consultation</strong>
              <small>{doc.days.join(', ')}</small>
            </div>
          )}

          <div className="form-grid">
            <Field label="Appointment date" required>
              <input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field label="Appointment time" required hint="Select a 30-minute slot or use the time picker.">
              <input
                type="time"
                step="1800"
                min={doc?.from}
                max={doc?.to}
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </Field>
          </div>

          {doc && (
            <div>
              <span className="field-label">Available time slots</span>
              <div className="time-slots">
                {slots.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={bookedSlots.some((a) => a.time === s)}
                    className={time === s ? 'slot-selected' : ''}
                    onClick={() => setTime(s)}
                  >
                    {formatTime12(s)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Field label="Reason for visit">
            <textarea
              placeholder="Briefly describe the reason for consultation"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>

        <div className="modal-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            <CalendarPlus size={15} />
            {appointment ? 'Save new appointment time' : 'Confirm appointment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const PATIENT_FIELDS = [
  { name: 'name', label: 'Full name', required: true, placeholder: 'e.g. Jordan Mercer' },
  { name: 'dob', label: 'Date of birth', type: 'date', required: true, max: todayISO() },
  { name: 'gender', label: 'Gender', required: true, options: ['Female', 'Male', 'Other', 'Prefer not to say'].map((v) => ({ label: v, value: v })) },
  { name: 'phone', label: 'Contact number', type: 'tel', required: true, placeholder: '+1 (617) 555-0100' },
  { name: 'city', label: 'City', placeholder: 'e.g. Boston' },
  { name: 'state', label: 'State', placeholder: 'e.g. Massachusetts' },
  { name: 'bloodGroup', label: 'Blood group', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'].map((v) => ({ label: v, value: v })) },
  { name: 'address', label: 'Residential address', type: 'textarea', full: true },
];

export function PatientFormModal({ open, onClose, patient }) {
  const { db, user } = useHospital();
  const { data } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  if (user?.role !== 'Reception' || !user.permissions.includes(patient ? 'Patient demographics' : 'Patient registration')) {
    return null;
  }

  const nextCodeNum = Math.max(
    1000,
    ...(data?.patients || []).map((p) => Number((p.code || '').replace('MV-', '')) || 0),
    ...db.localPatients.map((p) => Number((p.code || '').replace('MV-', '')) || 0)
  );
  const nextCode = `MV-${nextCodeNum + 1}`;

  const handleSubmit = (values) => {
    if (!values.name?.trim() || values.name.trim().length < 2) {
      toast("Enter the patient's full name.", 'error');
      return false;
    }
    if ((values.phone || '').replace(/\D/g, '').length < 7) {
      toast('Enter a valid contact number with at least 7 digits.', 'error');
      return false;
    }

    if (patient && patient.source === 'dataset') {
      return commitToast(
        'Updated patient demographics',
        patient.code || patient.id,
        (draft) => {
          draft.patientOverrides[patient.id] = {
            ...(draft.patientOverrides[patient.id] || {}),
            phone: values.phone,
            city: values.city,
            state: values.state,
            address: values.address,
            bloodGroup: values.bloodGroup || 'Unknown',
          };
        },
        `${patient.code || patient.id} contact & demographic details updated.`
      );
    }

    const code = patient?.code || nextCode;
    const id = patient?.id || code;
    const record = {
      id,
      code,
      name: values.name.trim(),
      dob: values.dob,
      gender: values.gender,
      phone: values.phone,
      city: values.city || '',
      state: values.state || '',
      address: values.address || '',
      bloodGroup: values.bloodGroup || 'Unknown',
      registeredAt: patient?.registeredAt || new Date().toISOString(),
      source: 'local',
    };

    const ok = commitToast(
      patient ? 'Updated patient demographics' : 'Registered a new patient',
      code,
      (draft) => {
        if (patient) {
          draft.localPatients = draft.localPatients.map((p) => (p.id === id ? record : p));
        } else {
          draft.localPatients.unshift(record);
        }
      },
      patient ? `${code} details updated.` : `${code} registered and linked across authorized departments.`
    );
    if (ok && !patient) navigate(`/patients/${code}`);
    return ok;
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={patient ? 'Edit patient details' : 'Register a new patient'}
      description={
        patient
          ? `Update demographics for ${patient.code || patient.id}.`
          : 'Enter once. A unique Patient ID connects this record across departments.'
      }
      fields={PATIENT_FIELDS}
      initial={patient ? { ...patient } : { gender: 'Female', bloodGroup: 'Unknown', state: 'Massachusetts' }}
      onSubmit={handleSubmit}
      submitLabel={patient ? 'Save patient details' : 'Create patient record'}
    >
      <div className="field-full">
        <InfoNotice>
          {patient
            ? 'Updates apply to this shared workspace record. Sensitive identifiers (SSN, passport, driver license) are never stored or displayed.'
            : `The next Patient ID will be ${nextCode}.`}
        </InfoNotice>
      </div>
    </FormModal>
  );
}

export function UploadLabReportModal({ order, onClose }) {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [result, setResult] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (order) {
      setResult(order.result || '');
      setFile(null);
    }
  }, [order]);

  const patient =
    order && (db.localPatients.find((p) => p.id === order.patientId || p.code === order.patientId) || resolvePatient(order.patientId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!order) return;
    if (!file && !order.fileData) {
      toast('Attach a PDF or image report before completing the request.', 'error');
      return;
    }
    if (file && (file.size > 2 * 1024 * 1024 || !['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(file.type))) {
      toast('Choose a PDF, PNG, JPEG, or WebP file no larger than 2 MB.', 'error');
      return;
    }
    setBusy(true);
    try {
      const fileData = file
        ? await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('File read error'));
            reader.readAsDataURL(file);
          })
        : order.fileData;

      const saved = commitToast(
        'Uploaded a diagnostic report',
        order.patientId,
        (draft) => {
          const target = draft.labOrders.find((l) => l.id === order.id);
          target.result = result;
          target.fileData = fileData;
          target.fileName = file?.name || order.fileName;
          target.status = 'Completed';
          target.completedAt = new Date().toISOString();
          target.uploadedBy = user?.name || 'Laboratory services';
        },
        `Report completed for ${order.patientId}. The diagnostic result is now available to the treating doctor.`
      );
      if (saved) onClose();
    } catch {
      toast('The report file could not be read. Please try another file.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!order}
      onClose={onClose}
      title="Upload diagnostic report"
      description={order ? `${order.id} / ${db.tests.find((t) => t.id === order.testId)?.name || ''}` : ''}
      wide
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body stack">
          {patient && (
            <div className="report-patient-inline">
              <strong>{patient.name}</strong>
              <span className="record-id mono">{patient.code || patient.id}</span>
              <span>
                {calculateAge(patient.dob) ?? '—'} years / {patient.gender}
              </span>
            </div>
          )}
          <Field label="Diagnostic result / report summary" required>
            <textarea
              rows={5}
              required
              value={result}
              onChange={(e) => setResult(e.target.value)}
              placeholder="Record findings, measured values, reference ranges, and relevant laboratory comments."
            />
          </Field>
          <Field
            label="Attach report file"
            required={!order?.fileData}
            hint="PDF, PNG, JPEG, or WebP. Maximum 2 MB. Stored locally in your browser."
          >
            <input
              key={order?.id || 'file'}
              type="file"
              required={!order?.fileData}
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {order?.fileName && <span className="field-hint">Current attachment: {order.fileName}</span>}
          </Field>
          <InfoNotice>
            Reports are stored against the patient&apos;s unique ID. Upload and report storage are restricted to authorized
            laboratory technicians.
          </InfoNotice>
        </div>
        <div className="modal-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            <Upload size={15} />
            {busy ? 'Reading report file…' : 'Upload & complete report'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function PrintLabReportModal({ order, onClose }) {
  const { db } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const patient =
    order && (db.localPatients.find((p) => p.id === order.patientId || p.code === order.patientId) || resolvePatient(order.patientId));
  const test = order && db.tests.find((t) => t.id === order.testId);
  const doctor = order && db.doctors.find((d) => d.id === order.doctorId);

  const handlePrint = () => {
    if (!order) return;
    if (order.status === 'Completed') {
      const ok = commitToast(
        'Printed a diagnostic report',
        order.patientId,
        (draft) => {
          draft.labOrders.find((l) => l.id === order.id).status = 'Printed';
        },
        'Report marked as printed. Your print dialog is opening.'
      );
      if (!ok) return;
    } else {
      toast('Opening the printable report.', 'info');
    }
    setTimeout(() => window.print(), 100);
  };

  return (
    <Modal open={!!order} onClose={onClose} title="Diagnostic report" description="Confidential patient information" wide>
      <div className="modal-body print-report">
        <div className="report-letterhead">
          <Brand />
          <div>
            <strong>Riverside General Hospital</strong>
            <span>Department of Laboratory Medicine</span>
          </div>
        </div>
        <div className="report-document-title">
          <h2>LABORATORY INVESTIGATION REPORT</h2>
          <span className="mono">{order?.id}</span>
        </div>
        {patient && (
          <dl className="detail-grid report-demographics">
            <div>
              <dt>Patient name</dt>
              <dd>{patient.name}</dd>
            </div>
            <div>
              <dt>Patient ID</dt>
              <dd className="mono">{patient.code || patient.id}</dd>
            </div>
            <div>
              <dt>Age / Gender</dt>
              <dd>
                {calculateAge(patient.dob) ?? '—'} years / {patient.gender}
              </dd>
            </div>
            <div>
              <dt>Referring doctor</dt>
              <dd>{doctor?.name || '—'}</dd>
            </div>
            <div>
              <dt>Requested</dt>
              <dd>{order && formatDate(order.requestedAt, true)}</dd>
            </div>
            <div>
              <dt>Completed</dt>
              <dd>{order?.completedAt ? formatDate(order.completedAt, true) : 'Recorded by laboratory'}</dd>
            </div>
          </dl>
        )}
        <div className="report-investigation">
          <h3>{test?.name}</h3>
          <span>{test?.category}</span>
        </div>
        <div className="report-results">
          <h3>Results and laboratory findings</h3>
          <p>{order?.result || 'See the attached investigation report for detailed findings.'}</p>
        </div>
        <div className="report-signoff">
          <p>Recorded by {order?.uploadedBy || 'Laboratory services'}. Authorized laboratory report.</p>
          <small>Results must be interpreted in the context of clinical findings.</small>
        </div>
        {order?.fileData && (
          <a
            className="btn btn-secondary btn-md no-print report-download"
            href={order.fileData}
            download={order.fileName}
            onClick={() => toast('Original report attachment downloaded.')}
          >
            Download {order.fileName}
          </a>
        )}
      </div>
      <div className="modal-footer">
        <Button onClick={onClose}>Close</Button>
        <Button variant="primary" onClick={handlePrint}>
          <Printer size={15} />
          Print report
        </Button>
      </div>
    </Modal>
  );
}

export function BedAllocationModal({ open, onClose, admission, transfer = false, emergency = false }) {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [pid, setPid] = useState('');
  const [did, setDid] = useState('');
  const [category, setCategory] = useState('General');
  const [bedId, setBedId] = useState('');
  const [atTime, setAtTime] = useState(nowLocalDateTime());
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (open) {
      setPid(admission?.patientId || '');
      setDid(admission?.doctorId || '');
      setCategory(transfer ? admission?.transferCategory || 'General' : admission?.category || 'General');
      setBedId('');
      setAtTime(nowLocalDateTime());
      setReason(admission?.reason || '');
      setConfirmed(false);
    }
  }, [open, admission, transfer]);

  const availableBeds = db.beds.filter(
    (b) => b.category === category && !db.admissions.some((a) => a.status === 'Admitted' && a.bedId === b.id)
  );
  const patient = db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (user?.role !== 'IPD' || !user.permissions.includes(transfer ? 'Ward transfers' : 'Bed allocation')) {
      toast('Your account does not have permission to perform this bed allocation or transfer.', 'error');
      return;
    }
    if (!bedId || !availableBeds.some((b) => b.id === bedId)) {
      toast('Select an available bed in the authorized ward category.', 'error');
      return;
    }
    if (new Date(atTime).getTime() > Date.now() + 60000) {
      toast('The recorded date and time cannot be in the future.', 'error');
      return;
    }
    if (transfer && admission?.admittedAt && new Date(atTime) < new Date(admission.admittedAt)) {
      toast('Transfer time cannot be before admission time.', 'error');
      return;
    }
    if (emergency && db.admissions.some((a) => a.patientId === pid && a.status !== 'Discharged')) {
      toast('This patient already has an active admission or pending authorization.', 'error');
      return;
    }

    const chosenBed = db.beds.find((b) => b.id === bedId);
    const saved = commitToast(
      transfer
        ? `Transferred patient to ${category} / ${chosenBed.number}`
        : emergency
          ? `Recorded emergency admission in ${chosenBed.number}`
          : `Admitted patient and allocated bed ${chosenBed.number}`,
      pid,
      (draft) => {
        if (emergency) {
          draft.admissions.unshift({
            id: `IPD-${Math.max(4000, ...draft.admissions.map((a) => Number(a.id.split('-')[1]) || 0)) + 1}`,
            patientId: pid,
            doctorId: did,
            status: 'Admitted',
            category,
            reason,
            authorizedAt: new Date().toISOString(),
            admittedAt: new Date(atTime).toISOString(),
            bedId,
            emergency: true,
          });
        } else if (admission) {
          const target = draft.admissions.find((a) => a.id === admission.id);
          if (transfer) {
            target.transfers = [
              ...(target.transfers || []),
              {
                fromBedId: target.bedId || 'Unallocated',
                toBedId: bedId,
                fromCategory: target.category,
                toCategory: category,
                at: new Date(atTime).toISOString(),
              },
            ];
          }
          target.bedId = bedId;
          target.category = category;
          target.status = 'Admitted';
          if (transfer) target.transferCategory = undefined;
          else target.admittedAt = new Date(atTime).toISOString();
        }
      },
      transfer
        ? `Patient transferred to ${chosenBed.number}. The previous bed is now available.`
        : `Admission recorded. ${chosenBed.number} is now occupied.`
    );
    if (saved) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transfer ? 'Transfer patient to a target bed' : emergency ? 'Record emergency admission' : 'Admit patient & allocate bed'}
      description={
        transfer
          ? 'A doctor has authorized this ward transfer.'
          : emergency
            ? 'Use the emergency protocol when immediate admission is required.'
            : 'Complete this doctor-authorized admission.'
      }
      wide
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body stack">
          {emergency ? (
            <PatientSelect value={pid} onChange={setPid} />
          ) : (
            patient && (
              <div className="report-patient-inline">
                <strong>{patient.name}</strong>
                <span className="record-id mono">{patient.code || patient.id}</span>
              </div>
            )
          )}

          {emergency && (
            <Field label="Supervising doctor" required>
              <select required value={did} onChange={(e) => setDid(e.target.value)}>
                <option value="">Assign the responsible doctor</option>
                {db.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} / {d.department}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <div className="form-grid">
            <Field label={transfer ? 'Authorized target ward' : 'Ward category'} required>
              <select
                disabled={!emergency}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setBedId('');
                }}
              >
                {['General', 'Deluxe', 'ICU'].map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </Field>
            <Field label="Target room & bed number" required hint={`${availableBeds.length} available beds in ${category}.`}>
              <select required value={bedId} onChange={(e) => setBedId(e.target.value)}>
                <option value="">Choose an available bed</option>
                {availableBeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.number} / {b.ward} / Room {b.room}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {availableBeds.length === 0 && (
            <div className="error-banner">No beds are available in this category. Contact the supervising doctor.</div>
          )}

          <Field label={transfer ? 'Transfer date & time' : 'Admission date & time'} required>
            <input type="datetime-local" max={nowLocalDateTime()} value={atTime} onChange={(e) => setAtTime(e.target.value)} required />
          </Field>

          <Field label={emergency ? 'Emergency reason / triage notes' : 'Clinical admission reason'} required>
            <textarea required readOnly={!emergency} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>

          {emergency ? (
            <>
              <label className="checkbox-label">
                <input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                Emergency admission protocol confirmed. The supervising doctor has been notified.
              </label>
              <InfoNotice>
                Emergency admissions are explicitly flagged and linked to the supervising doctor.
              </InfoNotice>
            </>
          ) : (
            <InfoNotice>
              Bed allocation updates the live tracker immediately.{' '}
              {transfer
                ? 'The previous bed is released atomically when this transfer is saved.'
                : `Authorization by ${db.doctors.find((d) => d.id === did)?.name || 'Doctor'}.`}
            </InfoNotice>
          )}
        </div>
        <div className="modal-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!availableBeds.length}>
            <Check size={15} />
            {transfer ? 'Confirm bed transfer' : 'Confirm admission'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
