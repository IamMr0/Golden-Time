'use client';

import { useEffect, useId, useRef } from 'react';

/** Native modal dialog with a hard shadow and no backdrop blur. */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[min(92vw,28rem)] border-3 border-line bg-surface p-0 text-ink shadow-brutal-lg backdrop:bg-black/60"
    >
      <div className="p-6">
        <h2 id={titleId} className="mb-3 text-xl font-bold uppercase">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
