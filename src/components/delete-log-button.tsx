'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deleteLog } from '@/actions/logs';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { useToast } from './ui/toast';

export function DeleteLogButton({ id, dateLabel }: { id: string; dateLabel: string }) {
  const t = useTranslations('log');
  const tc = useTranslations('common');
  const locale = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const fd = new FormData();
      fd.set('id', id);
      fd.set('locale', locale);
      const result = await deleteLog(fd);
      setOpen(false);
      if (result.ok) toast(t('deleted'));
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${tc('delete')}: ${dateLabel}`}
        className="border-l-2 border-line px-4 text-lg font-bold hover:bg-ink hover:text-ink-inverse"
      >
        <span aria-hidden>✕</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('deleteTitle')}>
        <p className="mb-6">{t('deleteBody', { date: dateLabel })}</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {tc('cancel')}
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {tc('delete')}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
