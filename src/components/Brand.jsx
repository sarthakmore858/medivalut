export function Brand({ light = false, compact = false }) {
  return (
    <div className={`brand ${light ? 'brand-light' : ''}`}>
      <svg className="brand-mark" width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M12 2h8v10h10v8H20v10h-8V20H2v-8h10V2Z" fill="currentColor" />
        <path d="m12 12 8 8H12v-8Z" fill="white" fillOpacity=".6" />
      </svg>
      {!compact && (
        <span>
          MEDIVAULT<span className="brand-period">.</span>
        </span>
      )}
    </div>
  );
}
