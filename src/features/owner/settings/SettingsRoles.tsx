import { Link } from '@tanstack/react-router';
import { Check, KeyRound, ReceiptText, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Card, Pill, type PillTone } from '@/components/ui';
import { useI18n } from '@/i18n/useI18n';

interface RoleExplanation {
  key: 'owner' | 'cashier';
  name: string;
  tag: string;
  pill: string;
  tone: PillTone;
  icon: LucideIcon;
  iconClass: string;
  description: string;
  access: string[];
  signIn: string;
}

/**
 * Settings → Roles & access: a read-only explanation of the two roles Atasi Laundry uses.
 * Access itself is fixed (Owner sees every module, Kasir only the branch POS), so there is
 * nothing to configure or save here.
 */
export function SettingsRoles() {
  const { tr } = useI18n();

  const roles: RoleExplanation[] = [
    {
      key: 'owner',
      name: 'Owner',
      tag: tr('Pemilik bisnis', 'Business owner'),
      pill: tr('Akses penuh', 'Full access'),
      tone: 'gold',
      icon: ShieldCheck,
      iconClass: 'bg-[#fbf1d9] text-[#8a6414]',
      description: tr(
        'Mengelola seluruh jaringan Atasi Laundry dari satu dasbor pusat.',
        'Runs the entire Atasi Laundry network from one central dashboard.',
      ),
      access: [
        tr(
          'Dasbor, manajemen cabang, pesanan, inventaris, layanan, dan keuangan',
          'Dashboard, branch management, orders, inventory, services and finance',
        ),
        tr(
          'Pengaturan bisnis, notifikasi, peran, dan PIN kasir setiap cabang',
          'Business settings, notifications, roles and every branch’s cashier PIN',
        ),
        tr(
          'Melihat dan membandingkan data semua cabang untuk setiap bulan',
          'Views and compares every branch for any month',
        ),
      ],
      signIn: tr('Masuk dengan ID pemilik dan PIN pemilik.', 'Signs in with the owner ID and owner PIN.'),
    },
    {
      key: 'cashier',
      name: tr('Kasir', 'Cashier'),
      tag: tr('Petugas POS cabang', 'Branch POS staff'),
      pill: tr('Khusus POS', 'POS only'),
      tone: 'forest',
      icon: ReceiptText,
      iconClass: 'bg-tint text-forest-600',
      description: tr(
        'Melayani pelanggan dari terminal POS di cabangnya sendiri.',
        'Serves customers from the POS terminal at their own branch.',
      ),
      access: [
        tr(
          'Dasbor kasir, transaksi baru, daftar pesanan, pelanggan, dan shift',
          'Cashier dashboard, new transactions, order list, customers and shifts',
        ),
        tr(
          'Mencatat pembayaran dan memperbarui tahap produksi cucian',
          'Takes payments and advances every ticket’s production stage',
        ),
        tr(
          'Membuka dan menutup shift dengan hitungan laci kas yang seimbang',
          'Opens and closes the shift with a balanced drawer count',
        ),
      ],
      signIn: tr(
        'Masuk dengan kode cabang dan PIN kasir cabang tersebut.',
        'Signs in with the branch code and that branch’s cashier PIN.',
      ),
    },
  ];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-[15px] leading-6 font-semibold tracking-[-0.01em] text-ink">
            {tr('Peran & akses', 'Roles & access')}
          </h2>
          <p className="mt-0.5 max-w-[620px] text-[11.5px] leading-4 text-muted">
            {tr(
              'Atasi Laundry hanya memiliki dua peran: Owner dan Kasir. Hak akses keduanya sudah tetap, jadi halaman ini hanya menjelaskan apa yang dapat dilakukan masing-masing peran.',
              'Atasi Laundry has only two roles: Owner and Cashier. Their access is fixed, so this page simply explains what each role can do.',
            )}
          </p>
        </div>
        <Pill tone="forest">{tr('2 peran', '2 roles')}</Pill>
      </div>

      <div className="mt-5 grid items-stretch gap-3.5 lg:grid-cols-2">
        {roles.map((role) => {
          const Icon = role.icon;
          return (
            <section
              key={role.key}
              aria-labelledby={`settings-role-${role.key}`}
              className="flex flex-col rounded-[16px] border border-line bg-[#fafbfa] p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${role.iconClass}`}>
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 id={`settings-role-${role.key}`} className="text-[13.5px] leading-5 font-semibold text-ink">
                      {role.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-4 text-muted">{role.tag}</p>
                  </div>
                </div>
                <Pill tone={role.tone}>{role.pill}</Pill>
              </div>

              <p className="mt-3.5 text-[12px] leading-[18px] text-ink-2">{role.description}</p>

              <ul className="mt-3.5 space-y-2 border-t border-line pt-3.5">
                {role.access.map((line) => (
                  <li key={line} className="flex items-start gap-2.5 text-[11.5px] leading-[18px] text-ink-2">
                    <span className="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-tint text-forest-600">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-4">
                <p className="flex items-start gap-2 rounded-[10px] bg-tint-2 px-3 py-2.5 text-[10.5px] leading-4 text-muted">
                  <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" aria-hidden="true" />
                  <span>{role.signIn}</span>
                </p>
              </div>
            </section>
          );
        })}
      </div>

      <p className="mt-4 rounded-[12px] bg-tint px-4 py-3 text-[10.5px] leading-4 text-forest-600">
        {tr('PIN kasir setiap cabang diatur di menu ', 'Each branch’s cashier PIN is managed under ')}
        <Link to="/owner/settings/$section" params={{ section: 'branches' }} className="font-semibold underline underline-offset-2">
          {tr('Cabang', 'Branches')}
        </Link>
        {tr(
          '. Hak akses kedua peran sudah tetap dan tidak dapat diubah dari halaman ini.',
          '. Both roles are fixed and cannot be changed from this page.',
        )}
      </p>
    </Card>
  );
}
