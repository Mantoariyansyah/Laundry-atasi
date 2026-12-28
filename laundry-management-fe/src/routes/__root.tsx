import { Link, Outlet, createRootRoute, useRouter } from '@tanstack/react-router';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/i18n/useI18n';

function RootLayout() {
  return (
    <div className="min-h-dvh bg-canvas font-sans text-ink antialiased">
      <Outlet />
    </div>
  );
}

function RootError({ error }: { error: unknown }) {
  const router = useRouter();
  const { tr } = useI18n();
  const message =
    error instanceof Error && error.message
      ? error.message
      : tr('Terjadi kesalahan tak terduga pada halaman ini. Data Anda tetap aman.', 'An unexpected error interrupted this page. Your data is safe.');
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-[26px] border border-line bg-surface p-8 text-center shadow-card">
        <BrandMark size={44} className="mx-auto" />
        <span className="mt-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-bg text-danger-ink">
          <TriangleAlert className="h-5.5 w-5.5" />
        </span>
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-ink">{tr('Terjadi kesalahan', 'Something went wrong')}</h1>
        <p className="mt-2 text-xs leading-relaxed text-muted">{message}</p>
        <Button className="mt-6" icon={<RefreshCw className="h-4 w-4" />} onClick={() => router.invalidate()}>
          {tr('Coba lagi', 'Try again')}
        </Button>
      </div>
    </div>
  );
}

function RootNotFound() {
  const { tr } = useI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-[26px] border border-line bg-surface p-8 text-center shadow-card">
        <BrandMark size={44} className="mx-auto" />
        <p className="overline mt-5">{tr('Halaman tidak ditemukan', 'Page not found')}</p>
        <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-ink">
          {tr('Halaman ini tidak tersedia', 'This page slipped off the line')}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {tr('Halaman yang Anda cari tidak ada atau sudah dipindahkan. Kembali ke ruang kerja Anda.', 'The page you’re looking for doesn’t exist or was moved. Head back to your workspace.')}
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Link to="/login">
            <Button variant="secondary">{tr('Ke halaman masuk', 'Go to sign in')}</Button>
          </Link>
          <Link to="/">
            <Button>{tr('Buka ruang kerja', 'Open workspace')}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
  errorComponent: RootError,
  notFoundComponent: RootNotFound,
});
