import { Link, createFileRoute } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/i18n/useI18n';
import { homeForRole } from '@/lib/permissions';
import { getSession } from '@/lib/session';

export const Route = createFileRoute('/forbidden')({
  component: ForbiddenPage,
});

function ForbiddenPage() {
  const session = getSession();
  const { tr } = useI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-[26px] border border-line bg-surface p-8 text-center shadow-card">
        <BrandMark size={44} className="mx-auto" />
        <span className="mt-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-bg text-amber-ink">
          <ShieldAlert className="h-5.5 w-5.5" />
        </span>
        <p className="overline mt-4">{tr('Akses dibatasi', 'Access restricted')}</p>
        <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-ink">
          {tr('Area ini khusus pemilik', 'This area is for owners')}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {tr(
            'Akun Anda tidak memiliki izin untuk membuka modul ini. Jika butuh akses, minta pemilik memperbarui peran Anda di Pengaturan.',
            'Your account doesn’t have permission to open this module. If you need access, ask the owner to update your role in Settings.',
          )}
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Link to="/login">
            <Button variant="secondary">{tr('Ganti akun', 'Switch account')}</Button>
          </Link>
          {session ? (
            <Link to={homeForRole(session.role)}>
              <Button>{tr('Kembali ke ruang kerja', 'Back to my workspace')}</Button>
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
