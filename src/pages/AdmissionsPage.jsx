import { useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  BedDouble,
  Building2,
  LogOut,
  Plus,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { BedAllocationModal } from '../components/Modals.jsx';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormModal,
  InfoNotice,
  Modal,
  PageHeading,
  PatientBanner,
  PatientCell,
  SearchInput,
  useCommitWithToast,
  useToast,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { formatDate, nowLocalDateTime } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function AdmissionsPage({ patientId }) {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [tab, setTab] = useState('active');
  const [query, setQuery] = useState('');
  const [admitTarget, setAdmitTarget] = useState(undefined);
  const [transferTarget, setTransferTarget] = useState(undefined);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState(undefined);

  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);
  const bannerPatient = patientId ? findPatient(patientId) : null;

  const scoped = db.admissions.filter((a) => !patientId || a.patientId === patientId || a.patientId === bannerPatient?.code);
  const filtered = scoped.filter((a) => {
    const matchTab = tab === 'active' ? a.status !== 'Discharged' : a.status === tab;
    const p = findPatient(a.patientId);
    const matchQ = `${a.id} ${a.patientId} ${p?.name || ''} ${a.category}`.toLowerCase().includes(query.toLowerCase());
    return matchTab && matchQ;
  });

  return (
    <>
      <PageHeading
        title="Inpatient admissions"
        description="Process authorized admissions, allocate beds, and coordinate continuing inpatient care."
        actions={
          <>
            <Button onClick={() => navigate('/beds')}>
              <BedDouble size={15} />
              Live bed tracker
            </Button>
            <Button
              variant="primary"
              disabled={!user?.permissions.includes('Bed allocation')}
              onClick={() => setEmergencyOpen(true)}
            >
              <Siren size={15} />
              Emergency admission
            </Button>
          </>
        }
      />

      {bannerPatient && <PatientBanner patient={bannerPatient} />}

      <section className="panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Admission status">
            {[
              { id: 'active', label: 'Active admissions' },
              { id: 'Authorized', label: 'Awaiting admission', count: scoped.filter((a) => a.status === 'Authorized').length },
              { id: 'Admitted', label: 'Inpatients' },
              { id: 'Discharged', label: 'Discharged' },
            ].map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'tab-active' : ''}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {t.count !== undefined && <span className="tab-count">{t.count}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search Patient ID, patient name, or ward…" />
          <span className="table-toolbar-note">
            <ShieldCheck size={14} />
            Doctor-authorized care
          </span>
        </div>

        <DataTable
          rows={filtered}
          footerLabel="admissions"
          columns={[
            {
              key: 'patient',
              label: 'Patient',
              render: (a) => (
                <PatientCell patient={findPatient(a.patientId)} onClick={() => navigate(`/patients/${a.patientId}`)} />
              ),
            },
            {
              key: 'ward',
              label: 'Ward / Bed',
              render: (a) => {
                const bed = db.beds.find((b) => b.id === a.bedId);
                return (
                  <>
                    <span className="medium">
                      {a.category}
                      {bed ? ` / ${bed.number}` : ''}
                    </span>
                    <span className="cell-secondary">{bed ? `Room ${bed.room}` : 'Awaiting allocation'}</span>
                  </>
                );
              },
            },
            {
              key: 'doctor',
              label: 'Supervising doctor',
              render: (a) => (
                <>
                  <span>{db.doctors.find((d) => d.id === a.doctorId)?.name || '—'}</span>
                  <span className="cell-secondary mono">{a.id}</span>
                </>
              ),
            },
            {
              key: 'date',
              label: 'Admission / Discharge',
              render: (a) => (
                <div className="timestamp-cell">
                  <span>{a.admittedAt ? formatDate(a.admittedAt, true) : 'Not admitted yet'}</span>
                  {a.dischargedAt && <span>Out: {formatDate(a.dischargedAt, true)}</span>}
                  {a.transferCategory && <span className="accent-text">Transfer authorized: {a.transferCategory}</span>}
                  {a.dischargeAuthorized && a.status === 'Admitted' && (
                    <span className="accent-text">Discharge authorized</span>
                  )}
                </div>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              render: (a) => (
                <>
                  <Badge status={a.status} />
                  {a.emergency && <span className="cell-secondary danger-text">Emergency</span>}
                </>
              ),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (a) => (
                <div className="table-actions">
                  {a.status === 'Authorized' && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!user?.permissions.includes('Bed allocation')}
                      onClick={() => setAdmitTarget(a)}
                    >
                      <BedDouble size={13} />
                      Allocate bed
                    </Button>
                  )}
                  {a.status === 'Admitted' && a.transferCategory && (
                    <Button
                      size="sm"
                      disabled={!user?.permissions.includes('Ward transfers')}
                      onClick={() => setTransferTarget(a)}
                    >
                      <ArrowRightLeft size={13} />
                      Transfer bed
                    </Button>
                  )}
                  {a.status === 'Admitted' && a.dischargeAuthorized && (
                    <Button
                      size="sm"
                      disabled={!user?.permissions.includes('Discharge processing')}
                      onClick={() => setDischargeTarget(a)}
                    >
                      <LogOut size={13} />
                      Discharge
                    </Button>
                  )}
                  {a.status === 'Admitted' && !a.dischargeAuthorized && !a.transferCategory && (
                    <span className="muted">Under care</span>
                  )}
                  {a.status === 'Discharged' && <span className="muted">Completed</span>}
                </div>
              ),
            },
          ]}
          empty={
            <EmptyState
              title="No matching admissions"
              description="Doctor-authorized admissions appear here automatically."
              action={() => {
                if (query || tab !== 'active') {
                  setQuery('');
                  setTab('active');
                } else {
                  setEmergencyOpen(true);
                }
              }}
              actionLabel={query || tab !== 'active' ? 'Reset filters' : 'Record emergency admission'}
            />
          }
        />
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Only doctors authorize routine admissions, ward transfers, and discharge. IPD staff allocate specific beds.
      </div>

      <BedAllocationModal open={!!admitTarget} onClose={() => setAdmitTarget(undefined)} admission={admitTarget} />
      <BedAllocationModal
        open={!!transferTarget}
        onClose={() => setTransferTarget(undefined)}
        admission={transferTarget}
        transfer
      />
      <BedAllocationModal open={emergencyOpen} onClose={() => setEmergencyOpen(false)} emergency />

      <FormModal
        open={!!dischargeTarget}
        onClose={() => setDischargeTarget(undefined)}
        title="Complete patient discharge"
        description="The doctor has authorized discharge. Recording it releases the occupied bed."
        fields={[{ name: 'date', label: 'Discharge date & time', type: 'datetime-local', max: nowLocalDateTime(), required: true }]}
        initial={{ date: nowLocalDateTime() }}
        submitLabel="Record discharge & release bed"
        onSubmit={(vals) => {
          if (!dischargeTarget) return false;
          const dt = new Date(vals.date);
          if ((dischargeTarget.admittedAt && dt < new Date(dischargeTarget.admittedAt)) || dt.getTime() > Date.now() + 60000) {
            toast('Discharge must be after admission and cannot be in the future.', 'error');
            return false;
          }
          return commitToast(
            'Recorded inpatient discharge and released bed',
            dischargeTarget.patientId,
            (draft) => {
              const target = draft.admissions.find((a) => a.id === dischargeTarget.id);
              target.status = 'Discharged';
              target.dischargedAt = dt.toISOString();
            },
            'Discharge completed. The bed is now available.'
          );
        }}
      />
    </>
  );
}

export function BedsPage() {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedBed, setSelectedBed] = useState(null);

  const isAdmin = user?.role === 'Admin';
  const findOccupancy = (bedId) => db.admissions.find((a) => a.bedId === bedId && a.status === 'Admitted');
  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);

  const visibleBeds = db.beds.filter((b) => {
    const occ = !!findOccupancy(b.id);
    if (catFilter !== 'all' && b.category !== catFilter) return false;
    if (statusFilter === 'Occupied' && !occ) return false;
    if (statusFilter === 'Available' && occ) return false;
    return `${b.number} ${b.room} ${b.ward}`.toLowerCase().includes(query.toLowerCase());
  });

  const groups = Array.from(new Set(visibleBeds.map((b) => `${b.category}|${b.ward}`)));

  const bedFields = [
    { name: 'category', label: 'Ward category', required: true, options: ['General', 'Deluxe', 'ICU'].map((w) => ({ label: w, value: w })) },
    { name: 'ward', label: 'Ward name', required: true, placeholder: 'e.g. Ward C' },
    { name: 'room', label: 'Room number', required: true, placeholder: 'e.g. 301' },
    { name: 'prefix', label: 'Bed number prefix', required: true, placeholder: 'e.g. G, D, ICU' },
    { name: 'start', label: 'Starting bed number', type: 'number', min: 1, max: 999, required: true },
    { name: 'count', label: 'Number of beds to create', type: 'number', min: 1, max: 30, required: true },
  ];

  const handleAddBeds = (vals) => {
    const count = Number(vals.count);
    const start = Number(vals.start);
    if (!Number.isInteger(count) || !Number.isInteger(start) || count < 1 || count > 30) {
      toast('Create between 1 and 30 beds with whole-number bed numbers.', 'error');
      return false;
    }
    const created = Array.from({ length: count }, (_, i) => ({
      id: `BD-${crypto.randomUUID().slice(0, 8)}`,
      category: vals.category,
      ward: vals.ward.trim(),
      room: vals.room.trim(),
      number: `${vals.prefix.trim().toUpperCase()}-${String(start + i).padStart(2, '0')}`,
    }));
    if (created.some((b) => db.beds.some((ex) => ex.number === b.number))) {
      toast('One or more bed numbers already exist. Choose a different prefix or starting number.', 'error');
      return false;
    }
    return commitToast(
      'Created hospital ward and beds',
      `${vals.ward} / Room ${vals.room}`,
      (draft) => {
        draft.beds.push(...created);
      },
      `${count} available beds created in ${vals.category}, ${vals.ward}.`
    );
  };

  const selectedOccupancy = selectedBed ? findOccupancy(selectedBed.id) : undefined;
  const selectedPatient = selectedOccupancy ? findPatient(selectedOccupancy.patientId) : undefined;

  return (
    <>
      <PageHeading
        title={isAdmin ? 'Ward & bed configuration' : 'Live bed availability'}
        description={
          isAdmin
            ? 'Create hospital wards, rooms, and uniquely numbered beds across all care categories.'
            : 'Real-time bed allocation across General, Deluxe, and ICU wards.'
        }
        actions={
          isAdmin ? (
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={15} />
              Add ward / beds
            </Button>
          ) : (
            <Button variant="primary" onClick={() => navigate('/admissions')}>
              <BedDouble size={15} />
              Manage admissions
            </Button>
          )
        }
      />

      <section className="panel bed-tracker">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Ward categories">
            {['all', 'General', 'Deluxe', 'ICU'].map((cat) => (
              <button
                key={cat}
                role="tab"
                aria-selected={catFilter === cat}
                className={catFilter === cat ? 'tab-active' : ''}
                onClick={() => setCatFilter(cat)}
              >
                {cat === 'all' ? 'All wards' : cat}
                <span className="tab-count">{db.beds.filter((b) => cat === 'all' || b.category === cat).length}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search bed number, room, or ward…" />
          <div className="bed-legend">
            <span>
              <i className="bed-key available" />
              {db.beds.filter((b) => !findOccupancy(b.id)).length} Available
            </span>
            <span>
              <i className="bed-key occupied" />
              {db.beds.filter((b) => !!findOccupancy(b.id)).length} Occupied
            </span>
          </div>
          <select
            className="filter-select"
            aria-label="Filter bed status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option>Available</option>
            <option>Occupied</option>
          </select>
        </div>

        <div className="bed-groups">
          {groups.length > 0 ? (
            groups.map((key) => {
              const [cat, ward] = key.split('|');
              const groupBeds = visibleBeds.filter((b) => b.category === cat && b.ward === ward);
              return (
                <section key={key} className="bed-group">
                  <div className="bed-group-heading">
                    <span>
                      <Building2 size={17} />
                      <h2>{ward}</h2>
                      <span className="role-label">{cat}</span>
                    </span>
                    <small>
                      {groupBeds.filter((b) => !findOccupancy(b.id)).length} of {groupBeds.length} available
                    </small>
                  </div>
                  <div className="bed-grid">
                    {groupBeds.map((b) => {
                      const occ = findOccupancy(b.id);
                      return (
                        <button
                          key={b.id}
                          className={`bed-unit ${occ ? 'bed-unit-occupied' : ''}`}
                          onClick={() => setSelectedBed(b)}
                        >
                          <div>
                            <BedDouble size={25} />
                            <span className={`bed-state-dot ${occ ? 'is-occupied' : ''}`} />
                          </div>
                          <strong>{b.number}</strong>
                          <span>Room {b.room}</span>
                          <small>{occ ? 'Occupied' : 'Available'}</small>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          ) : (
            <EmptyState
              title="No beds match these filters"
              description="Try a different ward or availability filter."
              action={() => {
                setQuery('');
                setCatFilter('all');
                setStatusFilter('all');
              }}
            />
          )}
        </div>
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Occupancy is derived from the same admission records used across the hospital.
      </div>

      {isAdmin && (
        <FormModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          title="Create a ward, room & beds"
          description="Use an existing ward name to add beds, or enter a new one."
          fields={bedFields}
          initial={{ category: 'General', prefix: 'G', start: String(db.beds.filter((b) => b.category === 'General').length + 1), count: '2' }}
          onSubmit={handleAddBeds}
          submitLabel="Create available beds"
        />
      )}

      <Modal
        open={!!selectedBed}
        onClose={() => setSelectedBed(null)}
        title={`Bed ${selectedBed?.number || ''}`}
        description="Live occupancy from the shared admission record"
      >
        <div className="modal-body stack">
          <dl className="detail-grid">
            <div>
              <dt>Ward</dt>
              <dd>{selectedBed?.ward}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{selectedBed?.category}</dd>
            </div>
            <div>
              <dt>Room</dt>
              <dd>{selectedBed?.room}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <Badge status={selectedOccupancy ? 'Occupied' : 'Available'} />
              </dd>
            </div>
          </dl>

          {selectedOccupancy && !isAdmin && selectedPatient && (
            <div className="bed-patient-detail">
              <PatientCell
                patient={selectedPatient}
                onClick={() => {
                  setSelectedBed(null);
                  navigate(`/patients/${selectedPatient.code || selectedPatient.id}`);
                }}
              />
              <p>Admitted {selectedOccupancy.admittedAt && formatDate(selectedOccupancy.admittedAt, true)}</p>
              <p>Under {db.doctors.find((d) => d.id === selectedOccupancy.doctorId)?.name}</p>
            </div>
          )}

          {!selectedOccupancy && (
            <InfoNotice>This bed is available for an authorized {selectedBed?.category} admission or ward transfer.</InfoNotice>
          )}

          {isAdmin && selectedOccupancy && (
            <InfoNotice>Clinical and patient details are restricted to authorized care teams.</InfoNotice>
          )}
        </div>
        <div className="modal-footer">
          <Button onClick={() => setSelectedBed(null)}>Close</Button>
          {!isAdmin && (
            <Button
              variant="primary"
              onClick={() => {
                setSelectedBed(null);
                navigate('/admissions');
              }}
            >
              Manage admissions
              <ArrowUpRight size={14} />
            </Button>
          )}
        </div>
      </Modal>
    </>
  );
}
