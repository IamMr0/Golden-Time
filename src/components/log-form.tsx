'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useState, useTransition } from 'react';
import { deleteLog, saveLog } from '@/actions/logs';
import { createTag } from '@/actions/tags';
import type { ActionState } from '@/actions/types';
import {
  formatCycles,
  formatDuration,
  normalizeNightInputs,
  resolveNight,
  scoreNight,
  type NightInputs,
  type SleepParams,
  type TimeFormat,
} from '@/lib/sleep';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { cn } from './ui/cn';
import { Dialog } from './ui/dialog';
import { DatePicker, FieldError, Input, Label, Textarea } from './ui/input';
import { Rating } from './ui/rating';
import { Stamp } from './ui/stamp';
import { TagChip } from './ui/tag-chip';
import { TimePicker } from './ui/time-picker';
import { useErrorText } from './use-error-text';

export type TagOption = { id: string; label: string };

export type LogFormValues = {
  bedDate: string;
  bedClock: string;
  wakeDate: string;
  wakeClock: string;
  feeling: number | null;
  notes: string;
  tagIds: string[];
};

type Props = {
  id?: string;
  initial: LogFormValues;
  tags: TagOption[];
  timeZone: string;
  timeFormat: TimeFormat;
  /** C and L used to score: the entry's own for edits, current settings for new entries */
  params: SleepParams;
  /** Show the "which C and L" note */
  paramsNote: string;
  compact?: boolean;
};


export function LogForm({ id, initial, tags: initialTags, timeZone, timeFormat, params, paramsNote, compact }: Props) {
  const t = useTranslations('log');
  const tc = useTranslations('common');
  const locale = useLocale();
  const errorText = useErrorText();

  const [times, setTimes] = useState(() => normalizeNightInputs(initial, {}));
  const [feeling, setFeeling] = useState<number | null>(initial.feeling);
  const [tagIds, setTagIds] = useState<string[]>(initial.tagIds);
  const [tags, setTags] = useState<TagOption[]>(initialTags);
  const [newTag, setNewTag] = useState<string | null>(null);
  const [tagError, setTagError] = useState<string | null>(null);
  const [addingTag, startAddingTag] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const [state, action, pending] = useActionState<ActionState, FormData>(saveLog, {});
  const fe = state.fieldErrors ?? {};

  const update = (patch: Partial<NightInputs>) => setTimes((prev) => normalizeNightInputs(prev, patch));

  const night = resolveNight(times.bedDate, times.bedClock, times.wakeDate, times.wakeClock, timeZone);
  const valid = !Number.isNaN(night.bedAt.getTime()) && !Number.isNaN(night.wakeAt.getTime());
  const score = valid ? scoreNight(night.bedAt, night.wakeAt, params) : null;

  const toggleTag = (tagId: string) =>
    setTagIds((ids) => (ids.includes(tagId) ? ids.filter((x) => x !== tagId) : [...ids, tagId]));

  const addTag = () => {
    const name = newTag?.trim();
    if (!name) return;
    startAddingTag(async () => {
      const result = await createTag(name);
      if (result.tag) {
        const tag = { id: result.tag.id, label: result.tag.name ?? name };
        setTags((list) => [...list, tag]);
        setTagIds((ids) => [...ids, tag.id]);
        setNewTag(null);
        setTagError(null);
      } else {
        setTagError(result.error ?? 'generic');
      }
    });
  };

  const remove = () =>
    startDeleting(async () => {
      const fd = new FormData();
      fd.set('id', id!);
      fd.set('locale', locale);
      fd.set('redirect', '1');
      await deleteLog(fd);
    });

  const prefix = id ?? 'new';

  return (
    <form action={action} className="@container space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {id && <input type="hidden" name="id" value={id} />}
      {valid && <input type="hidden" name="bedAt" value={night.bedAt.toISOString()} />}
      {valid && <input type="hidden" name="wakeAt" value={night.wakeAt.toISOString()} />}
      {tagIds.map((tagId) => (
        <input key={tagId} type="hidden" name="tagIds" value={tagId} />
      ))}

      <div className="grid gap-6 @lg:grid-cols-2">
        <fieldset className="space-y-3">
          <legend className="mb-2 text-lg font-bold uppercase">{t('bed')}</legend>
          <div>
            <Label htmlFor={`${prefix}-bed-date`}>{t('bedDate')}</Label>
            <DatePicker
              id={`${prefix}-bed-date`}
              value={times.bedDate}
              required
              onChange={(e) => e.target.value && update({ bedDate: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`${prefix}-bed-time`}>{t('bedTime')}</Label>
            <TimePicker
              id={`${prefix}-bed-time`}
              label={t('bedTime')}
              value={times.bedClock}
              onChange={(v) => update({ bedClock: v })}
              timeFormat={timeFormat}
            />
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-lg font-bold uppercase">{t('wake')}</legend>
          <div>
            <Label htmlFor={`${prefix}-wake-date`}>{t('wakeDate')}</Label>
            <DatePicker
              id={`${prefix}-wake-date`}
              value={times.wakeDate}
              min={times.bedDate}
              required
              onChange={(e) => e.target.value && update({ wakeDate: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`${prefix}-wake-time`}>{t('wakeTime')}</Label>
            <TimePicker
              id={`${prefix}-wake-time`}
              label={t('wakeTime')}
              value={times.wakeClock}
              onChange={(v) => update({ wakeClock: v })}
              timeFormat={timeFormat}
            />
          </div>
          {times.moved && <p className="text-sm text-muted">{t('wakeMovedNextDay')}</p>}
        </fieldset>
      </div>
      <FieldError>{(fe.wakeAt || fe.bedAt) && errorText(fe.wakeAt ?? fe.bedAt)}</FieldError>

      {/* Live result */}
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-8 gap-y-3 border-3 border-line bg-paper px-4 py-3"
      >
        <span className="text-xs font-bold uppercase tracking-widest">{t('result')}</span>
        {score && (
          <>
            <span>
              <span className="text-sm text-muted">{t('asleep')} </span>
              <span className="font-mono text-lg font-bold tabular">{formatDuration(score.asleepMinutes, locale)}</span>
            </span>
            <span>
              <span className="text-sm text-muted">{t('cycles')} </span>
              <span className="font-mono text-lg font-bold tabular">{formatCycles(score.cycles, locale)}</span>
            </span>
            {score.cleanWake ? (
              <Stamp>{t('cleanWake')}</Stamp>
            ) : (
              <span className="border-2 border-dashed border-line px-2 py-0.5 text-xs font-bold uppercase">
                {t('midCycle')}
              </span>
            )}
          </>
        )}
      </div>

      <Rating
        name="feeling"
        value={feeling}
        onChange={setFeeling}
        label={t('feeling')}
        valueLabels={[1, 2, 3, 4, 5].map((n) => t(`feelings.${n as 1 | 2 | 3 | 4 | 5}`))}
      />

      <fieldset>
        <legend className="mb-2 text-xs font-bold uppercase tracking-wider">{t('tags')}</legend>
        <div className="flex flex-wrap items-center gap-2">
          {tags.map((tag) => (
            <TagChip key={tag.id} label={tag.label} selected={tagIds.includes(tag.id)} onToggle={() => toggleTag(tag.id)} />
          ))}
          {newTag === null ? (
            <button
              type="button"
              onClick={() => setNewTag('')}
              className="border-2 border-dashed border-line px-3 py-1.5 text-sm font-bold hover:bg-gray-1"
            >
              {t('newTag')}
            </button>
          ) : (
            <span className="flex items-center gap-2">
              <Input
                aria-label={t('newTagPlaceholder')}
                placeholder={t('newTagPlaceholder')}
                value={newTag}
                maxLength={40}
                autoFocus
                className="h-9 w-40"
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                  if (e.key === 'Escape') setNewTag(null);
                }}
              />
              <Button size="sm" onClick={addTag} disabled={addingTag || !newTag.trim()}>
                {t('addTag')}
              </Button>
            </span>
          )}
        </div>
        <FieldError>{tagError && errorText(tagError)}</FieldError>
      </fieldset>

      {!compact && (
        <div>
          <Label htmlFor={`${prefix}-notes`}>{t('notes')}</Label>
          <Textarea
            id={`${prefix}-notes`}
            name="notes"
            defaultValue={initial.notes}
            maxLength={1000}
            placeholder={t('notesPlaceholder')}
          />
          <FieldError>{fe.notes && errorText(fe.notes)}</FieldError>
        </div>
      )}

      <p className="text-sm text-muted">{paramsNote}</p>

      {state.error && (
        <p role="alert" className="border-3 border-line bg-ink px-3 py-2 font-bold text-ink-inverse">
          {errorText(state.error)}
        </p>
      )}

      <div className={cn('flex flex-wrap gap-3', id && 'justify-between')}>
        <Button type="submit" size="lg" disabled={pending || !valid}>
          {pending ? tc('saving') : t('save')}
        </Button>
        {id && (
          <Button variant="secondary" size="lg" onClick={() => setConfirmDelete(true)}>
            {tc('delete')}
          </Button>
        )}
      </div>

      {id && (
        <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t('deleteTitle')}>
          <p className="mb-6">{t('deleteBody', { date: times.bedDate })}</p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {tc('cancel')}
            </Button>
            <Button onClick={remove} disabled={deleting}>
              {tc('delete')}
            </Button>
          </div>
        </Dialog>
      )}
    </form>
  );
}

export function LogFormCard({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-2xl font-bold uppercase">{title}</h2>
      {intro && <p className="mt-1 mb-5 text-muted">{intro}</p>}
      {!intro && <div className="mb-5" />}
      {children}
    </Card>
  );
}
