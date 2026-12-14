import { Children, cloneElement, createContext, isValidElement, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownUp,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { calculateAge, getInitials } from '../utils/format.js';
import { useHospital } from '../data/hospitalStore.jsx';
import { useDataset } from '../data/datasetStore.jsx';

export function Button({ children, variant = 'secondary', size = 'md', className = '', ...props }) {
  return (
    <button type="button" className={`btn btn-${variant} btn-${size} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={`icon-btn ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({ children, status, tone, dot = true }) {
  const label = status || (typeof children === 'string' ? children : '');
  let resolvedTone = tone;
  if (!resolvedTone) {
    if (['Done', 'Completed', 'Available', 'Active', 'Collected', 'Admitted', 'Living', 'Resolved', 'Wellness'].includes(label)) {
      resolvedTone = 'green';
    } else if (['Pending', 'Booked', 'Authorized', 'MODERATE', 'Urgent care', 'Inpatient', 'Urgent'].includes(label)) {
      resolvedTone = 'amber';
    } else if (['Arrived', 'In Consultation', 'Sample Collected', 'Printed', 'MILD', 'Ambulatory'].includes(label)) {
      resolvedTone = 'blue';
    } else if (['Missed', 'Inactive', 'Cancelled', 'Locked', 'SEVERE', 'Emergency', 'Deceased'].includes(label)) {
      resolvedTone = 'red';
    } else {
      resolvedTone = 'slate';
    }
  }
  return (
    <span className={`badge badge-${resolvedTone}`}>
      {dot && <span className="badge-dot" />}
      {children || status}
    </span>
  );
}

export function Avatar({ name, size = 'md' }) {
  return <span className={`avatar avatar-${size}`}>{getInitials(name)}</span>;
}

export function PageHeading({ eyebrow, title, description, actions }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`search-input ${className}`}>
      <Search size={17} aria-hidden="true" />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <IconButton label="Clear search" onClick={() => onChange('')}>
          <X size={14} />
        </IconButton>
      )}
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description = 'Try a different search or adjust your filters.',
  action,
  actionLabel = 'Clear filters',
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={24} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <Button size="sm" onClick={action}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  empty,
  pageSize = 8,
  compact = false,
  footerLabel = 'records',
  rowKey = (r) => r.id,
}) {
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = col.sortValue(a);
      const vb = col.sortValue(b);
      if (va === vb) return 0;
      if (va === null || va === undefined || va === '') return 1;
      if (vb === null || vb === undefined || vb === '') return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      const cmp = String(va).localeCompare(String(vb));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, columns, sortKey, sortDir]);

  const maxPage = Math.max(0, Math.ceil(sortedRows.length / pageSize) - 1);
  const currentPage = Math.min(page, maxPage);

  useEffect(() => {
    setPage(0);
  }, [rows.length]);

  const toggleSort = (col) => {
    if (!col.sortValue) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir(col.defaultSortDir || 'asc');
    }
    setPage(0);
  };

  return (
    <div className={`data-table ${compact ? 'table-compact' : ''}`}>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={col.className}
                  aria-sort={
                    sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : col.sortValue ? 'none' : undefined
                  }
                >
                  {col.label ? (
                    col.sortValue ? (
                      <button type="button" className="th-sort-btn" onClick={() => toggleSort(col)}>
                        <span>{col.label}</span>
                        <ArrowDownUp size={12} className={sortKey === col.key ? 'sort-active' : 'sort-idle'} />
                      </button>
                    ) : (
                      col.label
                    )
                  ) : (
                    <span className="sr-only">Actions</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row, idx) => (
              <tr key={rowKey(row, idx)}>
                {columns.map((col) => (
                  <td key={col.key} className={col.className}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {sortedRows.length === 0 &&
          (empty || <EmptyState action={() => window.location.reload()} actionLabel="Reload records" />)}
      </div>
      {sortedRows.length > 0 && (
        <div className="table-footer">
          <span>
            Showing <strong>{currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, sortedRows.length)}</strong> of{' '}
            <strong>{sortedRows.length.toLocaleString('en-US')}</strong> {footerLabel}
          </span>
          <div className="pagination">
            <IconButton label="Previous page" disabled={currentPage === 0} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <span>
              {currentPage + 1} / {maxPage + 1}
            </span>
            <IconButton label="Next page" disabled={currentPage >= maxPage} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight size={16} />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );
}

export function PatientCell({ patient, onClick }) {
  if (!patient) return <span className="muted">Patient unavailable</span>;
  const code = patient.code || patient.id;
  return (
    <div className="person-cell">
      <Avatar name={patient.name} />
      <div className="min-w-0">
        <button type="button" className="text-button person-name" onClick={onClick}>
          {patient.name}
        </button>
        <span className="cell-secondary mono">{code}</span>
      </div>
    </div>
  );
}

export function PatientBanner({ patient, actions }) {
  const age = calculateAge(patient.dob, patient.deathdate || undefined);
  const location = [patient.city, patient.state].filter(Boolean).join(', ');
  return (
    <section className="patient-header">
      <div className="person-cell">
        <Avatar name={patient.name} size="lg" />
        <div className="min-w-0">
          <div className="patient-identity">
            <h2>{patient.name}</h2>
            <span className="record-id mono">{patient.code || patient.id}</span>
            {patient.deathdate && <Badge status="Deceased" />}
          </div>
          <p>
            {age !== null ? `${age} years` : 'Age —'}
            <span className="dot-separator" />
            {patient.gender || '—'}
            {location && (
              <>
                <span className="dot-separator" />
                {location}
              </>
            )}
            {patient.bloodGroup && (
              <>
                <span className="dot-separator" />
                {patient.bloodGroup}
              </>
            )}
            {patient.phone && (
              <>
                <span className="dot-separator" />
                {patient.phone}
              </>
            )}
          </p>
        </div>
      </div>
      <div className="patient-header-right">
        <span className="shared-record">
          <ShieldCheck size={14} aria-hidden="true" /> Shared patient record
        </span>
        {actions}
      </div>
    </section>
  );
}

export function Modal({ open, onClose, title, description, children, wide = false }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const prevFocus = document.activeElement;
    if (!dialog.open) dialog.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          const rect = dialogRef.current.getBoundingClientRect();
          if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
            onClose();
          }
        }
      }}
    >
      <div className="modal-heading">
        <div>
          <h2 id={titleId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <IconButton label="Close dialog" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}

export function Field({ label, children, hint, required = false, className = '' }) {
  const id = useId();
  const enhance = (nodes) =>
    Children.map(nodes, (node) => {
      if (!isValidElement(node)) return node;
      if (typeof node.type === 'string' && ['input', 'textarea', 'select'].includes(node.type)) {
        return cloneElement(node, { id, 'aria-describedby': hint ? `${id}-hint` : undefined });
      }
      if (node.type === 'div' || node.type === 'span') {
        return cloneElement(node, undefined, enhance(node.props.children));
      }
      return node;
    });

  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>
        {label}
        {required && (
          <span className="required" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {enhance(children)}
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export function FormModal({
  open,
  onClose,
  title,
  description,
  fields,
  initial = {},
  onSubmit,
  submitLabel = 'Save changes',
  children,
}) {
  const [values, setValues] = useState(initial);
  useEffect(() => {
    if (open) setValues(initial);
  }, [open, initial]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSubmit(values) !== false) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} description={description} wide={fields.length > 5}>
      <form onSubmit={handleSubmit}>
        <div className={`modal-body form-grid ${fields.length <= 4 ? 'form-single' : ''}`}>
          {fields.map((f) => (
            <Field key={f.name} label={f.label} required={f.required} hint={f.hint} className={f.full ? 'field-full' : ''}>
              {f.options ? (
                <select
                  name={f.name}
                  required={f.required}
                  value={values[f.name] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                >
                  <option value="">Select {f.label.toLowerCase()}</option>
                  {f.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea
                  name={f.name}
                  required={f.required}
                  placeholder={f.placeholder}
                  value={values[f.name] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                />
              ) : (
                <input
                  name={f.name}
                  type={f.type || 'text'}
                  required={f.required}
                  placeholder={f.placeholder}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={values[f.name] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                />
              )}
            </Field>
          ))}
          {children}
        </div>
        <div className="modal-footer">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            <Check size={16} />
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmModal({ open, onClose, title, description, onConfirm, confirmLabel = 'Confirm', danger = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="modal-body">
        <p className="confirm-description">{description}</p>
      </div>
      <div className="modal-footer">
        <Button onClick={onClose}>Keep record</Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef([]);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const pushToast = (message, type = 'success') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    const timer = setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
    timersRef.current.push(timer);
  };

  return (
    <ToastContext.Provider value={pushToast}>
      {children}
      <div className="toast-region" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`} role={t.type === 'error' ? 'alert' : 'status'}>
            {t.type === 'error' ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
            <span>{t.message}</span>
            <IconButton label="Dismiss notification" onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}>
              <X size={16} />
            </IconButton>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function useCommitWithToast() {
  const { commit } = useHospital();
  const toast = useToast();
  return (actionLabel, entityId, updater, successMessage = actionLabel) => {
    const ok = commit(actionLabel, entityId, updater);
    toast(ok ? successMessage : 'This change could not be saved. Check available browser storage.', ok ? 'success' : 'error');
    return ok;
  };
}

export function ViewSkeleton({ rows = 6 }) {
  return (
    <div className="view-skeleton" role="status" aria-label="Loading records">
      <span className="sr-only">Loading records…</span>
      <div className="skeleton sk-title" />
      <div className="skeleton sk-description" />
      <div className="sk-stats">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton" />
        ))}
      </div>
      <div className="skeleton sk-toolbar" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton sk-row" />
      ))}
    </div>
  );
}

export function SectionHeading({ title, description, action }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function InfoNotice({ children }) {
  return (
    <div className="info-notice">
      <ShieldCheck size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function PatientSelect({ value, onChange, required = true }) {
  const { db } = useHospital();
  const { data } = useDataset();
  const options = [
    ...db.localPatients,
    ...(data?.patients?.slice(0, 120) || []),
  ];

  return (
    <Field label="Patient" required={required} hint="Shows newly registered & initial cohort patients; open any patient record directly from Patient Directory for full 1,163-patient coverage.">
      <div className="select-icon">
        <UserRound size={16} />
        <select value={value} required={required} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select a patient record</option>
          {options.map((p) => (
            <option key={p.id} value={p.code || p.id}>
              {p.code || p.id} — {p.name}
            </option>
          ))}
        </select>
      </div>
    </Field>
  );
}
