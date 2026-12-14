import { useState } from 'react';
import { ArrowRight, Check, FlaskConical, Printer, ShieldCheck, Upload } from 'lucide-react';
import { PrintLabReportModal, UploadLabReportModal } from '../components/Modals.jsx';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  PageHeading,
  PatientBanner,
  PatientCell,
  SearchInput,
  useCommitWithToast,
} from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { formatDate } from '../utils/format.js';
import { navigate } from '../utils/router.js';

const LAB_STAGES = ['Pending', 'Sample Collected', 'Completed', 'Printed', 'Collected'];

export function LaboratoryPage({ reports = false, patientId }) {
  const { db, user } = useHospital();
  const { resolvePatient } = useDataset();
  const commitToast = useCommitWithToast();

  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [uploadOrder, setUploadOrder] = useState(null);
  const [printOrder, setPrintOrder] = useState(null);

  const findPatient = (pid) => db.localPatients.find((p) => p.id === pid || p.code === pid) || resolvePatient(pid);
  const bannerPatient = patientId ? findPatient(patientId) : null;

  const scopeOrders = db.labOrders.filter(
    (l) =>
      (!patientId || l.patientId === patientId || l.patientId === bannerPatient?.code) &&
      (!reports || ['Completed', 'Printed', 'Collected'].includes(l.status))
  );

  const filtered = scopeOrders.filter((l) => {
    const p = findPatient(l.patientId);
    const t = db.tests.find((x) => x.id === l.testId);
    return (
      (stageFilter === 'all' || l.status === stageFilter) &&
      `${l.patientId} ${l.id} ${p?.name || ''} ${t?.name || ''}`.toLowerCase().includes(query.toLowerCase())
    );
  });

  const advanceOrder = (order, nextStatus) => {
    commitToast(
      nextStatus === 'Sample Collected' ? 'Collected a laboratory sample' : 'Handed over a completed laboratory report',
      order.patientId,
      (draft) => {
        const target = draft.labOrders.find((l) => l.id === order.id);
        target.status = nextStatus;
        if (nextStatus === 'Sample Collected') target.collectedAt = new Date().toISOString();
      },
      nextStatus === 'Sample Collected'
        ? 'Sample collection recorded. The report can now be processed and uploaded.'
        : 'Report collection recorded.'
    );
  };

  return (
    <>
      <PageHeading
        title={reports ? 'Laboratory report storage' : 'Laboratory test requests'}
        description={
          reports
            ? 'Securely review and print completed reports linked to unique Patient IDs.'
            : 'Doctor-requested investigations, from sample collection to report handover.'
        }
        actions={
          <span className="restricted-label">
            <ShieldCheck size={15} />
            Authorized lab technicians only
          </span>
        }
      />

      {bannerPatient && <PatientBanner patient={bannerPatient} />}

      <div className="lab-pipeline" aria-label="Laboratory workflow">
        {LAB_STAGES.map((stage, idx) => (
          <button
            key={stage}
            onClick={() => setStageFilter(stageFilter === stage ? 'all' : stage)}
            className={stageFilter === stage ? 'pipeline-selected' : ''}
          >
            <span className="pipeline-number">{idx + 1}</span>
            <span>
              {stage}
              <strong>{scopeOrders.filter((o) => o.status === stage).length}</strong>
            </span>
            {idx < LAB_STAGES.length - 1 && <ArrowRight size={15} />}
          </button>
        ))}
      </div>

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search Patient ID, name, test, or request number…" />
          <select
            className="filter-select"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter laboratory status"
          >
            <option value="all">All statuses</option>
            {LAB_STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        <DataTable
          rows={filtered}
          footerLabel="requests"
          columns={[
            {
              key: 'patient',
              label: 'Patient',
              render: (l) => (
                <PatientCell patient={findPatient(l.patientId)} onClick={() => navigate(`/patients/${l.patientId}`)} />
              ),
            },
            {
              key: 'test',
              label: 'Investigation',
              render: (l) => {
                const t = db.tests.find((x) => x.id === l.testId);
                return (
                  <>
                    <span className="medium">{t?.name || '—'}</span>
                    <span className="cell-secondary mono">{l.id}</span>
                  </>
                );
              },
            },
            {
              key: 'doctor',
              label: 'Referring doctor',
              render: (l) => db.doctors.find((d) => d.id === l.doctorId)?.name || '—',
            },
            {
              key: 'requested',
              label: 'Requested',
              render: (l) => formatDate(l.requestedAt, true),
            },
            {
              key: 'status',
              label: 'Status',
              render: (l) => <Badge status={l.status} />,
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (l) => (
                <div className="table-actions">
                  {l.status === 'Pending' && (
                    <Button
                      size="sm"
                      disabled={!user?.permissions.includes('Sample collection')}
                      onClick={() => advanceOrder(l, 'Sample Collected')}
                    >
                      <FlaskConical size={13} />
                      Collect sample
                    </Button>
                  )}
                  {l.status === 'Sample Collected' && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!user?.permissions.includes('Report storage')}
                      onClick={() => setUploadOrder(l)}
                    >
                      <Upload size={13} />
                      Upload report
                    </Button>
                  )}
                  {['Completed', 'Printed', 'Collected'].includes(l.status) && (
                    <>
                      <Button size="sm" onClick={() => setPrintOrder(l)}>
                        <Printer size={13} />
                        View / Print
                      </Button>
                      {l.status !== 'Collected' && (
                        <Button size="sm" variant="ghost" onClick={() => advanceOrder(l, 'Collected')}>
                          <Check size={13} />
                          Collected
                        </Button>
                      )}
                    </>
                  )}
                </div>
              ),
            },
          ]}
          empty={
            <EmptyState
              title="No matching diagnostic requests"
              description="Clear your filters or check back when doctors request new investigations."
              action={() => {
                setQuery('');
                setStageFilter('all');
              }}
            />
          }
        />
      </section>

      <UploadLabReportModal order={uploadOrder} onClose={() => setUploadOrder(null)} />
      <PrintLabReportModal order={printOrder} onClose={() => setPrintOrder(null)} />
    </>
  );
}
