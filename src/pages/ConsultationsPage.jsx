import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  FileText,
  FlaskConical,
  Plus,
  Save,
  ShieldCheck,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmModal,
  DataTable,
  EmptyState,
  Field,
  FormModal,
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
import { formatCurrency, formatDate, formatTime12, todayISO } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function ConsultationsSchedulePage() {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const [tab, setTab] = useState('schedule');
  const [query, setQuery] = useState('');

  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);
  const myDocId = db.doctors.find((d) => d.staffId === user?.id)?.id;

  const scheduleRows = db.appointments.filter(
    (a) =>
      a.doctorId === myDocId &&
      a.date === todayISO() &&
      a.status !== 'Cancelled' &&
      `${a.patientId} ${findPatient(a.patientId)?.name || ''}`.toLowerCase().includes(query.toLowerCase())
  );

  const completedRows = db.consultations.filter(
    (c) =>
      c.doctorId === myDocId &&
      `${c.patientId} ${c.diagnosis} ${findPatient(c.patientId)?.name || ''}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading
        title="Consultations"
        description="Your daily patient schedule and clinical encounters recorded in this workspace."
        actions={
          <Button variant="primary" onClick={() => navigate('/patients')}>
            <Plus size={15} />
            New consultation
          </Button>
        }
      />

      <section className="panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Consultation views">
            <button
              role="tab"
              aria-selected={tab === 'schedule'}
              className={tab === 'schedule' ? 'tab-active' : ''}
              onClick={() => setTab('schedule')}
            >
              Today&apos;s schedule
              <span className="tab-count">{scheduleRows.length}</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'history'}
              className={tab === 'history' ? 'tab-active' : ''}
              onClick={() => setTab('history')}
            >
              Completed consultations
              <span className="tab-count">{completedRows.length}</span>
            </button>
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search your patients or diagnoses…" />
        </div>

        {tab === 'schedule' ? (
          <DataTable
            rows={scheduleRows}
            footerLabel="appointments"
            columns={[
              {
                key: 'patient',
                label: 'Patient',
                render: (a) => (
                  <PatientCell patient={findPatient(a.patientId)} onClick={() => navigate(`/patients/${a.patientId}`)} />
                ),
              },
              { key: 'time', label: 'Appointment', render: (a) => formatTime12(a.time) },
              { key: 'reason', label: 'Reason for visit', render: (a) => a.reason },
              { key: 'status', label: 'OPD status', render: (a) => <Badge status={a.status} /> },
              {
                key: 'action',
                label: '',
                render: (a) => (
                  <Button size="sm" onClick={() => navigate(`/consultations/${a.patientId}`)}>
                    <Stethoscope size={13} />
                    Open consultation
                  </Button>
                ),
              },
            ]}
            empty={
              <EmptyState
                title="No patients on your schedule"
                description="Reception appointments assigned to your doctor profile will appear here."
                action={() => navigate('/patients')}
                actionLabel="Open patient directory"
              />
            }
          />
        ) : (
          <DataTable
            rows={completedRows}
            footerLabel="consultations"
            columns={[
              {
                key: 'patient',
                label: 'Patient',
                render: (c) => (
                  <PatientCell patient={findPatient(c.patientId)} onClick={() => navigate(`/patients/${c.patientId}`)} />
                ),
              },
              { key: 'date', label: 'Recorded', render: (c) => formatDate(c.createdAt, true) },
              { key: 'diagnosis', label: 'Clinical assessment', render: (c) => c.diagnosis },
              { key: 'followup', label: 'Follow-up', render: (c) => (c.followUp ? formatDate(c.followUp) : 'Not scheduled') },
              {
                key: 'action',
                label: '',
                render: (c) => (
                  <Button size="sm" variant="ghost" onClick={() => navigate(`/patients/${c.patientId}`)}>
                    View record
                    <ArrowUpRight size={14} />
                  </Button>
                ),
              },
            ]}
            empty={
              <EmptyState
                title="No workspace consultations yet"
                description="Save a consultation from any patient record to record new clinical notes."
                action={() => navigate('/patients')}
                actionLabel="Select a patient"
              />
            }
          />
        )}
      </section>
    </>
  );
}

export function NewConsultationPage({ patientId }) {
  const { db, user } = useHospital();
  const { indices, resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [form, setForm] = useState({ symptoms: '', observations: '', diagnosis: '', instructions: '', followUp: '', labNotes: '' });
  const [meds, setMeds] = useState([{ id: crypto.randomUUID(), name: '', dosage: '', frequency: '', duration: '' }]);
  const [selectedTests, setSelectedTests] = useState([]);
  const [authorizeIpd, setAuthorizeIpd] = useState(false);
  const [wardCat, setWardCat] = useState('General');

  const patient = db.localPatients.find((p) => p.id === patientId || p.code === patientId) || resolvePatient(patientId);
  const myDoc = db.doctors.find((d) => d.staffId === user?.id);

  if (!patient) {
    return (
      <EmptyState
        title="Patient record not found"
        description="Select a registered patient to begin a consultation."
        action={() => navigate('/patients')}
        actionLabel="Open directory"
      />
    );
  }

  const pid = patient.id;
  const pCode = patient.code || pid;
  const csvConditions = indices?.conditionsByPatient.get(pid) || [];
  const csvAllergies = indices?.allergiesByPatient.get(pid) || [];
  const csvMedications = indices?.medicationsByPatient.get(pid) || [];
  const activeAdmission = db.admissions.find((a) => (a.patientId === pid || a.patientId === pCode) && a.status !== 'Discharged');

  const updateField = (k, val) => setForm((prev) => ({ ...prev, [k]: val }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!myDoc) {
      toast('Your account has no linked doctor profile. Ask an administrator to link your account.', 'error');
      return;
    }
    if (!form.symptoms.trim() || !form.observations.trim() || !form.diagnosis.trim()) {
      toast('Record symptoms, observations, and assessment before saving.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const ok = commitToast(
      'Saved a clinical consultation',
      pCode,
      (draft) => {
        draft.consultations.unshift({
          id: `ENC-${crypto.randomUUID().slice(0, 8)}`,
          patientId: pCode,
          doctorId: myDoc.id,
          createdAt: now,
          ...form,
          medicines: meds
            .filter((m) => m.name.trim())
            .map((m) => `${m.name} ${m.dosage} | ${m.frequency} | ${m.duration}`)
            .join('\n'),
        });
        const maxLab = Math.max(3000, ...draft.labOrders.map((l) => Number(l.id.split('-')[1]) || 0));
        selectedTests.forEach((tid, i) => {
          draft.labOrders.unshift({
            id: `LAB-${maxLab + i + 1}`,
            patientId: pCode,
            doctorId: myDoc.id,
            testId: tid,
            status: 'Pending',
            requestedAt: now,
            notes: form.labNotes || form.diagnosis,
          });
        });
        if (authorizeIpd && !activeAdmission) {
          const maxIpd = Math.max(4000, ...draft.admissions.map((a) => Number(a.id.split('-')[1]) || 0));
          draft.admissions.unshift({
            id: `IPD-${maxIpd + 1}`,
            patientId: pCode,
            doctorId: myDoc.id,
            status: 'Authorized',
            category: wardCat,
            reason: form.diagnosis,
            authorizedAt: now,
            emergency: false,
          });
        }
      },
      `Consultation saved.${selectedTests.length ? ` ${selectedTests.length} test request(s) sent to Lab.` : ''}${authorizeIpd ? ' Admission authorization sent to IPD.' : ''}`
    );
    if (ok) navigate(`/patients/${pCode}`);
  };

  return (
    <>
      <div className="back-link">
        <button onClick={() => navigate(`/patients/${pCode}`)}>
          <ArrowLeft size={14} />
          Back to patient record
        </button>
      </div>

      <PageHeading
        title="New consultation"
        description={`Clinical notes by ${myDoc?.name || user?.name}. Context panel displays verified CSV conditions, allergies & medications.`}
      />

      <PatientBanner patient={patient} />

      <form onSubmit={handleSubmit} className="consultation-layout">
        <div className="consultation-main">
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Clinical assessment</h2>
                <p>Document your findings and diagnosis.</p>
              </div>
              <Stethoscope size={19} className="muted" />
            </div>
            <div className="form-section">
              <Field label="Presenting symptoms" required>
                <textarea
                  required
                  value={form.symptoms}
                  onChange={(e) => updateField('symptoms', e.target.value)}
                  placeholder="Presenting complaint, duration, and relevant symptoms"
                />
              </Field>
              <Field label="Clinical observations" required>
                <textarea
                  required
                  value={form.observations}
                  onChange={(e) => updateField('observations', e.target.value)}
                  placeholder="Examination findings, vital signs, and clinical observations"
                />
              </Field>
              <Field label="Assessment / Diagnosis" required>
                <input
                  required
                  value={form.diagnosis}
                  onChange={(e) => updateField('diagnosis', e.target.value)}
                  placeholder="Record clinical assessment"
                />
              </Field>
            </div>
          </section>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Prescription</h2>
                <p>Include medicine, dosage, frequency, and duration.</p>
              </div>
              <Button
                size="sm"
                onClick={() => setMeds((prev) => [...prev, { id: crypto.randomUUID(), name: '', dosage: '', frequency: '', duration: '' }])}
              >
                <Plus size={13} />
                Add medicine
              </Button>
            </div>
            <div className="form-section">
              {meds.map((m, idx) => (
                <div key={m.id} className="medicine-row">
                  <Field label={`Medicine ${idx + 1}`}>
                    <input
                      value={m.name}
                      placeholder="Medicine name"
                      onChange={(e) => setMeds((prev) => prev.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)))}
                    />
                  </Field>
                  {['dosage', 'frequency', 'duration'].map((k) => (
                    <Field key={k} label={k[0].toUpperCase() + k.slice(1)}>
                      <input
                        required={!!m.name}
                        value={m[k]}
                        placeholder={k === 'dosage' ? '5 mg' : k === 'frequency' ? 'Once daily' : '30 days'}
                        onChange={(e) => setMeds((prev) => prev.map((x) => (x.id === m.id ? { ...x, [k]: e.target.value } : x)))}
                      />
                    </Field>
                  ))}
                  <IconButton
                    label="Remove medicine"
                    disabled={meds.length === 1}
                    onClick={() => setMeds((prev) => prev.filter((x) => x.id !== m.id))}
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Treatment &amp; follow-up</h2>
                <p>Instructions for the patient and care team.</p>
              </div>
              <CalendarDays size={18} className="muted" />
            </div>
            <div className="form-section">
              <Field label="Treatment instructions">
                <textarea
                  value={form.instructions}
                  onChange={(e) => updateField('instructions', e.target.value)}
                  placeholder="Care instructions and warning signs"
                />
              </Field>
              <Field label="Follow-up date">
                <input type="date" min={todayISO()} value={form.followUp} onChange={(e) => updateField('followUp', e.target.value)} />
              </Field>
            </div>
          </section>

          <div className="consultation-footer">
            <span>
              <ShieldCheck size={14} />
              Saved to {pCode}, accessible by authorized care teams.
            </span>
            <div className="table-actions">
              <Button onClick={() => navigate(`/patients/${pCode}`)}>Cancel</Button>
              <Button variant="primary" type="submit">
                <Save size={15} />
                Save consultation
              </Button>
            </div>
          </div>
        </div>

        <aside className="consultation-aside">
          <section className="panel">
            <div className="section-heading">
              <h2>Patient CSV context</h2>
              <FileText size={17} className="muted" />
            </div>
            <div className="form-section">
              <div className="allergy-notice">
                <AlertTriangle size={15} />
                <span>
                  {csvAllergies.length
                    ? csvAllergies.map((a) => `${a.description} (${a.maxSeverity})`).join(', ')
                    : 'No allergies recorded in allergies.csv'}
                </span>
              </div>
              <div>
                <span className="context-label">Active recorded conditions ({csvConditions.filter((c) => !c.stop).length})</span>
                <p className="context-copy">
                  {csvConditions
                    .filter((c) => !c.stop)
                    .slice(0, 4)
                    .map((c) => c.description)
                    .join(' · ') || 'None active'}
                </p>
              </div>
              <div>
                <span className="context-label">Active recorded medications ({csvMedications.filter((m) => !m.stop).length})</span>
                <p className="context-copy">
                  {csvMedications
                    .filter((m) => !m.stop)
                    .slice(0, 4)
                    .map((m) => m.description)
                    .join(' · ') || 'None active'}
                </p>
              </div>
            </div>
          </section>

          {user?.permissions.includes('Test requests') && (
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Request diagnostic tests</h2>
                  <p>From the Admin-defined test catalog</p>
                </div>
                <FlaskConical size={17} className="muted" />
              </div>
              <div className="test-checklist">
                {db.tests.map((t) => {
                  const alreadyPending = db.labOrders.some(
                    (l) => l.patientId === pCode && l.testId === t.id && ['Pending', 'Sample Collected'].includes(l.status)
                  );
                  return (
                    <label key={t.id} className={`test-option ${alreadyPending ? 'option-disabled' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={alreadyPending}
                        checked={selectedTests.includes(t.id)}
                        onChange={(e) =>
                          setSelectedTests((prev) => (e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)))
                        }
                      />
                      <span>
                        <strong>{t.name}</strong>
                        <small>{alreadyPending ? 'Already requested' : `${formatCurrency(t.charge, 0)} / ${t.turnaround}`}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
              {selectedTests.length > 0 && (
                <div className="form-section">
                  <Field label="Investigation notes">
                    <textarea
                      value={form.labNotes}
                      onChange={(e) => updateField('labNotes', e.target.value)}
                      placeholder="Clinical context for laboratory"
                    />
                  </Field>
                </div>
              )}
            </section>
          )}

          {user?.permissions.includes('Admission authorization') && (
            <section className="panel">
              <div className="section-heading">
                <h2>Inpatient authorization</h2>
                <BedDouble size={18} className="muted" />
              </div>
              <div className="form-section">
                {activeAdmission ? (
                  <InfoNotice>
                    This patient has an {activeAdmission.status.toLowerCase()} {activeAdmission.category} admission.
                  </InfoNotice>
                ) : (
                  <>
                    <label className="checkbox-label">
                      <input type="checkbox" checked={authorizeIpd} onChange={(e) => setAuthorizeIpd(e.target.checked)} />
                      Authorize IPD admission
                    </label>
                    {authorizeIpd && (
                      <Field label="Authorized ward category">
                        <select value={wardCat} onChange={(e) => setWardCat(e.target.value)}>
                          {['General', 'Deluxe', 'ICU'].map((w) => (
                            <option key={w}>{w}</option>
                          ))}
                        </select>
                      </Field>
                    )}
                    <p className="field-hint">IPD staff allocate a specific bed after authorization is saved.</p>
                  </>
                )}
              </div>
            </section>
          )}
        </aside>
      </form>
    </>
  );
}

export function AdmissionAuthorizationsPage() {
  const { db, user } = useHospital();
  const { data: dataset, resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);

  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);
  const myDoc = db.doctors.find((d) => d.staffId === user?.id);

  const eligiblePatients = [...db.localPatients, ...(dataset?.patients?.slice(0, 80) || [])].filter(
    (p) => !db.admissions.some((a) => (a.patientId === p.id || a.patientId === p.code) && a.status !== 'Discharged')
  );

  const fields = [
    {
      name: 'patientId',
      label: 'Patient record',
      required: true,
      options: eligiblePatients.map((p) => ({ label: `${p.code || p.id} — ${p.name}`, value: p.code || p.id })),
    },
    {
      name: 'category',
      label: 'Ward category',
      required: true,
      options: ['General', 'Deluxe', 'ICU'].map((w) => ({ label: w, value: w })),
    },
    { name: 'reason', label: 'Clinical reason for admission', type: 'textarea', required: true },
  ];

  const handleAuthorize = (vals) => {
    if (!myDoc) {
      toast('A linked doctor profile is required to authorize admission.', 'error');
      return false;
    }
    if (db.admissions.some((a) => a.patientId === vals.patientId && a.status !== 'Discharged')) {
      toast('This patient already has an active admission or pending authorization.', 'error');
      return false;
    }
    return commitToast(
      'Authorized inpatient admission',
      vals.patientId,
      (draft) => {
        draft.admissions.unshift({
          ...vals,
          id: `IPD-${Math.max(4000, ...draft.admissions.map((a) => Number(a.id.split('-')[1]) || 0)) + 1}`,
          doctorId: myDoc.id,
          status: 'Authorized',
          authorizedAt: new Date().toISOString(),
          emergency: false,
        });
      },
      'Admission authorized. Visible in IPD queue.'
    );
  };

  const rows = db.admissions.filter(
    (a) =>
      a.doctorId === myDoc?.id &&
      `${a.patientId} ${findPatient(a.patientId)?.name || ''}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading
        title="Admission authorizations"
        description="Authorize inpatient admission, discharge, and ward transfers for your patients."
        actions={
          <Button variant="primary" onClick={() => setAuthModalOpen(true)}>
            <Plus size={15} />
            Authorize admission
          </Button>
        }
      />

      <div className="mb-24">
        <InfoNotice>
          Clinical authorization belongs to the doctor. IPD staff record admission and discharge times and choose specific
          beds from the authorized ward category.
        </InfoNotice>
      </div>

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search your patients or Patient IDs…" />
        </div>

        <DataTable
          rows={rows}
          footerLabel="authorizations"
          columns={[
            {
              key: 'patient',
              label: 'Patient',
              render: (a) => (
                <PatientCell patient={findPatient(a.patientId)} onClick={() => navigate(`/patients/${a.patientId}`)} />
              ),
            },
            {
              key: 'category',
              label: 'Ward / Bed',
              render: (a) => (
                <>
                  {a.category}
                  <span className="cell-secondary">
                    {db.beds.find((b) => b.id === a.bedId)?.number || 'Awaiting allocation'}
                  </span>
                </>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              render: (a) => (
                <>
                  <Badge status={a.status} />
                  {a.emergency && <span className="cell-secondary danger-text">Emergency admission</span>}
                </>
              ),
            },
            {
              key: 'auth',
              label: 'Clinical authorization',
              render: (a) =>
                a.dischargeAuthorized ? (
                  <span className="accent-text">Discharge authorized</span>
                ) : a.transferCategory ? (
                  <span className="accent-text">Transfer to {a.transferCategory}</span>
                ) : (
                  <span className="muted">{a.status === 'Discharged' ? 'Care completed' : 'Admission authorized'}</span>
                ),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (a) =>
                a.status === 'Admitted' ? (
                  <div className="table-actions">
                    <Button
                      size="sm"
                      disabled={a.dischargeAuthorized || !!a.transferCategory}
                      onClick={() => setTransferTarget(a)}
                    >
                      Authorize transfer
                    </Button>
                    <Button
                      size="sm"
                      disabled={a.dischargeAuthorized || !!a.transferCategory}
                      onClick={() => setDischargeTarget(a)}
                    >
                      Authorize discharge
                    </Button>
                  </div>
                ) : (
                  <span className="muted">{a.status === 'Authorized' ? 'Awaiting IPD' : 'Recorded'}</span>
                ),
            },
          ]}
          empty={
            <EmptyState
              title="No authorization records"
              description="Authorize an admission for a patient who needs inpatient care."
              action={() => (query ? setQuery('') : setAuthModalOpen(true))}
              actionLabel={query ? 'Clear search' : 'Authorize admission'}
            />
          }
        />
      </section>

      <FormModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Authorize inpatient admission"
        description="This request appears immediately in the IPD admissions queue."
        fields={fields}
        initial={{ category: 'General' }}
        onSubmit={handleAuthorize}
        submitLabel="Authorize admission"
      />

      <ConfirmModal
        open={!!dischargeTarget}
        onClose={() => setDischargeTarget(null)}
        title="Authorize patient discharge?"
        description="IPD staff will receive this clinical authorization and complete the discharge."
        confirmLabel="Authorize discharge"
        onConfirm={() => {
          if (!dischargeTarget) return;
          commitToast(
            'Authorized inpatient discharge',
            dischargeTarget.patientId,
            (draft) => {
              draft.admissions.find((a) => a.id === dischargeTarget.id).dischargeAuthorized = true;
            },
            'Discharge authorized. IPD can now complete the discharge.'
          );
        }}
      />

      <FormModal
        open={!!transferTarget}
        onClose={() => setTransferTarget(null)}
        title="Authorize a ward transfer"
        description="Choose the target ward category. IPD staff will select the specific available bed."
        fields={[
          {
            name: 'category',
            label: 'Target ward category',
            required: true,
            options: ['General', 'Deluxe', 'ICU'].map((w) => ({ label: w, value: w })),
          },
        ]}
        initial={{ category: transferTarget?.category === 'General' ? 'Deluxe' : 'General' }}
        submitLabel="Authorize ward transfer"
        onSubmit={(vals) => {
          if (!transferTarget) return false;
          return commitToast(
            `Authorized ward transfer to ${vals.category}`,
            transferTarget.patientId,
            (draft) => {
              draft.admissions.find((a) => a.id === transferTarget.id).transferCategory = vals.category;
            },
            'Ward transfer authorized.'
          );
        }}
      />
    </>
  );
}
