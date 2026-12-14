import { useMemo, useState } from 'react';
import { Download, Plus, ShieldCheck } from 'lucide-react';
import { PatientFormModal } from '../components/Modals.jsx';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  PageHeading,
  PatientCell,
  SearchInput,
  useToast,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { calculateAge, exportCsvFile, formatCurrency, formatDate, formatInt } from '../utils/format.js';
import { navigate } from '../utils/router.js';

export function PatientsPage() {
  const { db, user } = useHospital();
  const { data: dataset, indices, status } = useDataset();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [genderFilter, setGenderFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [regOpen, setRegOpen] = useState(false);

  const enrichedPatients = useMemo(() => {
    const csvPatients = dataset?.patients || [];
    const merged = [...db.localPatients, ...csvPatients];
    return merged.map((p) => {
      const override = db.patientOverrides[p.id];
      const base = override ? { ...p, ...override } : p;
      const encounters = indices?.encountersByPatient.get(p.id) || [];
      const conditions = indices?.conditionsByPatient.get(p.id) || [];
      const allergies = indices?.allergiesByPatient.get(p.id) || [];
      const medications = indices?.medicationsByPatient.get(p.id) || [];
      const activeCondCount = conditions.filter((c) => !c.stop).length;
      const hasSevereAllergy = allergies.some((a) => a.maxSeverity === 'SEVERE');
      const isInpatient = db.admissions.some(
        (adm) => (adm.patientId === p.id || adm.patientId === p.code) && adm.status === 'Admitted'
      );
      return {
        ...base,
        age: calculateAge(base.dob, base.deathdate || undefined),
        encounterCount: encounters.length,
        conditionCount: conditions.length,
        activeCondCount,
        allergyCount: allergies.length,
        medicationCount: medications.length,
        hasSevereAllergy,
        isInpatient,
      };
    });
  }, [dataset, indices, db.localPatients, db.patientOverrides, db.admissions]);

  const topCities = useMemo(() => {
    const counts = new Map();
    for (const p of enrichedPatients) {
      if (p.city) counts.set(p.city, (counts.get(p.city) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([city]) => city)
      .sort();
  }, [enrichedPatients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedPatients.filter((p) => {
      if (tab === 'living' && p.deathdate) return false;
      if (tab === 'deceased' && !p.deathdate) return false;
      if (tab === 'severe_allergy' && !p.hasSevereAllergy) return false;
      if (tab === 'inpatient' && !p.isInpatient) return false;
      if (tab === 'local' && p.source !== 'local') return false;
      if (genderFilter !== 'all' && p.gender !== genderFilter) return false;
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (!q) return true;
      return `${p.code || ''} ${p.id} ${p.name} ${p.city || ''} ${p.county || ''} ${p.phone || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedPatients, query, tab, genderFilter, cityFilter]);

  const handleExport = () => {
    exportCsvFile(
      `medivault-patients-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Patient Code', 'Name', 'DOB', 'Age', 'Gender', 'City', 'State', 'Encounters', 'Conditions', 'Allergies', 'Medications', 'Observations'],
      filtered.map((p) => [
        p.code || p.id,
        p.name,
        p.dob || '',
        p.age ?? '',
        p.gender,
        p.city || '',
        p.state || '',
        p.encounterCount,
        p.conditionCount,
        p.allergyCount,
        p.medicationCount,
        p.observationCount || 0,
      ])
    );
    toast(`${filtered.length.toLocaleString()} patient records exported (sensitive IDs excluded).`);
  };

  return (
    <>
      <PageHeading
        title="Patient directory"
        description={
          status === 'ready'
            ? `Search, filter, and sort across ${enrichedPatients.length.toLocaleString()} linked patient profiles with full encounters, conditions, medications, allergies, and observations.`
            : 'Loading clinical patient directory…'
        }
        actions={
          <>
            <Button onClick={handleExport} disabled={filtered.length === 0}>
              <Download size={15} />
              Export CSV
            </Button>
            {user?.role === 'Reception' && (
              <Button
                variant="primary"
                disabled={!user.permissions.includes('Patient registration')}
                onClick={() => setRegOpen(true)}
              >
                <Plus size={16} />
                Register patient
              </Button>
            )}
          </>
        }
      />

      <section className="panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Patient cohort filter">
            {[
              { id: 'all', label: 'All patients', count: enrichedPatients.length },
              { id: 'living', label: 'Living', count: enrichedPatients.filter((p) => !p.deathdate).length },
              { id: 'deceased', label: 'Deceased', count: enrichedPatients.filter((p) => !!p.deathdate).length },
              { id: 'severe_allergy', label: 'Severe allergies', count: enrichedPatients.filter((p) => p.hasSevereAllergy).length },
              { id: 'inpatient', label: 'Current inpatients', count: enrichedPatients.filter((p) => p.isInpatient).length },
              ...(db.localPatients.length ? [{ id: 'local', label: 'New registrations', count: db.localPatients.length }] : []),
            ].map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'tab-active' : ''}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                <span className="tab-count">{t.count.toLocaleString()}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by Patient ID, MV-code, full name, or city…"
          />
          <div className="filter-group">
            <select
              className="filter-select"
              aria-label="Filter by gender"
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
            >
              <option value="all">All genders</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
            <select
              className="filter-select"
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
            >
              <option value="all">All cities</option>
              {topCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <DataTable
          rows={filtered}
          pageSize={12}
          footerLabel="patients"
          columns={[
            {
              key: 'name',
              label: 'Patient',
              sortValue: (p) => p.name,
              render: (p) => (
                <PatientCell patient={p} onClick={() => navigate(`/patients/${p.code || p.id}`)} />
              ),
            },
            {
              key: 'age',
              label: 'Age / Gender',
              sortValue: (p) => p.age ?? -1,
              render: (p) => (
                <>
                  <span className="medium">{p.age !== null ? `${p.age} yrs` : '—'}</span>
                  <span className="cell-secondary">
                    {p.gender} · DOB {formatDate(p.dob)}
                  </span>
                </>
              ),
            },
            {
              key: 'location',
              label: 'Location',
              sortValue: (p) => p.city || '',
              render: (p) => (
                <>
                  <span className="medium">{p.city || '—'}</span>
                  <span className="cell-secondary">{p.county || p.state || '—'}</span>
                </>
              ),
            },
            {
              key: 'clinical',
              label: 'Clinical records',
              sortValue: (p) => p.encounterCount,
              defaultSortDir: 'desc',
              render: (p) => (
                <div className="clinical-counts-cell">
                  <span className="mono">{formatInt(p.encounterCount)} enc</span>
                  <span className="dot-separator" />
                  <span className="mono">{formatInt(p.conditionCount)} cond</span>
                  <span className="dot-separator" />
                  <span className="mono">{formatInt(p.medicationCount)} rx</span>
                </div>
              ),
            },
            {
              key: 'observations',
              label: 'Obs / Allergies',
              sortValue: (p) => p.observationCount || 0,
              defaultSortDir: 'desc',
              render: (p) => (
                <div className="clinical-counts-cell">
                  <span className="mono">{formatInt(p.observationCount || 0)} obs</span>
                  {p.allergyCount > 0 && (
                    <Badge status={p.hasSevereAllergy ? 'SEVERE' : 'MODERATE'} dot={false}>
                      {p.allergyCount} {p.allergyCount === 1 ? 'allergy' : 'allergies'}
                    </Badge>
                  )}
                </div>
              ),
            },
            {
              key: 'expenses',
              label: 'Healthcare expenses',
              sortValue: (p) => p.expenses || 0,
              defaultSortDir: 'desc',
              render: (p) => (
                <>
                  <span className="medium mono">{p.source === 'local' ? '—' : formatCurrency(p.expenses, 0)}</span>
                  <span className="cell-secondary">
                    {p.deathdate ? <Badge status="Deceased" /> : p.source === 'local' ? 'New session record' : `Cov: ${formatCurrency(p.coverage, 0)}`}
                  </span>
                </>
              ),
            },
            {
              key: 'action',
              label: '',
              render: (p) => (
                <Button size="sm" variant="ghost" onClick={() => navigate(`/patients/${p.code || p.id}`)}>
                  Open record
                </Button>
              ),
            },
          ]}
          empty={
            <EmptyState
              title="No matching patient records"
              description="Try clearing your search or city/gender filters."
              action={() => {
                setQuery('');
                setTab('all');
                setGenderFilter('all');
                setCityFilter('all');
              }}
              actionLabel="Reset filters"
            />
          }
        />
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Sensitive identifiers (SSN, passport numbers, driver&apos;s license details) are omitted from this workspace and
        all CSV exports.
      </div>

      <PatientFormModal open={regOpen} onClose={() => setRegOpen(false)} />
    </>
  );
}
