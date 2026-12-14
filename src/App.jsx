import { Component, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell.jsx';
import { Brand } from './components/Brand.jsx';
import { Button, ToastProvider, ViewSkeleton } from './components/UI.jsx';
import { DatasetProvider } from './data/datasetStore.jsx';
import { canAccessRoute, HospitalProvider, ROUTE_TITLES, useHospital } from './data/hospitalStore.jsx';
import { ActivityLogPage, DepartmentsPage, StaffManagementPage, TestsCatalogPage } from './pages/AdminPages.jsx';
import { AdmissionsPage, BedsPage } from './pages/AdmissionsPage.jsx';
import { AppointmentsPage } from './pages/AppointmentsPage.jsx';
import { ClinicalAnalyticsPage } from './pages/ClinicalAnalyticsPage.jsx';
import { AdmissionAuthorizationsPage, ConsultationsSchedulePage, NewConsultationPage } from './pages/ConsultationsPage.jsx';
import { LaboratoryPage } from './pages/LaboratoryPage.jsx';
import { LegalPage, NotFoundPage } from './pages/LegalPages.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { OrganizationsPage } from './pages/OrganizationsPage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { PatientDetailPage } from './pages/PatientDetailPage.jsx';
import { PatientsPage } from './pages/PatientsPage.jsx';
import { ProvidersPage } from './pages/ProvidersPage.jsx';
import { useHashRoute } from './utils/router.js';

function RouteView({ path }) {
  const { user } = useHospital();
  const [section, param, extra] = path.split('/').filter(Boolean);

  if (!user) return null;
  if (section === 'privacy' && !param) return <LegalPage type="privacy" />;
  if (section === 'terms' && !param) return <LegalPage type="terms" />;
  if (!ROUTE_TITLES[section] || extra) return <NotFoundPage />;
  if (!canAccessRoute(user, section)) return <NotFoundPage forbidden />;

  if (section === 'patients') return param ? <PatientDetailPage key={param} id={param} /> : <PatientsPage />;
  if (section === 'consultations') {
    return param ? <NewConsultationPage key={param} patientId={param} /> : <ConsultationsSchedulePage />;
  }
  if (section === 'staff' && (!param || param === 'new')) return <StaffManagementPage create={param === 'new'} />;
  if (section === 'appointments') return <AppointmentsPage patientId={param} />;
  if (section === 'queue') return <AppointmentsPage opd patientId={param} />;
  if (section === 'laboratory' || section === 'reports') {
    return <LaboratoryPage reports={section === 'reports'} patientId={param} />;
  }
  if (section === 'admissions') return <AdmissionsPage patientId={param} />;
  if (param) return <NotFoundPage />;

  switch (section) {
    case 'overview':
      return <OverviewPage />;
    case 'doctors':
      return <ProvidersPage />;
    case 'organizations':
      return <OrganizationsPage />;
    case 'analytics':
      return <ClinicalAnalyticsPage />;
    case 'departments':
      return <DepartmentsPage />;
    case 'tests':
      return <TestsCatalogPage />;
    case 'activity':
      return <ActivityLogPage />;
    case 'authorizations':
      return <AdmissionAuthorizationsPage />;
    case 'beds':
      return <BedsPage />;
    default:
      return <NotFoundPage />;
  }
}

function RouterShell() {
  const path = useHashRoute();
  const { user } = useHospital();
  const [settledKey, setSettledKey] = useState('');
  const currentKey = `${user?.id || 'anon'}:${path}`;
  const isTransitioning = settledKey !== currentKey;

  useEffect(() => {
    const timer = setTimeout(() => setSettledKey(currentKey), 110);
    return () => clearTimeout(timer);
  }, [currentKey]);

  useEffect(() => {
    const seg = path.split('/')[1];
    const isLegal = ['privacy', 'terms'].includes(seg);
    document.title = `${!user && !isLegal ? 'Staff sign in' : ROUTE_TITLES[seg] || 'Page not found'} | MEDIVAULT`;
  }, [path, user]);

  if (path === '/privacy' && !user) return <LegalPage type="privacy" />;
  if (path === '/terms' && !user) return <LegalPage type="terms" />;
  if (!user || path === '/login') return <LoginPage />;

  return (
    <AppShell path={path}>
      {isTransitioning ? (
        <ViewSkeleton />
      ) : (
        <div key={path} data-route={path} className="route-content">
          <RouteView path={path} />
        </div>
      )}
    </AppShell>
  );
}

class AppErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="app-error">
          <Brand />
          <h1>The workspace needs to reload</h1>
          <p>Your saved records remain in this browser. Reload to safely reopen the application.</p>
          <Button variant="primary" onClick={() => window.location.reload()}>
            Reload workspace
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ToastProvider>
        <DatasetProvider>
          <HospitalProvider>
            <RouterShell />
          </HospitalProvider>
        </DatasetProvider>
      </ToastProvider>
    </AppErrorBoundary>
  );
}
