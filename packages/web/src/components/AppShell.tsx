import { NavLink, useNavigate } from 'react-router-dom';
import { clearToken, readUser } from '../auth/session';

/**
 * Rangka halaman.
 *
 * Kelas-kelas di sini disalin dari markup acuan Stitch, bukan ditafsirkan
 * ulang: `h-screen overflow-hidden` pada wadah, sidebar `w-64` berlatar
 * `bg-surface` dengan `border-r` dan `shadow-md`, tombol navigasi `rounded-lg`
 * dengan `hover:bg-surface-container-high`.
 *
 * Yang ada di acuan tetapi TIDAK dibuat, karena di luar lingkup v1: pencarian
 * global, lonceng notifikasi, menu Analytics, dan label langganan.
 */

const menu = [
  { to: '/tugas-saya', label: 'Tugas Saya', icon: 'assignment' },
  { to: '/folder', label: 'Folder', icon: 'folder_special' },
];

const kelasNav = (aktif: boolean) =>
  [
    'flex items-center gap-sm px-sm py-xs rounded-lg w-full text-left',
    'font-label-md text-label-md transition-all duration-200 ease-in-out',
    aktif
      ? 'bg-surface-container-high text-primary'
      : 'text-on-surface-variant hover:bg-surface-container-high',
  ].join(' ');

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const user = readUser();

  return (
    <div className="flex h-screen overflow-hidden bg-surface text-on-surface">
      <nav className="flex h-screen w-64 flex-shrink-0 flex-col gap-base border-r border-outline-variant bg-surface p-md shadow-md">
        <div className="mb-lg flex items-center gap-sm px-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-outline-variant bg-surface-container-high">
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              view_kanban
            </span>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-headline-md font-black leading-tight text-primary">
              TaskLane
            </h1>
            <p className="truncate text-label-md font-label-md text-on-surface-variant">
              {user ? user.name : ''}
            </p>
          </div>
        </div>

        <div className="no-scrollbar flex flex-1 flex-col gap-base overflow-y-auto">
          {menu.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => kelasNav(isActive)}>
              <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <NavLink to="/akun" className={({ isActive }) => kelasNav(isActive)}>
              <span className="material-symbols-outlined text-[20px]">group</span>
              <span>Akun</span>
            </NavLink>
          )}
        </div>

        <div className="flex flex-col gap-base border-t border-outline-variant pt-sm">
          <button
            type="button"
            onClick={() => {
              // "Keluar" hanya membuang token di sisi web. Server tidak
              // menyimpan daftar sesi, jadi token yang sudah terlanjur disalin
              // tetap sah sampai kedaluwarsa.
              clearToken();
              navigate('/masuk');
            }}
            className={kelasNav(false)}
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}

/**
 * Kepala halaman: judul besar di kiri, tindakan di kanan. Mengikuti bagian atas
 * layar acuan, tanpa tombol Share yang ada di sana (berbagi ke luar organisasi
 * adalah Non-Goal).
 */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-md border-b border-outline-variant px-lg py-md">
      <div className="min-w-0">
        <h2 className="truncate text-headline-lg font-headline-lg text-primary">{title}</h2>
        {subtitle && (
          <p className="text-label-md font-label-md text-on-surface-variant">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-xs">{actions}</div>}
    </header>
  );
}

/** Tombol utama — hitam pekat, sesuai `primary` di acuan. */
export function PrimaryButton({
  icon,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string }) {
  return (
    <button
      {...props}
      className="flex items-center gap-xs rounded-lg bg-primary px-md py-xs font-label-md text-label-md text-on-primary transition-all hover:opacity-90 disabled:opacity-60"
    >
      {icon && <span className="material-symbols-outlined text-[16px]">{icon}</span>}
      {children}
    </button>
  );
}

export function SecondaryButton({
  icon,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string }) {
  return (
    <button
      {...props}
      className="flex items-center gap-xs rounded-lg border border-outline-variant bg-surface-container-lowest px-md py-xs font-label-md text-label-md text-on-surface-variant transition-all hover:bg-surface-container disabled:opacity-60"
    >
      {icon && <span className="material-symbols-outlined text-[16px]">{icon}</span>}
      {children}
    </button>
  );
}
