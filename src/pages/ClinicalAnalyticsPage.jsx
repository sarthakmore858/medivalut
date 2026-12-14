import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Building2, FlaskConical, Pill, ShieldCheck, Stethoscope, UsersRound } from 'lucide-react';
import { HorizontalBarList, TrendLineChart } from '../components/Charts.jsx';
import { Badge, PageHeading, SectionHeading } from '../components/UI.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { ENCOUNTER_CLASS_LABELS, OBSERVATION_CATEGORY_LABELS } from '../utils/clinicalRefs.js';
import { formatCurrency, formatInt } from '../utils/format.js';

export function ClinicalAnalyticsPage() {
  const { data: dataset, status } = useDataset();
  const [timelineScope, setTimelineScope] = useState('recent15');

  const analytics = dataset?.analytics;

  const timelineRows = useMemo(() => {
    const all = analytics?.encountersTimeline || [];
    if (timelineScope === 'recent5') return all.slice(-5);
    if (timelineScope === 'recent10') return all.slice(-10);
    return all.slice(-15);
  }, [analytics, timelineScope]);

  if (status !== 'ready' || !analytics) {
    return (
      <>
        <PageHeading
          title="Cohort clinical analytics"
          description="Aggregating statistics across all 8 healthcare datasets…"
        />
        <section className="panel">
          <p className="muted">Dataset indexing in progress. Statistics will render once all CSV tables finish loading.</p>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title="Cohort clinical analytics"
        description={`Real-time statistical breakdown calculated across ${formatInt(analytics.patientsTotal)} patients, ${formatInt(analytics.encountersTotal)} encounters, and ${formatInt(analytics.observationsTotal)} observations.`}
      />

      <div className="metric-grid">
        <div className="metric-card metric-accent">
          <div className="metric-top">
            <span className="metric-label">Patients indexed</span>
            <span className="metric-icon">
              <UsersRound size={18} />
            </span>
          </div>
          <div className="metric-value">{formatInt(analytics.patientsTotal)}</div>
          <div className="metric-note">
            <span className="mini-dot" />
            {formatInt(analytics.femaleCount)} Female · {formatInt(analytics.maleCount)} Male
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Conditions recorded</span>
            <span className="metric-icon">
              <Stethoscope size={18} />
            </span>
          </div>
          <div className="metric-value">{formatInt(analytics.conditionsTotal)}</div>
          <div className="metric-note">
            {formatInt(analytics.activeConditionsCount)} active · {formatInt(analytics.resolvedConditionsCount)} resolved
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Medication orders</span>
            <span className="metric-icon">
              <Pill size={18} />
            </span>
          </div>
          <div className="metric-value">{formatInt(analytics.medicationsTotal)}</div>
          <div className="metric-note">
            {formatInt(analytics.activeMedicationsCount)} active · {formatCurrency(analytics.totalMedicationCost, 0)} total
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Observations indexed</span>
            <span className="metric-icon">
              <FlaskConical size={18} />
            </span>
          </div>
          <div className="metric-value">{formatInt(analytics.observationsTotal)}</div>
          <div className="metric-note">
            {analytics.observationDateRange?.[0]} to {analytics.observationDateRange?.[1]}
          </div>
        </div>
      </div>

      <section className="panel mb-24">
        <SectionHeading
          title="Encounters & inpatient/emergency demand over time"
          description={`Claim total ${formatCurrency(analytics.totalClaimCost, 0)} · Payer coverage ${formatCurrency(analytics.totalPayerCoverage, 0)}`}
          action={
            <select
              className="compact-select"
              aria-label="Encounter trend range"
              value={timelineScope}
              onChange={(e) => setTimelineScope(e.target.value)}
            >
              <option value="recent5">Last 5 dataset years</option>
              <option value="recent10">Last 10 dataset years</option>
              <option value="recent15">Last 15 dataset years</option>
            </select>
          }
        />
        <div className="chart-legend">
          <span>
            <i className="legend-mark green" />
            All encounters
          </span>
          <span>
            <i className="legend-mark neutral" />
            Ambulatory visits
          </span>
        </div>
        <TrendLineChart
          data={timelineRows}
          xKey="year"
          series={[
            { key: 'total', label: 'Total encounters' },
            { key: 'ambulatory', label: 'Ambulatory' },
          ]}
          ariaLabel="Annual clinical encounter volume"
        />
      </section>

      <div className="analytics-two-col">
        <section className="panel">
          <SectionHeading
            title="Encounters by class"
            description="Distribution across all 61,459 rows in encounters.csv"
          />
          <HorizontalBarList
            items={analytics.encounterClasses}
            labelTransform={(k) => ENCOUNTER_CLASS_LABELS[k] || k}
          />
        </section>

        <section className="panel">
          <SectionHeading
            title="Observation categories"
            description="531,144 measurements indexed from observations.csv"
          />
          <HorizontalBarList
            items={analytics.observationCategories}
            labelTransform={(k) => OBSERVATION_CATEGORY_LABELS[k] || k}
          />
        </section>

        <section className="panel">
          <SectionHeading
            title="Top recorded conditions & findings"
            description="Most frequent SNOMED entries in conditions.csv"
          />
          <HorizontalBarList items={analytics.topConditions.slice(0, 10)} />
        </section>

        <section className="panel">
          <SectionHeading
            title="Top prescribed medications"
            description="Most frequent prescriptions in medications.csv"
          />
          <HorizontalBarList items={analytics.topMedications.slice(0, 10)} />
        </section>

        <section className="panel">
          <SectionHeading
            title="Allergy categories & severity"
            description={`${formatInt(analytics.allergiesTotal)} rows recorded in allergies.csv`}
            action={
              <div className="badge-row">
                <Badge status="SEVERE">{analytics.allergySeverityCounts.SEVERE} severe</Badge>
                <Badge status="MODERATE">{analytics.allergySeverityCounts.MODERATE} moderate</Badge>
                <Badge status="MILD">{analytics.allergySeverityCounts.MILD} mild</Badge>
              </div>
            }
          />
          <HorizontalBarList items={analytics.allergyCategoryCounts} />
        </section>

        <section className="panel">
          <SectionHeading
            title="Provider specialties"
            description={`${formatInt(analytics.providersTotal)} providers across ${formatInt(analytics.organizationsTotal)} facilities`}
            action={<Building2 size={17} className="muted" />}
          />
          <HorizontalBarList items={analytics.topSpecialties.slice(0, 10)} />
        </section>
      </div>

      <div className="page-note">
        <AlertTriangle size={14} />
        All analytics strictly reflect historical CSV datasets and are displayed for operational review only, never as
        medical recommendations.
      </div>
    </>
  );
}
