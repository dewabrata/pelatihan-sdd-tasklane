import { PrimaryButton, SecondaryButton } from './AppShell';

/**
 * Kerangka dialog bersama.
 *
 * Ada karena versi sebelumnya memakai `window.prompt` dan `window.confirm` —
 * kotak bawaan browser yang sama sekali di luar bahasa visual acuan, dan tidak
 * pernah disebut di design.md. Itu jalan pintas saya, bukan keputusan desain.
 */
export function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-lg">
      <div className="w-[480px] max-w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-lg shadow-md">
        {children}
      </div>
    </div>
  );
}

