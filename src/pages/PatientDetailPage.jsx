import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarPlus,
  ClipboardList,
  FlaskConical,
  MapPin,
  Pencil,
  Pill,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { TrendLineChart } from '../components/Charts.jsx';
import { AppointmentModal, PatientFormModal } from '../components/Modals.jsx';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  PageHeading,
  PatientBanner,
  SearchInput,
  ViewSkeleton,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import {
  ALLERGY_SEVERITY_TONES,
  ENCOUNTER_CLASS_LABELS,
  ENCOUNTER_CLASS_TONES,
  OBSERVATION_CATEGORY_LABELS,
} from '../utils/clinicalRefs.js';
import { calculateAge, formatCurrency, formatDate, formatInt, formatTime12 } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function PatientDetailPage({ id }) {
  const { db, user } = useHospital();
  const { status: dsStatus, indices, resolvePatient, loadPatientObservations } = useDataset();

  const [activeTab, setActiveTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);

  // Sub-filters per tab
  const [condFilter, setCondFilter] = useState('all');
  const [condSearch, setCondSearch] = useState('');
  const [medFilter, setMedFilter] = useState('all');
  const [medSearch, setMedSearch] = useState('');
  const [encClassFilter, setEncClassFilter] = useState('all');
  const [encSearch, setEncSearch] = useState('');

  // Lazy-loaded sharded observations for this patient
  const [observations, setObservations] = useState([]);
  const [obsLoading, setObsLoading] = useState(false);
  const [obsCatFilter, setObsCatFilter] = useState('all');
  const [obsSearch, setObsSearch] = useState('');
  const [vitalMetric, setVitalMetric] = useState('Systolic Blood Pressure');

  const rawPatient = useMemo(() => {
    const localMatch = db.localPatients.find((p) => p.id === id || p.code === id);
    if (localMatch) return localMatch;
    const dsMatch = resolvePatient(id);
    if (!dsMatch) return null;
    const ov = db.patientOverrides[dsMatch.id];
    return ov ? { ...dsMatch, ...ov } : dsMatch;
  }, [id, db.localPatients, db.patientOverrides, resolvePatient]);

  useEffect(() => {
    setActiveTab('overview');
    setObservations([]);
  }, [id]);

  useEffect(() => {
    if (!rawPatient || rawPatient.source === 'local' || dsStatus !== 'ready') return;
    let cancelled = false;
    setObsLoading(true);
    loadPatientObservations(rawPatient.id)
      .then((rows) => {
        if (!cancelled) setObservations(rows);
      })
      .catch(() => {
        if (!cancelled) setObservations([]);
      })
      .finally(() => {
        if (!cancelled) setObsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rawPatient, dsStatus, loadPatientObservations]);

  const pid = rawPatient?.id || '';
  const pCode = rawPatient?.code || pid;
  const age = rawPatient ? calculateAge(rawPatient.dob, rawPatient.deathdate || undefined) : null;

  const encounters = indices?.encountersByPatient.get(pid) || [];
  const conditions = indices?.conditionsByPatient.get(pid) || [];
  const allergies = indices?.allergiesByPatient.get(pid) || [];
  const medications = indices?.medicationsByPatient.get(pid) || [];

  const localAppointments = db.appointments
    .filter((a) => pid && (a.patientId === pid || a.patientId === pCode))
    .sort((a, b) => a.date.localeCompare(b.date));
  const localLabOrders = db.labOrders.filter((l) => pid && (l.patientId === pid || l.patientId === pCode));
  const localConsultations = db.consultations
    .filter((c) => pid && (c.patientId === pid || c.patientId === pCode))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const localActivities = db.activities.filter((a) => pid && (a.entity === pid || a.entity === pCode));
  const activeAdmission = db.admissions.find(
    (a) => pid && (a.patientId === pid || a.patientId === pCode) && a.status !== 'Discharged'
  );

  // Connected care team & facilities from encounters
  const careFacilities = useMemo(() => {
    const orgIds = new Set();
    const provIds = new Set();
    const payerIds = new Set();
    for (const e of encounters) {
      if (e.organizationId) orgIds.add(e.organizationId);
      if (e.providerId) provIds.add(e.providerId);
      if (e.payerId) payerIds.add(e.payerId);
    }
    return {
      organizations: [...orgIds].map((oid) => indices?.organizationById.get(oid)).filter(Boolean),
      providers: [...provIds].map((prid) => indices?.providerById.get(prid)).filter(Boolean),
      payers: [...payerIds].map((pyid) => indices?.payerById.get(pyid)).filter(Boolean),
    };
  }, [encounters, indices]);

  // Latest vital snapshot from observations.csv
  const latestVitals = useMemo(() => {
    const targets = [
      { desc: 'Systolic Blood Pressure', short: 'Systolic BP' },
      { desc: 'Diastolic Blood Pressure', short: 'Diastolic BP' },
      { desc: 'Heart rate', short: 'Heart rate' },
      { desc: 'Respiratory rate', short: 'Resp. rate' },
      { desc: 'Body Weight', short: 'Weight' },
      { desc: 'Body Height', short: 'Height' },
      { desc: 'Body Mass Index', short: 'BMI' },
      { desc: 'Pain severity - 0-10 verbal numeric rating [Score] - Reported', short: 'Pain score' },
    ];
    const found = [];
    for (const t of targets) {
      const match = observations.find((o) => o.description === t.desc && o.value !== '');
      if (match) {
        found.push({
          ...t,
          value: match.value,
          units: match.units,
          date: match.date,
        });
      }
    }
    return found;
  }, [observations]);

  const vitalTrendData = useMemo(() => {
    return observations
      .filter((o) => o.description === vitalMetric && Number.isFinite(Number(o.value)))
      .slice(0, 24)
      .reverse()
      .map((o) => ({
        dateLabel: o.date.slice(0, 10),
        value: Number(o.value),
        units: o.units,
      }));
  }, [observations, vitalMetric]);

  const obsCategories = useMemo(() => {
    const counts = {};
    for (const o of observations) {
      counts[o.category] = (counts[o.category] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [observations]);

  const filteredConditions = useMemo(() => {
    const q = condSearch.trim().toLowerCase();
    return conditions.filter((c) => {
      if (condFilter === 'active' && c.stop) return false;
      if (condFilter === 'resolved' && !c.stop) return false;
      if (!q) return true;
      return `${c.description} ${c.code}`.toLowerCase().includes(q);
    });
  }, [conditions, condFilter, condSearch]);

  const filteredMedications = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    return medications.filter((m) => {
      if (medFilter === 'active' && m.stop) return false;
      if (medFilter === 'completed' && !m.stop) return false;
      if (!q) return true;
      return `${m.description} ${m.code} ${m.reasonDescription}`.toLowerCase().includes(q);
    });
  }, [medications, medFilter, medSearch]);

  const filteredEncounters = useMemo(() => {
    const q = encSearch.trim().toLowerCase();
    return encounters.filter((e) => {
      if (encClassFilter !== 'all' && e.encounterClass !== encClassFilter) return false;
      if (!q) return true;
      const prov = indices?.providerById.get(e.providerId);
      const org = indices?.organizationById.get(e.organizationId);
      return `${e.description} ${e.reasonDescription} ${prov?.name || ''} ${org?.name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [encounters, encClassFilter, encSearch, indices]);

  const filteredObservations = useMemo(() => {
    const q = obsSearch.trim().toLowerCase();
    return observations.filter((o) => {
      if (obsCatFilter !== 'all' && o.category !== obsCatFilter) return false;
      if (!q) return true;
      return `${o.description} ${o.code} ${o.value} ${o.units}`.toLowerCase().includes(q);
    });
  }, [observations, obsCatFilter, obsSearch]);

  if (dsStatus === 'loading' && !rawPatient) {
    return <ViewSkeleton />;
  }

  if (!rawPatient || !user) {
    return (
      <EmptyState
        title="Patient record not found"
        description={`No record exists for "${id}". Verify the Patient ID or return to the directory.`}
        action={() => navigate('/patients')}
        actionLabel="Return to directory"
      />
    );
  }

  const hasSevereAllergy = allergies.some((a) => a.maxSeverity === 'SEVERE');
  const totalMedCost = medications.reduce((sum, m) => sum + (m.totalCost || 0), 0);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'conditions', label: 'Conditions & allergies', count: conditions.length + allergies.length },
    { id: 'medications', label: 'Medications', count: medications.length },
    { id: 'observations', label: 'Vitals & observations', count: rawPatient.observationCount || observations.length },
    { id: 'encounters', label: 'Encounters & care team', count: encounters.length },
    { id: 'timeline', label: 'Workspace & labs', count: localAppointments.length + localLabOrders.length + localConsultations.length },
  ];

  return (
    <>
      <div className="back-link">
        <button onClick={() => navigate('/patients')}>
          <ArrowLeft size={14} />
          Back to patient directory
        </button>
      </div>

      <PageHeading
        title="Patient clinical dossier"
        description="Unified record connecting CSV clinical history, providers, organizations, and active department workflows."
        actions={
          user.role === 'Reception' ? (
            <>
              <Button disabled={!user.permissions.includes('Patient demographics')} onClick={() => setEditOpen(true)}>
                <Pencil size={14} />
                Edit details
              </Button>
              <Button
                variant="primary"
                disabled={!user.permissions.includes('Appointment booking')}
                onClick={() => setBookOpen(true)}
              >
                <CalendarPlus size={15} />
                Book appointment
              </Button>
            </>
          ) : user.role === 'Doctor' ? (
            <Button
              variant="primary"
              disabled={!user.permissions.includes('Clinical records')}
              onClick={() => navigate(`/consultations/${pCode}`)}
            >
              <Stethoscope size={16} />
              New consultation
            </Button>
          ) : user.role === 'Laboratory' ? (
            <Button variant="primary" onClick={() => navigate(`/laboratory/${pCode}`)}>
              <FlaskConical size={15} />
              View test requests
            </Button>
          ) : user.role === 'IPD' ? (
            <Button variant="primary" onClick={() => navigate(`/admissions/${pCode}`)}>
              Manage admission
            </Button>
          ) : (
            <Button variant="primary" onClick={() => navigate(`/queue/${pCode}`)}>
              View outpatient queue
            </Button>
          )
        }
      />

      <PatientBanner patient={rawPatient} />

      {allergies.length > 0 && (
        <div className={`allergy-notice ${hasSevereAllergy ? 'allergy-notice-severe' : ''} mb-24`}>
          <AlertTriangle size={17} />
          <div>
            <strong>Recorded allergies &amp; intolerances ({allergies.length}):</strong>{' '}
            {allergies
              .slice(0, 4)
              .map(
                (a) =>
                  `${a.description} (${a.maxSeverity !== 'UNSPECIFIED' ? a.maxSeverity : a.category}${a.reaction1 ? ` · ${a.reaction1}` : ''})`
              )
              .join(' · ')}
            {allergies.length > 4 ? ` · +${allergies.length - 4} more` : ''}
          </div>
        </div>
      )}

      <section className="panel record-panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Patient dossier sections">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={activeTab === t.id}
                className={activeTab === t.id ? 'tab-active' : ''}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
                {t.count !== undefined && <span className="tab-count">{formatInt(t.count)}</span>}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'overview' && (
          <div className="record-overview">
            <div className="record-main">
              <section className="record-section">
                <h3>Patient demographics (sensitive IDs excluded)</h3>
                <dl className="detail-grid three-col">
                  <div>
                    <dt>Patient code</dt>
                    <dd className="mono accent-text">{pCode}</dd>
                  </div>
                  <div>
                    <dt>Date of birth</dt>
                    <dd>
                      {formatDate(rawPatient.dob)} {age !== null ? `(${age} yrs)` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Vital status</dt>
                    <dd>
                      {rawPatient.deathdate ? (
                        <Badge status="Deceased">Deceased · {formatDate(rawPatient.deathdate)}</Badge>
                      ) : (
                        <Badge status="Living" />
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Gender</dt>
                    <dd>{rawPatient.gender || '—'}</dd>
                  </div>
                  <div>
                    <dt>Marital status</dt>
                    <dd>{rawPatient.marital === 'M' ? 'Married' : rawPatient.marital === 'S' ? 'Single' : '—'}</dd>
                  </div>
                  <div>
                    <dt>Race / Ethnicity</dt>
                    <dd>
                      {[rawPatient.race, rawPatient.ethnicity].filter(Boolean).join(' · ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Healthcare expenses</dt>
                    <dd className="mono">
                      {rawPatient.source === 'local' ? '—' : formatCurrency(rawPatient.expenses)}
                    </dd>
                  </div>
                  <div>
                    <dt>Healthcare coverage</dt>
                    <dd className="mono">
                      {rawPatient.source === 'local' ? '—' : formatCurrency(rawPatient.coverage)}
                    </dd>
                  </div>
                  <div>
                    <dt>Insurance payers</dt>
                    <dd>
                      {careFacilities.payers.length
                        ? careFacilities.payers.map((py) => py.name).join(', ')
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="record-section">
                <h3>Address &amp; origin</h3>
                <dl className="detail-grid">
                  <div>
                    <dt>
                      <MapPin size={12} /> Street address
                    </dt>
                    <dd>{rawPatient.address || '—'}</dd>
                  </div>
                  <div>
                    <dt>City / State / ZIP</dt>
                    <dd>
                      {[rawPatient.city, rawPatient.state, rawPatient.zip].filter(Boolean).join(', ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>County</dt>
                    <dd>{rawPatient.county || '—'}</dd>
                  </div>
                  <div>
                    <dt>Birthplace</dt>
                    <dd>{rawPatient.birthplace || '—'}</dd>
                  </div>
                </dl>
              </section>

              <section className="record-section">
                <h3>Latest recorded vital signs</h3>
                {obsLoading ? (
                  <p className="muted">Loading patient observations shard…</p>
                ) : latestVitals.length > 0 ? (
                  <div className="vitals-grid">
                    {latestVitals.map((v) => (
                      <div key={v.desc} className="vital-tile">
                        <span className="vital-label">{v.short}</span>
                        <strong className="vital-value mono">
                          {v.value} <small>{v.units}</small>
                        </strong>
                        <span className="vital-date">{formatDate(v.date)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No vital-sign measurements recorded in observations.csv for this patient.</p>
                )}
              </section>
            </div>

            <aside className="record-aside">
              <section className="record-section">
                <h3>
                  Clinical summary <span className="subtle-tag">CSV Truth</span>
                </h3>
                <dl className="detail-grid">
                  <div>
                    <dt>Encounters</dt>
                    <dd className="mono">{formatInt(encounters.length)}</dd>
                  </div>
                  <div>
                    <dt>Active conditions</dt>
                    <dd className="mono">{formatInt(conditions.filter((c) => !c.stop).length)}</dd>
                  </div>
                  <div>
                    <dt>Active medications</dt>
                    <dd className="mono">{formatInt(medications.filter((m) => !m.stop).length)}</dd>
                  </div>
                  <div>
                    <dt>Recorded allergies</dt>
                    <dd className="mono">{formatInt(allergies.length)}</dd>
                  </div>
                </dl>
              </section>

              <section className="record-section">
                <h3>
                  Hospitals &amp; care team <span className="subtle-tag">{careFacilities.organizations.length}</span>
                </h3>
                {careFacilities.organizations.length ? (
                  <div className="stack-sm">
                    {careFacilities.organizations.slice(0, 4).map((org) => (
                      <div key={org.id} className="facility-mini-card">
                        <Building2 size={14} />
                        <div>
                          <strong>{org.name}</strong>
                          <span>
                            {org.city}, {org.state}
                            {org.phone ? ` · ${org.phone}` : ''}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No historical facilities linked.</p>
                )}
              </section>

              {activeAdmission && (
                <section className="record-section">
                  <h3>Inpatient care</h3>
                  <div className="admission-summary">
                    <Badge status={activeAdmission.status} />
                    <p>
                      {activeAdmission.category} ward <span className="dot-separator" />{' '}
                      {db.beds.find((b) => b.id === activeAdmission.bedId)?.number || 'Awaiting bed allocation'}
                    </p>
                    <p>{activeAdmission.reason}</p>
                  </div>
                </section>
              )}

              <div className="record-access-note">
                <ShieldCheck size={20} />
                <p>
                  Historical dataset entries reflect recorded synthetic CSV data and must not be interpreted as new
                  diagnoses or treatment recommendations.
                </p>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'conditions' && (
          <div className="stack">
            <section className="record-section">
              <h3>Recorded allergies &amp; intolerances ({allergies.length})</h3>
              <DataTable
                rows={allergies}
                pageSize={6}
                footerLabel="allergies"
                rowKey={(a, i) => `${a.code}-${a.start}-${i}`}
                columns={[
                  {
                    key: 'allergen',
                    label: 'Substance / Allergen',
                    sortValue: (a) => a.description,
                    render: (a) => (
                      <>
                        <span className="medium">{a.description}</span>
                        <span className="cell-secondary mono">Code {a.code || '—'}</span>
                      </>
                    ),
                  },
                  {
                    key: 'type',
                    label: 'Type / Category',
                    render: (a) => (
                      <>
                        <span className="medium">{a.type || '—'}</span>
                        <span className="cell-secondary">{a.category || '—'}</span>
                      </>
                    ),
                  },
                  {
                    key: 'reaction',
                    label: 'Recorded reactions',
                    render: (a) => (
                      <div className="stack-xs">
                        {a.reaction1 ? (
                          <span>
                            {a.reaction1}{' '}
                            {a.severity1 && <Badge status={a.severity1} tone={ALLERGY_SEVERITY_TONES[a.severity1]} />}
                          </span>
                        ) : (
                          <span className="muted">No reaction detail</span>
                        )}
                        {a.reaction2 && (
                          <span>
                            {a.reaction2}{' '}
                            {a.severity2 && <Badge status={a.severity2} tone={ALLERGY_SEVERITY_TONES[a.severity2]} />}
                          </span>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'start',
                    label: 'Recorded on',
                    sortValue: (a) => a.start,
                    render: (a) => formatDate(a.start),
                  },
                ]}
                empty={
                  <EmptyState
                    title="No recorded allergies"
                    description="No allergies or intolerances are listed in allergies.csv for this patient."
                  />
                }
              />
            </section>

            <section className="record-section">
              <h3>Medical conditions &amp; findings ({conditions.length})</h3>
              <div className="table-toolbar">
                <SearchInput value={condSearch} onChange={setCondSearch} placeholder="Search conditions or SNOMED codes…" />
                <select
                  className="filter-select"
                  aria-label="Filter condition status"
                  value={condFilter}
                  onChange={(e) => setCondFilter(e.target.value)}
                >
                  <option value="all">All ({conditions.length})</option>
                  <option value="active">Active / Ongoing ({conditions.filter((c) => !c.stop).length})</option>
                  <option value="resolved">Resolved ({conditions.filter((c) => !!c.stop).length})</option>
                </select>
              </div>
              <DataTable
                rows={filteredConditions}
                pageSize={10}
                footerLabel="conditions"
                rowKey={(c, i) => `${c.encounterId}-${c.code}-${c.start}-${i}`}
                columns={[
                  {
                    key: 'description',
                    label: 'Condition / Finding',
                    sortValue: (c) => c.description,
                    render: (c) => (
                      <>
                        <span className="medium">{c.description}</span>
                        <span className="cell-secondary mono">SNOMED {c.code}</span>
                      </>
                    ),
                  },
                  {
                    key: 'start',
                    label: 'Onset date',
                    sortValue: (c) => c.start,
                    render: (c) => formatDate(c.start),
                  },
                  {
                    key: 'stop',
                    label: 'Resolved date',
                    sortValue: (c) => c.stop || '9999',
                    render: (c) => (c.stop ? formatDate(c.stop) : <span className="muted">Ongoing</span>),
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    render: (c) => (c.stop ? <Badge status="Resolved" /> : <Badge status="Active" tone="amber" />),
                  },
                  {
                    key: 'encounter',
                    label: 'Linked encounter',
                    render: (c) => {
                      const enc = indices?.encounterById.get(c.encounterId);
                      return enc ? enc.description : <span className="mono">{c.encounterId.slice(0, 8)}</span>;
                    },
                  },
                ]}
              />
            </section>
          </div>
        )}

        {activeTab === 'medications' && (
          <div className="stack">
            <div className="mini-stats-row">
              <div className="mini-stat-box">
                <span>Total prescriptions</span>
                <strong className="mono">{formatInt(medications.length)}</strong>
              </div>
              <div className="mini-stat-box">
                <span>Active / No stop date</span>
                <strong className="mono">{formatInt(medications.filter((m) => !m.stop).length)}</strong>
              </div>
              <div className="mini-stat-box">
                <span>Cumulative medication cost</span>
                <strong className="mono">{formatCurrency(totalMedCost)}</strong>
              </div>
            </div>

            <div className="table-toolbar">
              <SearchInput value={medSearch} onChange={setMedSearch} placeholder="Search medications, RxNorm codes, or reasons…" />
              <select
                className="filter-select"
                aria-label="Filter medication status"
                value={medFilter}
                onChange={(e) => setMedFilter(e.target.value)}
              >
                <option value="all">All medications</option>
                <option value="active">Active (no stop date)</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <DataTable
              rows={filteredMedications}
              pageSize={10}
              footerLabel="medications"
              rowKey={(m, i) => `${m.encounterId}-${m.code}-${m.start}-${i}`}
              columns={[
                {
                  key: 'description',
                  label: 'Medication',
                  sortValue: (m) => m.description,
                  render: (m) => (
                    <>
                      <span className="medium">{m.description}</span>
                      <span className="cell-secondary">
                        <span className="mono">Rx {m.code}</span>
                        {m.reasonDescription ? ` · Reason: ${m.reasonDescription}` : ''}
                      </span>
                    </>
                  ),
                },
                {
                  key: 'dates',
                  label: 'Start / Stop',
                  sortValue: (m) => m.start,
                  render: (m) => (
                    <>
                      <span>{formatDate(m.start)}</span>
                      <span className="cell-secondary">{m.stop ? `Stopped ${formatDate(m.stop)}` : 'Ongoing'}</span>
                    </>
                  ),
                },
                {
                  key: 'dispenses',
                  label: 'Dispenses',
                  sortValue: (m) => m.dispenses,
                  render: (m) => <span className="mono">{formatInt(m.dispenses)}</span>,
                },
                {
                  key: 'cost',
                  label: 'Total cost / Coverage',
                  sortValue: (m) => m.totalCost,
                  render: (m) => (
                    <>
                      <span className="medium mono">{formatCurrency(m.totalCost)}</span>
                      <span className="cell-secondary mono">
                        Payer cov: {formatCurrency(m.payerCoverage)} ({indices?.payerById.get(m.payerId)?.name || '—'})
                      </span>
                    </>
                  ),
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (m) => (m.stop ? <Badge status="Completed" tone="slate" /> : <Badge status="Active" />),
                },
              ]}
              empty={
                <EmptyState
                  title="No medication records found"
                  description="No matching entries in medications.csv for this patient."
                  action={() => {
                    setMedSearch('');
                    setMedFilter('all');
                  }}
                  actionLabel="Clear filters"
                />
              }
            />
          </div>
        )}

        {activeTab === 'observations' && (
          <div className="stack">
            <section className="record-section">
              <div className="section-heading inline-section">
                <div>
                  <h2>Vital sign trend</h2>
                  <p>Plotted directly from recorded measurements in observations.csv</p>
                </div>
                <select
                  aria-label="Select vital sign series"
                  className="filter-select"
                  value={vitalMetric}
                  onChange={(e) => setVitalMetric(e.target.value)}
                >
                  {[
                    'Systolic Blood Pressure',
                    'Diastolic Blood Pressure',
                    'Heart rate',
                    'Respiratory rate',
                    'Body Weight',
                    'Body Height',
                    'Body Mass Index',
                  ].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {obsLoading ? (
                <p className="muted">Streaming observation shard…</p>
              ) : (
                <TrendLineChart
                  data={vitalTrendData}
                  xKey="dateLabel"
                  series={[{ key: 'value', label: vitalMetric }]}
                  formatValue={(v) => `${v}${vitalTrendData[0]?.units ? ` ${vitalTrendData[0].units}` : ''}`}
                  ariaLabel={`${vitalMetric} trend for ${rawPatient.name}`}
                />
              )}
            </section>

            <section className="record-section">
              <div className="table-toolbar">
                <SearchInput value={obsSearch} onChange={setObsSearch} placeholder="Search observation, LOINC code, or value…" />
                <select
                  className="filter-select"
                  aria-label="Filter observation category"
                  value={obsCatFilter}
                  onChange={(e) => setObsCatFilter(e.target.value)}
                >
                  <option value="all">All categories ({observations.length})</option>
                  {obsCategories.map(([cat, count]) => (
                    <option key={cat} value={cat}>
                      {OBSERVATION_CATEGORY_LABELS[cat] || cat} ({count})
                    </option>
                  ))}
                </select>
              </div>

              <DataTable
                rows={filteredObservations}
                pageSize={12}
                footerLabel="observations"
                rowKey={(o, i) => `${o.date}-${o.code}-${i}`}
                columns={[
                  {
                    key: 'date',
                    label: 'Recorded',
                    sortValue: (o) => o.date,
                    render: (o) => <span className="mono">{formatDate(o.date, true)}</span>,
                  },
                  {
                    key: 'category',
                    label: 'Category',
                    sortValue: (o) => o.category,
                    render: (o) => (
                      <Badge dot={false} tone={o.category === 'vital-signs' ? 'green' : o.category === 'laboratory' ? 'blue' : 'slate'}>
                        {OBSERVATION_CATEGORY_LABELS[o.category] || o.category}
                      </Badge>
                    ),
                  },
                  {
                    key: 'description',
                    label: 'Observation',
                    sortValue: (o) => o.description,
                    render: (o) => (
                      <>
                        <span className="medium">{o.description}</span>
                        <span className="cell-secondary mono">LOINC {o.code || '—'}</span>
                      </>
                    ),
                  },
                  {
                    key: 'value',
                    label: 'Value / Units',
                    render: (o) => (
                      <span className="mono medium">
                        {o.value !== '' ? `${o.value}${o.units ? ` ${o.units}` : ''}` : '—'}
                      </span>
                    ),
                  },
                ]}
                empty={
                  <EmptyState
                    title={obsLoading ? 'Loading observations…' : 'No matching observations'}
                    description="Adjust your search or category filter."
                  />
                }
              />
            </section>
          </div>
        )}

        {activeTab === 'encounters' && (
          <div className="stack">
            <div className="table-toolbar">
              <SearchInput value={encSearch} onChange={setEncSearch} placeholder="Search encounters, reasons, providers, or hospitals…" />
              <select
                className="filter-select"
                aria-label="Filter encounter class"
                value={encClassFilter}
                onChange={(e) => setEncClassFilter(e.target.value)}
              >
                <option value="all">All encounter classes ({encounters.length})</option>
                {Object.entries(ENCOUNTER_CLASS_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <DataTable
              rows={filteredEncounters}
              pageSize={10}
              footerLabel="encounters"
              columns={[
                {
                  key: 'start',
                  label: 'Encounter date',
                  sortValue: (e) => e.start,
                  render: (e) => (
                    <>
                      <span className="medium">{formatDate(e.start, true)}</span>
                      <span className="cell-secondary">{e.stop ? `Ended ${formatDate(e.stop, true)}` : '—'}</span>
                    </>
                  ),
                },
                {
                  key: 'class',
                  label: 'Class',
                  sortValue: (e) => e.encounterClass,
                  render: (e) => (
                    <Badge
                      tone={ENCOUNTER_CLASS_TONES[e.encounterClass] || 'slate'}
                      status={ENCOUNTER_CLASS_LABELS[e.encounterClass] || e.encounterClass}
                    />
                  ),
                },
                {
                  key: 'description',
                  label: 'Encounter / Reason',
                  sortValue: (e) => e.description,
                  render: (e) => (
                    <>
                      <span className="medium">{e.description}</span>
                      <span className="cell-secondary">
                        {e.reasonDescription ? `Reason: ${e.reasonDescription}` : `SNOMED ${e.code}`}
                      </span>
                    </>
                  ),
                },
                {
                  key: 'provider',
                  label: 'Provider & hospital',
                  render: (e) => {
                    const prov = indices?.providerById.get(e.providerId);
                    const org = indices?.organizationById.get(e.organizationId);
                    return (
                      <>
                        <span className="medium">{prov?.name || '—'}</span>
                        <span className="cell-secondary">
                          {prov?.speciality ? `${prov.speciality} · ` : ''}
                          {org?.name || '—'}
                        </span>
                      </>
                    );
                  },
                },
                {
                  key: 'cost',
                  label: 'Claim / Coverage',
                  sortValue: (e) => e.totalClaimCost,
                  render: (e) => {
                    const payer = indices?.payerById.get(e.payerId);
                    return (
                      <>
                        <span className="medium mono">{formatCurrency(e.totalClaimCost)}</span>
                        <span className="cell-secondary">
                          Cov: {formatCurrency(e.payerCoverage)} ({payer?.name || '—'})
                        </span>
                      </>
                    );
                  },
                },
              ]}
            />
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="stack">
            <section className="record-section">
              <h3>Scheduled appointments ({localAppointments.length})</h3>
              {localAppointments.length ? (
                <div className="stack-sm">
                  {localAppointments.map((a) => (
                    <div key={a.id} className="record-appointment">
                      <div className="record-appointment-heading">
                        <span>
                          {formatDate(a.date)} · {formatTime12(a.time)}
                        </span>
                        <Badge status={a.status} />
                      </div>
                      <strong>{db.doctors.find((d) => d.id === a.doctorId)?.name || 'Doctor'}</strong>
                      <p>{a.reason}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No scheduled appointments in this session.</p>
              )}
            </section>

            <section className="record-section">
              <h3>Workspace consultations ({localConsultations.length})</h3>
              {localConsultations.length ? (
                localConsultations.map((c) => (
                  <article key={c.id} className="encounter">
                    <div className="encounter-heading">
                      <span>{db.doctors.find((d) => d.id === c.doctorId)?.name}</span>
                      <time>{formatDate(c.createdAt, true)}</time>
                    </div>
                    <h3>{c.diagnosis}</h3>
                    <dl className="detail-grid">
                      <div>
                        <dt>Symptoms</dt>
                        <dd>{c.symptoms}</dd>
                      </div>
                      <div>
                        <dt>Observations</dt>
                        <dd>{c.observations}</dd>
                      </div>
                      <div className="field-full">
                        <dt>Prescription</dt>
                        <dd className="prescription-text">{c.medicines || 'None recorded'}</dd>
                      </div>
                    </dl>
                  </article>
                ))
              ) : (
                <p className="muted">No consultation notes recorded in this workspace session yet.</p>
              )}
            </section>

            <section className="record-section">
              <h3>Diagnostic lab orders &amp; activity ({localLabOrders.length} orders · {localActivities.length} events)</h3>
              {localLabOrders.map((l) => (
                <div key={l.id} className="diagnostic-result">
                  <span className="result-icon">
                    <FlaskConical size={20} />
                  </span>
                  <div>
                    <strong>{db.tests.find((t) => t.id === l.testId)?.name}</strong>
                    <p className="mono">
                      {l.id} · {formatDate(l.requestedAt)}
                    </p>
                    {l.result && <p className="result-copy">{l.result}</p>}
                  </div>
                  <Badge status={l.status} />
                </div>
              ))}
              {localActivities.length > 0 && (
                <div className="care-timeline">
                  {localActivities.map((act) => (
                    <div key={act.id} className="care-event">
                      <span className="care-event-icon">
                        <ClipboardList size={17} />
                      </span>
                      <div>
                        <div className="care-event-title">
                          <strong>{act.action}</strong>
                          <span className="role-label">{act.role}</span>
                        </div>
                        <p>
                          {act.actor} <span className="dot-separator" /> {formatDate(act.at, true)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </section>

      <PatientFormModal open={editOpen} onClose={() => setEditOpen(false)} patient={rawPatient} />
      <AppointmentModal open={bookOpen} onClose={() => setBookOpen(false)} patientId={pCode} />
    </>
  );
}
