/**
 * Avatar PIC — lingkaran 24px di kaki kartu, seperti di acuan.
 *
 * Acuan memakai foto; TaskLane tidak menyimpan foto profil, jadi yang
 * ditampilkan adalah inisial. Bentuk, ukuran, dan posisinya tetap sama.
 */
export function Avatar({ name, deactivated }: { name: string | null; deactivated?: boolean }) {
  if (!name) {
    return (
      <span
        title="Belum ditugaskan"
        className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-outline-variant text-[10px] text-on-surface-variant"
      >
        <span className="material-symbols-outlined text-[14px]">person</span>
      </span>
    );
  }

  const inisial = name
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <span
      title={deactivated ? `${name} (nonaktif)` : name}
      className={[
        'flex h-6 w-6 items-center justify-center rounded-full border border-outline-variant',
        'bg-surface-container-high text-[10px] font-bold text-on-surface-variant',
        deactivated ? 'opacity-50' : '',
      ].join(' ')}
    >
      {inisial}
    </span>
  );
}
