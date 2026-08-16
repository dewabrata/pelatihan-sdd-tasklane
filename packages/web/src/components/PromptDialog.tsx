import { useState } from 'react';
import { PrimaryButton, SecondaryButton } from './AppShell';
import { Overlay } from './DialogShell';

/** Isian satu baris — pengganti window.prompt. */
export function PromptDialog({
  title,
  label,
  placeholder,
  submitLabel = 'Simpan',
  onSubmit,
  onCancel,
}: {
  title: string;
  label: string;
  placeholder?: string;
  submitLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState('');

  return (
    <Overlay>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onSubmit(value.trim());
        }}
      >
        <h3 className="mb-md font-headline-md text-headline-md text-primary">{title}</h3>
        <label className="mb-lg block">
          <span className="mb-1 block font-label-md text-label-md uppercase text-on-surface-variant">
            {label}
          </span>
          <input
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-lg border-outline-variant font-body-md text-body-md"
          />
        </label>
        <div className="flex justify-end gap-xs">
          <SecondaryButton type="button" onClick={onCancel}>
            Batal
          </SecondaryButton>
          <PrimaryButton type="submit" disabled={!value.trim()}>
            {submitLabel}
          </PrimaryButton>
        </div>
      </form>
    </Overlay>
  );
}
