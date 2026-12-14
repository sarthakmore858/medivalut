import { ArrowLeft, ArrowRight, FileText, Home, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Brand } from '../components/Brand.jsx';
import { Button, PageHeading } from '../components/UI.jsx';
import { useHospital } from '../data/hospitalStore.jsx';
import { navigate } from '../utils/router.js';

const PRIVACY_SECTIONS = [
  {
    title: '1. Scope and purpose',
    body: 'MEDIVAULT is a frontend hospital operations and healthcare records workspace powered by synthetic CSV datasets. It is not a production EHR service and must not be used to store identifiable patient information or deliver live clinical care.',
  },
  {
    title: '2. Sensitive identifier exclusion',
    body: 'Fields such as SSN, passport numbers, and driver license numbers are explicitly stripped from dataset ingestion and are never stored in browser state, rendered in the DOM, or included in CSV exports.',
  },
  {
    title: '3. Local storage and sharded dataset reading',
    body: 'Operational demo edits (appointments, lab orders, admissions, consultations, staff configuration) are stored in localStorage. Clinical datasets load in a client-side Web Worker, and observations.csv is partitioned into 32 patient-keyed CSV shards fetched on demand.',
  },
  {
    title: '4. Role-based access control',
    body: 'Staff sign in with individual User IDs and department permissions across Admin, Reception, Laboratory, Doctor, OPD, and IPD workspaces. Five unsuccessful sign-in attempts lock an account until unlocked by an administrator.',
  },
];

const TERMS_SECTIONS = [
  {
    title: '1. Informational and demonstration use',
    body: 'All datasets loaded by MEDIVAULT are synthetic health records. Recorded conditions, allergies, medications, and observations represent historical dataset entries only and never constitute medical diagnoses or treatment recommendations.',
  },
  {
    title: '2. Account accountability',
    body: 'Staff actions recorded in the workspace (patient check-ins, lab reports, consultations, admissions, account modifications) are logged locally with timestamps and actor attribution.',
  },
  {
    title: '3. Data integrity & missing values',
    body: 'Statistics, timelines, and charts are computed strictly from actual CSV rows. Missing values in source files render explicitly as "—" rather than fabricated estimates.',
  },
];

export function LegalPage({ type }) {
  const { user } = useHospital();
  const isPrivacy = type === 'privacy';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  const content = (
    <>
      <div className="back-link">
        <button onClick={() => navigate(user ? '/overview' : '/login')}>
          <ArrowLeft size={14} />
          {user ? 'Back to overview' : 'Back to sign in'}
        </button>
      </div>
      <PageHeading
        eyebrow="MEDIVAULT / GOVERNANCE"
        title={isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
        description="Applies to the client-side MEDIVAULT workspace and linked synthetic healthcare datasets."
      />
      <article className="legal-content">
        <div className="legal-intro">
          {isPrivacy ? <ShieldCheck size={23} /> : <FileText size={23} />}
          <p>
            {isPrivacy
              ? 'Patient confidentiality, exclusion of sensitive identifiers, and role-based record access are central to MEDIVAULT.'
              : 'Transparent data handling ensures every figure matches the source CSV datasets without fabricated medical claims.'}
          </p>
        </div>
        {sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </section>
        ))}
        <div className="legal-switch">
          <Button onClick={() => navigate(isPrivacy ? '/terms' : '/privacy')}>
            {isPrivacy ? 'Read Terms and Conditions' : 'Read Privacy Policy'}
            <ArrowRight size={14} />
          </Button>
        </div>
      </article>
    </>
  );

  if (user) return content;

  return (
    <div className="standalone-legal">
      <header className="auth-topbar">
        <Brand />
        <Button onClick={() => navigate('/login')}>
          Staff sign in
          <ArrowRight size={14} />
        </Button>
      </header>
      <main>{content}</main>
    </div>
  );
}

export function NotFoundPage({ forbidden = false }) {
  const { user } = useHospital();
  return (
    <div className="not-found">
      <span className="not-found-icon">{forbidden ? <LockKeyhole size={34} /> : <FileText size={34} />}</span>
      <span className="eyebrow">{forbidden ? 'PERMISSION REQUIRED / 403' : 'PAGE NOT FOUND / 404'}</span>
      <h1>{forbidden ? 'This area is restricted' : 'This page is not in the records'}</h1>
      <p>
        {forbidden
          ? `Your ${user?.role || 'current'} account does not have permission to access this module.`
          : 'The page may have moved, or the address may be incorrect. Return to your workspace to continue.'}
      </p>
      <div className="table-actions">
        <Button variant="primary" onClick={() => navigate('/overview')}>
          <Home size={16} />
          Back to overview
        </Button>
        <Button onClick={() => navigate('/login')}>
          Use another account
          <ArrowRight size={14} />
        </Button>
      </div>
      <div className="not-found-note">
        <ShieldCheck size={14} />
        Role-based access keeps patient information protected.
      </div>
    </div>
  );
}
