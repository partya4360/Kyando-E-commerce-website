export function Loading({ label = 'Loading...' }) {
  return <div className="page-state" role="status">{label}</div>;
}

export function ErrorMessage({ children }) {
  if (!children) return null;
  return <div className="alert alert-error" role="alert">{children}</div>;
}

export function EmptyState({ title, detail, action }) {
  return (
    <div className="empty-state">
      <span className="section-kicker">KYANDO</span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {action}
    </div>
  );
}
