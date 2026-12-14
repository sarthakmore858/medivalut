import { useMemo, useState } from 'react';
import { CalendarPlus, Pencil, Plus, Stethoscope } from 'lucide-react';
import { AppointmentModal } from '../components/Modals.jsx';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormModal,
  PageHeading,
  SearchInput,
  useCommitWithToast,
  useToast,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { formatCurrency, formatInt, formatTime12 } from '../utils/format.js';

export function ProvidersPage() {
  const { db, user } = useHospital();
  const { data: dataset, indices } = useDataset();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [tab, setTab] = useState('directory'); // directory | schedule
  const [query, setQuery] = useState('');
  const [specFilter, setSpecFilter] = useState('all');

  const [editOpen, setEditOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(undefined);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookingDocId, setBookingDocId] = useState('');

  const isAdmin = user?.role === 'Admin';
  const canBook = user?.role === 'Reception';

  const specialties = useMemo(() => {
    const counts = new Map();
    for (const p of dataset?.providers || []) {
      counts.set(p.speciality, (counts.get(p.speciality) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [dataset]);

  const enrichedProviders = useMemo(() => {
    return (dataset?.providers || []).map((pr) => {
      const org = indices?.organizationById.get(pr.organizationId);
      const encountersCount = indices?.encounterCountByProvider.get(pr.id) || 0;
      return {
        ...pr,
        orgName: org?.name || '—',
        orgCity: org?.city || pr.city || '—',
        encountersCount,
      };
    });
  }, [dataset, indices]);

  const filteredCsvProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedProviders.filter((pr) => {
      if (specFilter !== 'all' && pr.speciality !== specFilter) return false;
      if (!q) return true;
      return `${pr.name} ${pr.speciality} ${pr.orgName} ${pr.orgCity}`.toLowerCase().includes(q);
    });
  }, [enrichedProviders, specFilter, query]);

  const docFields = [
    { name: 'name', label: 'Doctor name', required: true, placeholder: 'Dr. Full Name' },
    { name: 'specialty', label: 'Specialty', required: true },
    {
      name: 'department',
      label: 'Department',
      required: true,
      options: db.departments.map((d) => ({ label: d.name, value: d.name })),
    },
    {
      name: 'staffId',
      label: 'Linked doctor account',
      hint: 'Create a Doctor staff account first for individual login.',
      options: db.staff
        .filter((s) => s.role === 'Doctor' && (!db.doctors.some((d) => d.staffId === s.id) || s.id === editingDoc?.staffId))
        .map((s) => ({ label: `${s.name} (${s.userId})`, value: s.id })),
    },
    { name: 'from', label: 'Consultation starts', type: 'time', required: true },
    { name: 'to', label: 'Consultation ends', type: 'time', required: true },
    { name: 'fee', label: 'Consultation fee (USD)', type: 'number', min: 0, required: true },
    { name: 'days', label: 'Available days', required: true, hint: 'Comma-separated: Mon, Tue, Wed, Thu, Fri, Sat, Sun' },
  ];

  const handleSaveDoctor = (vals) => {
    if (vals.to <= vals.from) {
      toast('Consultation end time must be after the start time.', 'error');
      return false;
    }
    const days = vals.days.split(',').map((d) => d.trim());
    if (days.some((d) => !['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(d))) {
      toast('Use valid three-letter day names, separated by commas.', 'error');
      return false;
    }
    const nextId =
      editingDoc?.id || `DR-${String(Math.max(0, ...db.doctors.map((d) => Number(d.id.split('-')[1]) || 0)) + 1).padStart(3, '0')}`;
    const payload = { ...vals, id: nextId, days, fee: Number(vals.fee) };
    return commitToast(
      editingDoc ? 'Updated doctor timings and fees' : 'Added a doctor profile',
      nextId,
      (draft) => {
        if (editingDoc) draft.doctors = draft.doctors.map((d) => (d.id === nextId ? payload : d));
        else draft.doctors.push(payload);
      },
      'Doctor profile saved.'
    );
  };

  return (
    <>
      <PageHeading
        title="Providers & consulting doctors"
        description={`${formatInt(enrichedProviders.length)} healthcare providers linked from providers.csv alongside active clinic consultation schedules.`}
        actions={
          isAdmin ? (
            <Button
              variant="primary"
              onClick={() => {
                setEditingDoc(undefined);
                setEditOpen(true);
              }}
            >
              <Plus size={16} />
              Add doctor profile
            </Button>
          ) : canBook ? (
            <Button variant="primary" onClick={() => setBookOpen(true)}>
              <CalendarPlus size={15} />
              Book appointment
            </Button>
          ) : null
        }
      />

      <section className="panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Provider views">
            <button
              role="tab"
              aria-selected={tab === 'directory'}
              className={tab === 'directory' ? 'tab-active' : ''}
              onClick={() => setTab('directory')}
            >
              Dataset providers
              <span className="tab-count">{formatInt(enrichedProviders.length)}</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'schedule'}
              className={tab === 'schedule' ? 'tab-active' : ''}
              onClick={() => setTab('schedule')}
            >
              Active clinic schedule
              <span className="tab-count">{db.doctors.length}</span>
            </button>
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search provider name, specialty, hospital, or city…"
          />
          {tab === 'directory' && (
            <select
              className="filter-select"
              aria-label="Filter specialty"
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
            >
              <option value="all">All specialties ({specialties.length})</option>
              {specialties.map(([sp, count]) => (
                <option key={sp} value={sp}>
                  {sp} ({count})
                </option>
              ))}
            </select>
          )}
        </div>

        {tab === 'directory' ? (
          <DataTable
            rows={filteredCsvProviders}
            pageSize={12}
            footerLabel="providers"
            columns={[
              {
                key: 'name',
                label: 'Provider',
                sortValue: (pr) => pr.name,
                render: (pr) => (
                  <div className="person-cell">
                    <Avatar name={pr.name} />
                    <div>
                      <span className="medium">{pr.name}</span>
                      <span className="cell-secondary">{pr.gender === 'F' ? 'Female' : pr.gender === 'M' ? 'Male' : pr.gender || '—'}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'speciality',
                label: 'Specialty',
                sortValue: (pr) => pr.speciality,
                render: (pr) => <Badge dot={false}>{pr.speciality}</Badge>,
              },
              {
                key: 'org',
                label: 'Linked organization',
                sortValue: (pr) => pr.orgName,
                render: (pr) => (
                  <>
                    <span className="medium">{pr.orgName}</span>
                    <span className="cell-secondary">
                      {pr.orgCity}, {pr.state} {pr.zip}
                    </span>
                  </>
                ),
              },
              {
                key: 'encounters',
                label: 'Cohort encounters',
                sortValue: (pr) => pr.encountersCount,
                defaultSortDir: 'desc',
                render: (pr) => <span className="mono medium">{formatInt(pr.encountersCount)}</span>,
              },
              {
                key: 'utilization',
                label: 'CSV utilization',
                sortValue: (pr) => pr.utilization,
                defaultSortDir: 'desc',
                render: (pr) => <span className="mono">{formatInt(pr.utilization)}</span>,
              },
            ]}
            empty={
              <EmptyState
                title="No matching providers"
                description="Try another specialty, city, or provider name."
                action={() => {
                  setQuery('');
                  setSpecFilter('all');
                }}
              />
            }
          />
        ) : (
          <DataTable
            rows={db.doctors.filter((d) =>
              `${d.name} ${d.specialty} ${d.department}`.toLowerCase().includes(query.toLowerCase())
            )}
            footerLabel="doctors"
            columns={[
              {
                key: 'name',
                label: 'Doctor',
                render: (d) => (
                  <div className="person-cell">
                    <Avatar name={d.name} />
                    <div>
                      <span className="medium">{d.name}</span>
                      <span className="cell-secondary">{d.specialty}</span>
                    </div>
                  </div>
                ),
              },
              { key: 'department', label: 'Department', render: (d) => d.department },
              {
                key: 'time',
                label: 'Consultation timings',
                render: (d) => (
                  <>
                    <span className="medium">
                      {formatTime12(d.from)} – {formatTime12(d.to)}
                    </span>
                    <span className="cell-secondary">{d.days.join(', ')}</span>
                  </>
                ),
              },
              { key: 'fee', label: 'Fee', render: (d) => <strong className="mono">{formatCurrency(d.fee, 0)}</strong> },
              {
                key: 'actions',
                label: '',
                render: (d) =>
                  isAdmin ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditingDoc(d);
                        setEditOpen(true);
                      }}
                    >
                      <Pencil size={13} />
                      Edit profile
                    </Button>
                  ) : canBook ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        setBookingDocId(d.id);
                        setBookOpen(true);
                      }}
                    >
                      Book
                    </Button>
                  ) : (
                    <span className="muted">
                      <Stethoscope size={14} />
                    </span>
                  ),
              },
            ]}
          />
        )}
      </section>

      {isAdmin && (
        <FormModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          title={editingDoc ? 'Edit doctor profile' : 'Add doctor profile'}
          fields={docFields}
          initial={
            editingDoc
              ? { ...editingDoc, days: editingDoc.days.join(', '), fee: String(editingDoc.fee) }
              : { from: '09:00', to: '17:00', days: 'Mon, Tue, Wed, Thu, Fri', fee: '100' }
          }
          onSubmit={handleSaveDoctor}
          submitLabel="Save doctor profile"
        />
      )}

      <AppointmentModal
        open={bookOpen}
        onClose={() => {
          setBookOpen(false);
          setBookingDocId('');
        }}
        doctorId={bookingDocId}
      />
    </>
  );
}
