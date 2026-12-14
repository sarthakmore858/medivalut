import { useEffect, useState } from 'react';
import { Check, Download, LockKeyholeOpen, Pencil, Plus, ShieldCheck, UserCheck, UserPlus, UserX } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmModal,
  DataTable,
  EmptyState,
  Field,
  FormModal,
  IconButton,
  InfoNotice,
  Modal,
  PageHeading,
  SearchInput,
  useCommitWithToast,
  useToast,
} from '../components/UI.jsx';
import { ROLE_PERMISSIONS, ROLES, useHospital } from '../data/hospitalStore.jsx';
import { exportCsvFile, formatCurrency, formatDate, todayISO } from '../utils/format.js';

function StaffFormModal({ open, onClose, staff }) {
  const { db, user } = useHospital();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [form, setForm] = useState({ name: '', userId: '', email: '', password: '', department: '', role: 'Reception' });
  const [perms, setPerms] = useState(ROLE_PERMISSIONS.Reception);

  useEffect(() => {
    if (open) {
      setForm(
        staff
          ? { ...staff, password: '' }
          : { name: '', userId: '', email: '', password: '', department: 'Front Office', role: 'Reception' }
      );
      setPerms(staff?.permissions || ROLE_PERMISSIONS.Reception);
    }
  }, [open, staff]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (db.staff.some((s) => s.userId.toLowerCase() === form.userId.trim().toLowerCase() && s.id !== staff?.id)) {
      toast('This User ID is already assigned to another staff member.', 'error');
      return;
    }
    if ((!staff || form.password) && form.password.length < 8) {
      toast('Staff passwords must contain at least 8 characters.', 'error');
      return;
    }
    if (!perms.length) {
      toast('Assign at least one permission to this account.', 'error');
      return;
    }
    if (staff?.id === user?.id && (form.role !== 'Admin' || !perms.includes('Staff accounts'))) {
      toast('You cannot remove your own administrator access.', 'error');
      return;
    }
    const nextId =
      staff?.id || `ST-${String(Math.max(0, ...db.staff.map((s) => Number(s.id.split('-')[1]) || 0)) + 1).padStart(3, '0')}`;
    const payload = {
      ...form,
      id: nextId,
      name: form.name.trim(),
      userId: form.userId.trim().toLowerCase(),
      password: form.password || staff?.password || '',
      active: staff?.active ?? true,
      permissions: perms,
    };

    const ok = commitToast(
      staff ? 'Updated staff account and permissions' : 'Created a staff account',
      payload.userId,
      (draft) => {
        if (staff) draft.staff = draft.staff.map((s) => (s.id === nextId ? payload : s));
        else draft.staff.push(payload);
      },
      `${payload.name}'s account ${staff ? 'updated' : 'created'} with ${form.role} permissions.`
    );
    if (ok) onClose();
  };

  const setField = (k, val) => setForm((prev) => ({ ...prev, [k]: val }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={staff ? 'Edit staff account' : 'Create staff account'}
      description="Individual accounts ensure every record change is attributable."
      wide
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body stack">
          <div className="form-grid">
            <Field label="Full name" required>
              <input required value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Full staff name" />
            </Field>
            <Field label="Staff User ID" required hint="Unique ID used to sign in.">
              <input
                required
                value={form.userId}
                pattern="[a-zA-Z0-9._-]+"
                onChange={(e) => setField('userId', e.target.value)}
                placeholder="e.g. reception.002"
              />
            </Field>
            <Field label="Email address" required>
              <input type="email" required value={form.email} onChange={(e) => setField('email', e.target.value)} />
            </Field>
            <Field label={staff ? 'New password (optional)' : 'Temporary password'} required={!staff} hint="Minimum 8 characters.">
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required={!staff}
                value={form.password}
                onChange={(e) => setField('password', e.target.value)}
              />
            </Field>
            <Field label="Department" required>
              <select value={form.department} required onChange={(e) => setField('department', e.target.value)}>
                <option value="">Select department</option>
                {db.departments.map((d) => (
                  <option key={d.id}>{d.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Account role" required>
              <select
                value={form.role}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setField('role', nextRole);
                  setPerms(ROLE_PERMISSIONS[nextRole]);
                }}
              >
                {ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>
          </div>

          <div>
            <h3 className="small-heading">Department permissions</h3>
            <p className="field-hint mb-16">Only permissions belonging to the selected role can be assigned.</p>
            <div className="checkbox-grid">
              {ROLE_PERMISSIONS[form.role].map((perm) => (
                <label key={perm} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={perms.includes(perm)}
                    onChange={(e) =>
                      setPerms((prev) => (e.target.checked ? [...prev, perm] : prev.filter((x) => x !== perm)))
                    }
                  />
                  {perm}
                </label>
              ))}
            </div>
          </div>

          <InfoNotice>
            Access is restricted by role and assigned permissions. Deactivated accounts cannot sign in.
          </InfoNotice>
        </div>
        <div className="modal-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            <Check size={15} />
            {staff ? 'Save account' : 'Create staff account'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function StaffManagementPage({ create = false }) {
  const { db, user } = useHospital();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(create);
  const [editing, setEditing] = useState(undefined);
  const [toggleTarget, setToggleTarget] = useState(null);

  const filtered = db.staff.filter(
    (s) =>
      (roleFilter === 'all' || s.role === roleFilter) &&
      `${s.name} ${s.userId} ${s.department}`.toLowerCase().includes(query.toLowerCase())
  );

  const handleExport = () => {
    exportCsvFile(
      `medivault-staff-${todayISO()}.csv`,
      ['User ID', 'Name', 'Role', 'Department', 'Status'],
      filtered.map((s) => [s.userId, s.name, s.role, s.department, s.active ? 'Active' : 'Inactive'])
    );
    toast('Staff directory exported.');
  };

  return (
    <>
      <PageHeading
        title="Staff management"
        description="Manage individual staff accounts, department access, and permissions."
        actions={
          <>
            <Button onClick={handleExport}>
              <Download size={15} />
              Export staff
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditing(undefined);
                setModalOpen(true);
              }}
            >
              <UserPlus size={15} />
              Add staff member
            </Button>
          </>
        }
      />

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, User ID, or department…" />
          <select
            className="filter-select"
            aria-label="Filter staff role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All roles</option>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>

        <DataTable
          rows={filtered}
          footerLabel="staff members"
          columns={[
            {
              key: 'staff',
              label: 'Staff member',
              render: (s) => (
                <div className="person-cell">
                  <Avatar name={s.name} />
                  <div>
                    <span className="medium">
                      {s.name}
                      {s.id === user?.id && <span className="you-label">You</span>}
                    </span>
                    <span className="cell-secondary">{s.email}</span>
                  </div>
                </div>
              ),
            },
            { key: 'id', label: 'User ID', render: (s) => <span className="mono">{s.userId}</span> },
            {
              key: 'role',
              label: 'Role / Department',
              render: (s) => (
                <>
                  <span className="medium">{s.role}</span>
                  <span className="cell-secondary">{s.department}</span>
                </>
              ),
            },
            { key: 'permissions', label: 'Permissions', render: (s) => <span>{s.permissions.length} assigned</span> },
            {
              key: 'status',
              label: 'Account status',
              render: (s) => (
                <Badge status={(db.loginAttempts[s.userId] || 0) >= 5 ? 'Locked' : s.active ? 'Active' : 'Inactive'} />
              ),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (s) => (
                <div className="table-actions">
                  <IconButton
                    label={`Edit ${s.name}`}
                    onClick={() => {
                      setEditing(s);
                      setModalOpen(true);
                    }}
                  >
                    <Pencil size={15} />
                  </IconButton>
                  {(db.loginAttempts[s.userId] || 0) >= 5 && (
                    <IconButton
                      label="Unlock staff account"
                      onClick={() =>
                        commitToast(
                          'Unlocked a staff account',
                          s.userId,
                          (draft) => {
                            draft.loginAttempts[s.userId] = 0;
                          },
                          `${s.userId} unlocked. The staff member can sign in again.`
                        )
                      }
                    >
                      <LockKeyholeOpen size={16} />
                    </IconButton>
                  )}
                  <IconButton
                    label={s.active ? 'Deactivate account' : 'Activate account'}
                    disabled={s.id === user?.id}
                    onClick={() => setToggleTarget(s)}
                  >
                    {s.active ? <UserX size={16} /> : <UserCheck size={16} />}
                  </IconButton>
                </div>
              ),
            },
          ]}
          empty={
            <EmptyState
              title="No staff accounts found"
              description="Adjust your search or create an individual staff account."
              action={() => {
                if (query || roleFilter !== 'all') {
                  setQuery('');
                  setRoleFilter('all');
                } else {
                  setEditing(undefined);
                  setModalOpen(true);
                }
              }}
              actionLabel={query || roleFilter !== 'all' ? 'Clear filters' : 'Create staff account'}
            />
          }
        />
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Accounts lock after five incorrect sign-in attempts. Only an administrator can unlock them.
      </div>

      <StaffFormModal open={modalOpen} onClose={() => setModalOpen(false)} staff={editing} />

      <ConfirmModal
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        title={`${toggleTarget?.active ? 'Deactivate' : 'Activate'} staff account?`}
        description={
          toggleTarget?.active
            ? `${toggleTarget.name} will lose access immediately. Existing clinical records and activity history are retained.`
            : `${toggleTarget?.name} will regain access with their existing permissions.`
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate account' : 'Activate account'}
        danger={toggleTarget?.active}
        onConfirm={() => {
          if (!toggleTarget) return;
          commitToast(
            `${toggleTarget.active ? 'Deactivated' : 'Activated'} a staff account`,
            toggleTarget.userId,
            (draft) => {
              draft.staff.find((x) => x.id === toggleTarget.id).active = !toggleTarget.active;
            },
            `Staff account ${toggleTarget.active ? 'deactivated' : 'activated'}.`
          );
        }}
      />
    </>
  );
}

export function DepartmentsPage() {
  const { db } = useHospital();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(undefined);

  const fields = [
    { name: 'name', label: 'Department name', required: true },
    { name: 'description', label: 'Description', type: 'textarea', required: true },
  ];

  const handleSave = (vals) => {
    if (db.departments.some((d) => d.name.toLowerCase() === vals.name.trim().toLowerCase() && d.id !== editing?.id)) {
      toast('This department already exists.', 'error');
      return false;
    }
    const payload = { ...vals, id: editing?.id || `DEP-${crypto.randomUUID().slice(0, 6)}` };
    return commitToast(
      editing ? 'Updated a hospital department' : 'Created a hospital department',
      payload.name,
      (draft) => {
        if (editing) {
          draft.departments = draft.departments.map((d) => (d.id === editing.id ? payload : d));
          draft.staff.forEach((s) => {
            if (s.department === editing.name) s.department = payload.name;
          });
          draft.doctors.forEach((d) => {
            if (d.department === editing.name) d.department = payload.name;
          });
        } else {
          draft.departments.push(payload);
        }
      },
      'Department saved.'
    );
  };

  return (
    <>
      <PageHeading
        title="Departments"
        description="Organize hospital teams and maintain consistent staff department assignments."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(undefined);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add department
          </Button>
        }
      />

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search hospital departments…" />
        </div>
        <DataTable
          rows={db.departments.filter((d) => d.name.toLowerCase().includes(query.toLowerCase()))}
          footerLabel="departments"
          columns={[
            { key: 'name', label: 'Department', render: (d) => <span className="medium">{d.name}</span> },
            { key: 'description', label: 'Description', render: (d) => d.description },
            {
              key: 'staff',
              label: 'Staff assigned',
              render: (d) => `${db.staff.filter((s) => s.department === d.name).length} staff members`,
            },
            {
              key: 'actions',
              label: '',
              render: (d) => (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditing(d);
                    setModalOpen(true);
                  }}
                >
                  <Pencil size={13} />
                  Edit department
                </Button>
              ),
            },
          ]}
        />
      </section>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit department' : 'Add department'}
        fields={fields}
        initial={editing ? { ...editing } : {}}
        onSubmit={handleSave}
        submitLabel="Save department"
      />
    </>
  );
}

export function TestsCatalogPage() {
  const { db } = useHospital();
  const commitToast = useCommitWithToast();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(undefined);

  const fields = [
    { name: 'name', label: 'Diagnostic test name', required: true },
    {
      name: 'category',
      label: 'Laboratory discipline',
      required: true,
      options: ['Hematology', 'Biochemistry', 'Endocrinology', 'Clinical Pathology', 'Microbiology', 'Radiology'].map((c) => ({
        label: c,
        value: c,
      })),
    },
    { name: 'charge', label: 'Test charge (USD)', type: 'number', min: 0, required: true },
    { name: 'turnaround', label: 'Expected turnaround', required: true, placeholder: 'e.g. 4 hours' },
  ];

  const handleSave = (vals) => {
    if (db.tests.some((t) => t.name.toLowerCase() === vals.name.trim().toLowerCase() && t.id !== editing?.id)) {
      toast('A diagnostic test with this name already exists.', 'error');
      return false;
    }
    const nextId =
      editing?.id || `T-${String(Math.max(0, ...db.tests.map((t) => Number(t.id.split('-')[1]) || 0)) + 1).padStart(3, '0')}`;
    const payload = { ...vals, id: nextId, charge: Number(vals.charge) };
    return commitToast(
      editing ? 'Updated a diagnostic test' : 'Added a diagnostic test',
      nextId,
      (draft) => {
        if (editing) draft.tests = draft.tests.map((t) => (t.id === nextId ? payload : t));
        else draft.tests.push(payload);
      },
      'Test catalog updated.'
    );
  };

  return (
    <>
      <PageHeading
        title="Diagnostic test catalog"
        description="The single source of truth for investigations and hospital test charges."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(undefined);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add diagnostic test
          </Button>
        }
      />

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search test name, category, or ID…" />
        </div>
        <DataTable
          rows={db.tests.filter((t) => `${t.id} ${t.name} ${t.category}`.toLowerCase().includes(query.toLowerCase()))}
          footerLabel="tests"
          columns={[
            {
              key: 'name',
              label: 'Diagnostic test',
              render: (t) => (
                <>
                  <span className="medium">{t.name}</span>
                  <span className="cell-secondary mono">{t.id}</span>
                </>
              ),
            },
            { key: 'category', label: 'Discipline', render: (t) => t.category },
            { key: 'charge', label: 'Charge', render: (t) => <span className="mono">{formatCurrency(t.charge, 0)}</span> },
            { key: 'turnaround', label: 'Turnaround', render: (t) => t.turnaround },
            {
              key: 'action',
              label: '',
              render: (t) => (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditing(t);
                    setModalOpen(true);
                  }}
                >
                  <Pencil size={13} />
                  Edit test
                </Button>
              ),
            },
          ]}
        />
      </section>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit diagnostic test' : 'Add diagnostic test'}
        fields={fields}
        initial={editing ? { ...editing, charge: String(editing.charge) } : { category: 'Hematology', charge: '35', turnaround: '4 hours' }}
        onSubmit={handleSave}
        submitLabel="Save diagnostic test"
      />
    </>
  );
}

export function ActivityLogPage() {
  const { db } = useHospital();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const filtered = db.activities.filter(
    (a) =>
      (roleFilter === 'all' || a.role === roleFilter) &&
      `${a.actor} ${a.action} ${a.entity}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <PageHeading
        title="Staff activity log"
        description="An attributable history of record changes and account activity across departments."
        actions={
          <Button
            onClick={() => {
              exportCsvFile(
                `medivault-audit-${todayISO()}.csv`,
                ['Timestamp', 'Staff member', 'Role', 'Action', 'Record'],
                filtered.map((a) => [a.at, a.actor, a.role, a.action, a.entity])
              );
              toast('Staff activity log exported.');
            }}
          >
            <Download size={15} />
            Export activity
          </Button>
        }
      />

      <section className="panel">
        <div className="table-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search staff, actions, or record IDs…" />
          <select
            className="filter-select"
            aria-label="Filter activity by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All departments</option>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
        <DataTable
          rows={filtered}
          footerLabel="events"
          pageSize={10}
          columns={[
            { key: 'at', label: 'Timestamp', render: (a) => <span className="mono">{formatDate(a.at, true)}</span> },
            {
              key: 'actor',
              label: 'Staff member',
              render: (a) => (
                <>
                  <span className="medium">{a.actor}</span>
                  <span className="cell-secondary">{a.role}</span>
                </>
              ),
            },
            { key: 'action', label: 'Action', render: (a) => a.action },
            { key: 'entity', label: 'Record / User ID', render: (a) => <span className="mono">{a.entity}</span> },
          ]}
          empty={
            <EmptyState
              title="No matching activity"
              description="Try another staff name, record ID, or role."
              action={() => {
                setQuery('');
                setRoleFilter('all');
              }}
            />
          }
        />
      </section>

      <div className="page-note">
        <ShieldCheck size={14} />
        Retains the latest 500 activity entries locally in your browser.
      </div>
    </>
  );
}
