import { useMemo, useState } from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import { Badge, DataTable, EmptyState, PageHeading, SearchInput } from '../components/UI.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { formatCurrency, formatInt } from '../utils/format.js';

export function OrganizationsPage() {
  const { data: dataset, indices } = useDataset();
  const [tab, setTab] = useState('organizations');
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');

  const enrichedOrgs = useMemo(() => {
    return (dataset?.organizations || []).map((org) => {
      const providerCount = indices?.providersByOrg.get(org.id)?.length || 0;
      const encounterCount = indices?.encounterCountByOrg.get(org.id) || 0;
      const patientCount = indices?.patientCountByOrg.get(org.id)?.size || 0;
      return {
        ...org,
        providerCount,
        encounterCount,
        patientCount,
      };
    });
  }, [dataset, indices]);

  const topCities = useMemo(() => {
    const counts = new Map();
    for (const o of enrichedOrgs) {
      if (o.city) counts.set(o.city, (counts.get(o.city) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([c]) => c)
      .sort();
  }, [enrichedOrgs]);

  const filteredOrgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedOrgs.filter((o) => {
      if (cityFilter !== 'all' && o.city !== cityFilter) return false;
      if (!q) return true;
      return `${o.name} ${o.city} ${o.address} ${o.phone}`.toLowerCase().includes(q);
    });
  }, [enrichedOrgs, cityFilter, query]);

  const filteredPayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (dataset?.payers || []).filter((p) =>
      !q ? true : `${p.name} ${p.city} ${p.state}`.toLowerCase().includes(q)
    );
  }, [dataset, query]);

  return (
    <>
      <PageHeading
        title="Hospitals, clinics & payers"
        description={`Explore all ${formatInt(enrichedOrgs.length)} healthcare organizations (organizations.csv) and ${formatInt(dataset?.payers?.length || 0)} payers (payers.csv) connected to patient encounters.`}
      />

      <section className="panel">
        <div className="tabs-toolbar">
          <div className="tabs" role="tablist" aria-label="Facilities and payers">
            <button
              role="tab"
              aria-selected={tab === 'organizations'}
              className={tab === 'organizations' ? 'tab-active' : ''}
              onClick={() => setTab('organizations')}
            >
              Healthcare organizations
              <span className="tab-count">{formatInt(enrichedOrgs.length)}</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'payers'}
              className={tab === 'payers' ? 'tab-active' : ''}
              onClick={() => setTab('payers')}
            >
              Insurance payers
              <span className="tab-count">{formatInt(dataset?.payers?.length || 0)}</span>
            </button>
          </div>
        </div>

        <div className="table-toolbar">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={tab === 'organizations' ? 'Search hospital name, city, or phone…' : 'Search payer name or headquarters…'}
          />
          {tab === 'organizations' && (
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
          )}
        </div>

        {tab === 'organizations' ? (
          <DataTable
            rows={filteredOrgs}
            pageSize={12}
            footerLabel="organizations"
            columns={[
              {
                key: 'name',
                label: 'Facility / Organization',
                sortValue: (o) => o.name,
                render: (o) => (
                  <div className="person-cell">
                    <span className="hospital-icon">
                      <Building2 size={17} />
                    </span>
                    <div>
                      <span className="medium">{o.name}</span>
                      <span className="cell-secondary">{o.address || '—'}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'location',
                label: 'City / State',
                sortValue: (o) => o.city,
                render: (o) => (
                  <>
                    <span className="medium">{o.city || '—'}</span>
                    <span className="cell-secondary">
                      {o.state} {o.zip}
                    </span>
                  </>
                ),
              },
              { key: 'phone', label: 'Phone', render: (o) => <span className="mono">{o.phone || '—'}</span> },
              {
                key: 'providers',
                label: 'Providers',
                sortValue: (o) => o.providerCount,
                defaultSortDir: 'desc',
                render: (o) => <span className="mono">{formatInt(o.providerCount)}</span>,
              },
              {
                key: 'encounters',
                label: 'Cohort encounters',
                sortValue: (o) => o.encounterCount,
                defaultSortDir: 'desc',
                render: (o) => (
                  <>
                    <span className="medium mono">{formatInt(o.encounterCount)}</span>
                    <span className="cell-secondary">{formatInt(o.patientCount)} patients</span>
                  </>
                ),
              },
              {
                key: 'utilization',
                label: 'Utilization / Revenue',
                sortValue: (o) => o.utilization,
                defaultSortDir: 'desc',
                render: (o) => (
                  <>
                    <span className="mono">{formatInt(o.utilization)} visits</span>
                    <span className="cell-secondary mono">{formatCurrency(o.revenue, 0)}</span>
                  </>
                ),
              },
            ]}
            empty={
              <EmptyState
                title="No matching organizations"
                description="Adjust your city filter or search terms."
                action={() => {
                  setQuery('');
                  setCityFilter('all');
                }}
              />
            }
          />
        ) : (
          <DataTable
            rows={filteredPayers}
            pageSize={10}
            footerLabel="payers"
            columns={[
              {
                key: 'name',
                label: 'Payer',
                sortValue: (p) => p.name,
                render: (p) => (
                  <>
                    <span className="medium">{p.name}</span>
                    <span className="cell-secondary">
                      {p.city ? `${p.city}, ${p.state}` : 'Uninsured / Self-pay'}
                    </span>
                  </>
                ),
              },
              {
                key: 'customers',
                label: 'Unique customers',
                sortValue: (p) => p.uniqueCustomers,
                defaultSortDir: 'desc',
                render: (p) => <span className="mono">{formatInt(p.uniqueCustomers)}</span>,
              },
              {
                key: 'encounters',
                label: 'Encounters (Cov / Uncov)',
                sortValue: (p) => p.coveredEncounters,
                render: (p) => (
                  <span className="mono">
                    {formatInt(p.coveredEncounters)} / {formatInt(p.uncoveredEncounters)}
                  </span>
                ),
              },
              {
                key: 'meds',
                label: 'Medications (Cov / Uncov)',
                sortValue: (p) => p.coveredMedications,
                render: (p) => (
                  <span className="mono">
                    {formatInt(p.coveredMedications)} / {formatInt(p.uncoveredMedications)}
                  </span>
                ),
              },
              {
                key: 'covered',
                label: 'Amount covered',
                sortValue: (p) => p.amountCovered,
                defaultSortDir: 'desc',
                render: (p) => <Badge status={p.amountCovered > 0 ? 'Active' : 'Inactive'} dot={false}>{formatCurrency(p.amountCovered, 0)}</Badge>,
              },
              {
                key: 'uncovered',
                label: 'Uncovered amount',
                sortValue: (p) => p.amountUncovered,
                render: (p) => <span className="mono">{formatCurrency(p.amountUncovered, 0)}</span>,
              },
            ]}
          />
        )}
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Facility utilization, encounter volumes, and payer coverage metrics are computed directly from the uploaded CSV
        tables.
      </div>
    </>
  );
}
