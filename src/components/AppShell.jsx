import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BedDouble,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  Command,
  FileText,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  Search,
  ShieldCheck,
  Stethoscope,
  UsersRound,
} from 'lucide-react';
import { Brand } from './Brand.jsx';
import { Avatar, Badge, Button, IconButton, Modal } from './UI.jsx';
import { canAccessRoute, ROUTE_TITLES, useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';
import { navigate } from '../utils/router.js';
import { useToast } from './UI.jsx';

const ROLE_NAV = {
  Admin: [
    { path: 'staff', label: 'Staff management', icon: UsersRound },
    { path: 'doctors', label: 'Providers & doctors', icon: Stethoscope },
    { path: 'organizations', label: 'Hospitals & payers', icon: Building2 },
    { path: 'departments', label: 'Departments', icon: Building2 },
    { path: 'tests', label: 'Diagnostic tests', icon: FlaskConical },
    { path: 'beds', label: 'Ward & bed setup', icon: BedDouble },
    { path: 'analytics', label: 'Cohort analytics', icon: BarChart3 },
    { path: 'activity', label: 'Activity log', icon: Activity },
  ],
  Reception: [
    { path: 'patients', label: 'Patient directory', icon: UsersRound },
    { path: 'appointments', label: 'Appointments', icon: CalendarDays },
    { path: 'doctors', label: 'Providers & doctors', icon: Stethoscope },
    { path: 'organizations', label: 'Hospitals & payers', icon: Building2 },
  ],
  Laboratory: [
    { path: 'laboratory', label: 'Test requests', icon: FlaskConical },
    { path: 'reports', label: 'Report storage', icon: FileText },
    { path: 'patients', label: 'Patient directory', icon: UsersRound },
    { path: 'analytics', label: 'Cohort analytics', icon: BarChart3 },
  ],
  Doctor: [
    { path: 'patients', label: 'Patient directory', icon: UsersRound },
    { path: 'consultations', label: 'Consultations', icon: Stethoscope },
    { path: 'authorizations', label: 'Admission authorizations', icon: ClipboardList },
    { path: 'doctors', label: 'Providers & doctors', icon: Stethoscope },
    { path: 'analytics', label: 'Cohort analytics', icon: BarChart3 },
  ],
  OPD: [
    { path: 'queue', label: 'Outpatient queue', icon: ClipboardList },
    { path: 'patients', label: 'Patient directory', icon: UsersRound },
    { path: 'doctors', label: 'Providers & doctors', icon: Stethoscope },
  ],
  IPD: [
    { path: 'admissions', label: 'Inpatient admissions', icon: ClipboardList },
    { path: 'beds', label: 'Bed availability', icon: BedDouble },
    { path: 'patients', label: 'Patient directory', icon: UsersRound },
  ],
};

export function AppShell({ children, path }) {
  const { db, user, signOut, storageError } = useHospital();
  const { status: datasetStatus, progress, data: dataset, resolvePatient } = useDataset();
  const toast = useToast();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readStamp, setReadStamp] = useState(() => {
    try {
      return localStorage.getItem(`medivault-notifications-${user?.id}`) || '';
    } catch {
      return '';
    }
  });
  const [helpOpen, setHelpOpen] = useState(false);
  const [hospitalOpen, setHospitalOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const searchInputRef = useRef(null);
  const sidebarRef = useRef(null);

  const parts = path.split('/').filter(Boolean);
  const section = parts[0] || 'overview';
  const subId = parts[1] || '';

  useEffect(() => {
    setMobileNavOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
  }, [path]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevFocus = document.activeElement;
    const focusables = sidebarRef.current?.querySelectorAll('button, a');
    focusables?.[0]?.focus();
    const trap = (e) => {
      if (e.key !== 'Tab' || !focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', trap);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', trap);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [mobileNavOpen]);

  const activePatient = useMemo(() => {
    if (!subId) return null;
    return db.localPatients.find((p) => p.id === subId || p.code === subId) || resolvePatient(subId);
  }, [subId, db.localPatients, resolvePatient]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const combined = [...db.localPatients, ...(dataset?.patients || [])];
    const matches = [];
    for (let i = 0; i < combined.length && matches.length < 7; i++) {
      const p = combined[i];
      const hay = `${p.code || ''} ${p.id} ${p.name} ${p.city || ''} ${p.phone || ''}`.toLowerCase();
      if (hay.includes(q)) matches.push(p);
    }
    return matches;
  }, [searchQuery, db.localPatients, dataset]);

  if (!user) return null;

  const canSearchPatients = user.role !== 'Admin';
  const hasUnread = db.activities.some((a) => a.at > readStamp);

  const markAllRead = () => {
    const now = new Date().toISOString();
    try {
      localStorage.setItem(`medivault-notifications-${user.id}`, now);
      setReadStamp(now);
      toast('All notifications have been marked as read.', 'info');
    } catch {
      toast('The notification preference could not be saved.', 'error');
    }
  };

  const go = (target) => {
    setMobileNavOpen(false);
    navigate(target);
  };

  const pendingLabsCount = db.labOrders.filter((l) => l.status === 'Pending').length;

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to main content
      </a>

      {mobileNavOpen && (
        <button className="sidebar-scrim" aria-label="Dismiss navigation" onClick={() => setMobileNavOpen(false)} />
      )}

      <aside
        ref={sidebarRef}
        className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}
        aria-label="Main navigation"
        role={mobileNavOpen ? 'dialog' : undefined}
        aria-modal={mobileNavOpen || undefined}
      >
        <div className="sidebar-brand">
          <button className="brand-button" onClick={() => go('/overview')} aria-label="MEDIVAULT overview">
            <Brand />
          </button>
          <IconButton label="Close navigation" className="mobile-close" onClick={() => setMobileNavOpen(false)}>
            <PanelLeftClose size={20} />
          </IconButton>
        </div>

        <button className="hospital-selector" onClick={() => setHospitalOpen(true)}>
          <span className="hospital-icon">
            <Building2 size={19} />
          </span>
          <span>
            <strong>Riverside General</strong>
            <small>
              {datasetStatus === 'ready'
                ? `${dataset.organizations.length.toLocaleString()} linked facilities`
                : 'Hospital workspace'}
            </small>
          </span>
          <ChevronsUpDown size={14} />
        </button>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav>
          <button
            className={`nav-item ${section === 'overview' ? 'nav-active' : ''}`}
            onClick={() => go('/overview')}
            aria-current={section === 'overview' ? 'page' : undefined}
          >
            <LayoutDashboard size={19} />
            <span>Overview</span>
          </button>

          <div className="sidebar-section-label operations-label">
            {user.role === 'Admin' ? 'ADMINISTRATION' : 'OPERATIONS'}
          </div>

          {ROLE_NAV[user.role]
            .filter((item) => canAccessRoute(user, item.path))
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  className={`nav-item ${section === item.path ? 'nav-active' : ''}`}
                  onClick={() => go(`/${item.path}`)}
                  aria-current={section === item.path ? 'page' : undefined}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                  {item.path === 'laboratory' && pendingLabsCount > 0 && (
                    <span className="nav-count">{pendingLabsCount}</span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-section-label">SUPPORT</div>
          <button className="nav-item" onClick={() => setHelpOpen(true)}>
            <HelpCircle size={19} />
            <span>Help &amp; support</span>
            <ArrowUpRight size={14} className="nav-end" />
          </button>
          <button className={`nav-item ${section === 'privacy' ? 'nav-active' : ''}`} onClick={() => go('/privacy')}>
            <ShieldCheck size={19} />
            <span>Privacy &amp; security</span>
          </button>

          <div className="sidebar-system">
            <span className="system-dot" />
            <span>
              {datasetStatus === 'loading'
                ? `${progress.pct}% Indexing CSVs…`
                : datasetStatus === 'error'
                  ? 'Dataset load warning'
                  : 'All 8 CSV datasets ready'}
            </span>
          </div>

          <div className="sidebar-user">
            <Avatar name={user.name} />
            <button className="sidebar-user-name" onClick={() => setAccountOpen(true)}>
              <strong>{user.name}</strong>
              <span>{user.role} workspace</span>
            </button>
            <IconButton
              label="Sign out"
              onClick={() => {
                signOut();
                toast('You have been securely signed out.', 'info');
              }}
            >
              <LogOut size={17} />
            </IconButton>
          </div>
        </div>
      </aside>

      <div className="app-workspace" inert={mobileNavOpen}>
        <header className="topbar">
          <div className="header-left">
            <IconButton label="Open navigation" className="mobile-menu" onClick={() => setMobileNavOpen(true)}>
              <Menu size={21} />
            </IconButton>
            <span className="mobile-brand">
              <Brand />
            </span>
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <button onClick={() => navigate('/overview')}>Workspace</button>
              <ChevronRight size={14} />
              <button onClick={() => navigate(`/${section}`)} className={activePatient ? '' : 'breadcrumb-current'}>
                {ROUTE_TITLES[section] || 'Not found'}
              </button>
              {activePatient && (
                <>
                  <ChevronRight size={14} />
                  <span className="breadcrumb-current mono">{activePatient.code || activePatient.id}</span>
                </>
              )}
            </nav>
          </div>

          <div className="header-right">
            {canSearchPatients && (
              <div className="global-search">
                <Search size={16} />
                <input
                  ref={searchInputRef}
                  placeholder="Search patients…"
                  aria-label="Search patient records"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                />
                <kbd>
                  <Command size={10} /> K
                </kbd>

                {searchOpen && (
                  <>
                    <button
                      className="popover-dismiss"
                      tabIndex={-1}
                      aria-label="Close search"
                      onClick={() => setSearchOpen(false)}
                    />
                    <div className="search-results popover">
                      <div className="popover-label">PATIENT RECORDS</div>
                      {searchResults.length > 0 ? (
                        searchResults.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              navigate(`/patients/${p.code || p.id}`);
                              setSearchQuery('');
                              setSearchOpen(false);
                            }}
                          >
                            <Avatar name={p.name} size="sm" />
                            <span>
                              <strong>{p.name}</strong>
                              <small className="mono">
                                {p.code || p.id}
                                {p.city ? ` · ${p.city}` : ''}
                              </small>
                            </span>
                            <ArrowUpRight size={15} />
                          </button>
                        ))
                      ) : (
                        <p>
                          {searchQuery
                            ? 'No matching patients. Try a patient name, MV-ID, UUID, or city.'
                            : 'Search across 1,163 dataset patients and local registrations.'}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="notification-wrap">
              <IconButton
                label="View notifications"
                className="notification-button"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen(!notifOpen)}
              >
                <Bell size={19} />
                {hasUnread && <span className="notification-dot" />}
              </IconButton>

              {notifOpen && (
                <>
                  <button
                    className="popover-dismiss"
                    tabIndex={-1}
                    aria-label="Close notifications"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="notification-popover popover">
                    <div className="popover-heading">
                      <strong>Workspace notifications</strong>
                      <span className="subtle-tag">Live</span>
                    </div>
                    {db.activities.slice(0, 4).map((act) => (
                      <div key={act.id} className="notification-item">
                        <span className="activity-dot" />
                        <div>
                          <strong>{act.action}</strong>
                          <p>
                            {act.entity} <span className="dot-separator" /> {act.actor}
                          </p>
                        </div>
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" onClick={markAllRead}>
                      Mark all as read
                      <Check size={14} />
                    </Button>
                  </div>
                </>
              )}
            </div>

            <span className="header-divider" />

            <button className="header-profile" onClick={() => setAccountOpen(true)}>
              <Avatar name={user.name} size="sm" />
              <span>{user.name.split(' ').slice(0, user.name.startsWith('Dr.') ? 2 : 1).join(' ')}</span>
              <span className="role-label">{user.role}</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="main-content" tabIndex={-1}>
          <div className="mobile-breadcrumbs" aria-label="Breadcrumb">
            <button onClick={() => navigate('/overview')}>Workspace</button>
            <ChevronRight size={12} />
            <span>{ROUTE_TITLES[section] || 'Not found'}</span>
            {activePatient && (
              <>
                <ChevronRight size={12} />
                <span className="mono">{activePatient.code || activePatient.id}</span>
              </>
            )}
          </div>

          {datasetStatus === 'loading' && (
            <div className="dataset-loading-banner" role="status">
              <span className="system-dot" />
              <span>
                {progress.stage} ({progress.pct}%)
              </span>
            </div>
          )}

          {storageError && (
            <div className="error-banner" role="alert">
              {storageError}
            </div>
          )}

          {children}

          <footer className="app-footer">
            <span>
              <ShieldCheck size={13} /> Secure access. Connected care.
            </span>
            <span>
              MEDIVAULT <span className="footer-version">v1.1</span>
              <span className="dot-separator" />
              <button onClick={() => navigate('/privacy')}>Privacy</button>
              <span className="dot-separator" />
              <button onClick={() => navigate('/terms')}>Terms</button>
            </span>
          </footer>
        </main>
      </div>

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="How can we help?" description="MEDIVAULT workspace support">
        <div className="modal-body stack">
          <div className="support-row">
            <HelpCircle size={22} />
            <div>
              <h3>Your connected care workspace</h3>
              <p>
                Search any patient by name, code (e.g. MV-1001), or dataset UUID to view their encounters, conditions,
                allergies, medications, and vital sign trends across authorized departments.
              </p>
            </div>
          </div>
          <div className="support-row">
            <ShieldCheck size={22} />
            <div>
              <h3>Dataset privacy &amp; compliance</h3>
              <p>
                Sensitive identifiers (SSN, passport, driver&apos;s license) are excluded from the frontend. All recorded
                clinical datasets are synthetic and displayed strictly for operational review—never as clinical advice.
              </p>
            </div>
          </div>
          <div className="support-contact">
            <strong>Hospital IT service desk</strong>
            <span>
              Extension 104 <span className="dot-separator" /> it-support@riverside.example
            </span>
          </div>
        </div>
        <div className="modal-footer">
          <Button onClick={() => setHelpOpen(false)}>Close</Button>
          <Button
            variant="primary"
            onClick={() => {
              setHelpOpen(false);
              navigate('/privacy');
            }}
          >
            Privacy &amp; security
            <ArrowUpRight size={15} />
          </Button>
        </div>
      </Modal>

      <Modal open={hospitalOpen} onClose={() => setHospitalOpen(false)} title="Hospital workspace">
        <div className="modal-body stack">
          <div className="workspace-option">
            <Building2 size={24} />
            <div>
              <h3>Riverside General &amp; Care Network</h3>
              <p>
                {dataset
                  ? `${dataset.organizations.length.toLocaleString()} organizations · ${dataset.providers.length.toLocaleString()} providers loaded from CSV`
                  : 'Primary workspace'}
              </p>
            </div>
            <Check size={18} />
          </div>
          <p className="field-hint">
            Your staff account connects to the central MEDIVAULT dataset and live department workflows.
          </p>
        </div>
        <div className="modal-footer">
          <Button onClick={() => setHospitalOpen(false)}>Close</Button>
        </div>
      </Modal>

      <Modal open={accountOpen} onClose={() => setAccountOpen(false)} title="Your staff account">
        <div className="modal-body stack">
          <div className="person-cell">
            <Avatar name={user.name} size="lg" />
            <div>
              <h3>{user.name}</h3>
              <p>{user.email}</p>
            </div>
          </div>
          <dl className="detail-grid">
            <div>
              <dt>User ID</dt>
              <dd className="mono">{user.userId}</dd>
            </div>
            <div>
              <dt>Department</dt>
              <dd>{user.department}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>
                <Badge dot={false}>{user.role}</Badge>
              </dd>
            </div>
            <div>
              <dt>Account status</dt>
              <dd>
                <Badge status="Active" />
              </dd>
            </div>
          </dl>
          <div>
            <h3 className="small-heading">Assigned permissions</h3>
            <ul className="permission-list">
              {user.permissions.map((perm) => (
                <li key={perm}>
                  <Check size={14} />
                  {perm}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="modal-footer">
          <Button onClick={() => setAccountOpen(false)}>Close</Button>
          <Button
            onClick={() => {
              setAccountOpen(false);
              signOut();
              toast('Signed out of your staff account.', 'info');
            }}
          >
            <LogOut size={16} />
            Sign out
          </Button>
        </div>
      </Modal>
    </div>
  );
}
