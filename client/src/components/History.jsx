const labels = {
  due: 'Nhắc hạn ký',
  expired: 'Hết hạn ký',
  opened: 'Mở hợp đồng',
  file: 'Truy cập PDF',
  internal: 'Đã mời ký trong hệ thống',
  sent: 'Gửi thư thành công',
  failed: 'Gửi thư lỗi',
  started: 'Bắt đầu ký',
  draft: 'Lưu nháp',
  extended: 'Gia hạn',
  cancelled: 'Thu hồi',
  rejected: 'Từ chối',
  signed: 'Đã ký',
  completed: 'Hoàn thành',
  copied: 'Sao chép từ hợp đồng',
  deleted: 'Xóa nháp',
};
export default function History({ row }) {
  return (
    <details>
      <summary>Lịch sử hợp đồng</summary>
      {row.status === 'expired' && row.deadline && !row.events?.some((e) => e.action === 'expired') && (
        <p>{new Date(row.deadline).toLocaleString('vi-VN')} · Hết hạn ký</p>
      )}
      {!row.events?.length && <p>Chưa có sự kiện được ghi nhận.</p>}
      {row.events?.map((e, i) => (
        <p key={i}>
          {new Date(e.created_at).toLocaleString('vi-VN')} · {e.actor || 'Hệ thống'} ·{' '}
          {labels[e.action] || e.action} {e.detail}
        </p>
      ))}
    </details>
  );
}
