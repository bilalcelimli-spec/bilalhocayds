/** Admin server action sonuçlarını (ör. "silinmedi, arşivlendi") sayfanın üstünde gösterir. */
export function AdminNotice({ message }: { message?: string | null }) {
  if (!message) return null;

  return (
    <div role="status" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      {message}
    </div>
  );
}

export function buildAdminNoticeUrl(path: string, message: string) {
  return `${path}?notice=${encodeURIComponent(message.slice(0, 400))}`;
}
