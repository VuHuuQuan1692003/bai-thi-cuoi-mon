import ContractPreview from './ContractPreview';
import './signing.css';

export default function SigningWorkspace({ row, shared = false, invite, children }) {
  const preview = shared
    ? row
    : { ...row, self: true, parties: (row.parties || []).map((p) => ({ ...p, mine: true })) };
  return (
    <div className="signing-workspace">
      <section className="card signing-info" aria-label="Thông tin và chữ ký">
        {children}
      </section>
      <div className="signing-viewer" role="region" aria-label="Xem tài liệu PDF">
        {row.files.length ? (
          <ContractPreview row={preview} shared={shared} invite={invite} />
        ) : (
          <p className="card">Chưa có tài liệu PDF.</p>
        )}
      </div>
    </div>
  );
}
