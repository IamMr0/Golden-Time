'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useState, useTransition } from 'react';
import { changePassword, deleteAccount, updateSettings } from '@/actions/settings';
import { createTag, deleteTag, renameTag } from '@/actions/tags';
import type { ActionState } from '@/actions/types';
import type { UserSettings } from '@/db/schema';
import type { Theme } from '@/lib/cookies';
import { CYCLE_MAX, CYCLE_MIN, FALL_ASLEEP_MAX, FALL_ASLEEP_MIN } from '@/lib/sleep';
import { setTheme } from './theme-switch';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { FieldError, Input, Label, Select } from './ui/input';
import { useToast } from './ui/toast';
import { useErrorText } from './use-error-text';

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-2xl font-bold uppercase">{title}</h2>
      {intro && <p className="mt-1 text-muted">{intro}</p>}
      <div className="@container mt-5">{children}</div>
    </Card>
  );
}

function Success({ show, children }: { show?: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <p role="status" className="font-bold">
      ✓ {children}
    </p>
  );
}

export function PreferencesForm({
  settings,
  timeZones,
  justSaved,
}: {
  settings: Pick<UserSettings, 'cycleMinutes' | 'fallAsleepMinutes' | 'timezone' | 'locale' | 'theme' | 'timeFormat'>;
  timeZones: string[];
  justSaved: boolean;
}) {
  const t = useTranslations('settings');
  const tn = useTranslations('nav');
  const tl = useTranslations('languages');
  const tc = useTranslations('common');
  const locale = useLocale();
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSettings, justSaved ? { ok: true } : {});
  const fe = state.fieldErrors ?? {};

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Apply the theme right away; the action also saves it and sets the cookie.
        const theme = new FormData(e.currentTarget).get('theme') as Theme;
        setTheme(theme, false);
      }}
      className="space-y-6"
    >
      <input type="hidden" name="currentLocale" value={locale} />

      <Section title={t('sleep')} intro={t('sleepIntro')}>
        <div className="grid gap-5 @md:grid-cols-2">
          <div>
            <Label htmlFor="cycleMinutes">{t('cycleLength')}</Label>
            <Input id="cycleMinutes" name="cycleMinutes" type="number" mono min={CYCLE_MIN} max={CYCLE_MAX} step={1} defaultValue={settings.cycleMinutes} required />
            <FieldError>{fe.cycleMinutes && errorText(fe.cycleMinutes)}</FieldError>
          </div>
          <div>
            <Label htmlFor="fallAsleepMinutes">{t('fallAsleep')}</Label>
            <Input id="fallAsleepMinutes" name="fallAsleepMinutes" type="number" mono min={FALL_ASLEEP_MIN} max={FALL_ASLEEP_MAX} step={1} defaultValue={settings.fallAsleepMinutes} required />
            <FieldError>{fe.fallAsleepMinutes && errorText(fe.fallAsleepMinutes)}</FieldError>
          </div>
        </div>
      </Section>

      <Section title={t('region')}>
        <div className="grid gap-5 @md:grid-cols-2 @3xl:grid-cols-3">
          <div>
            <Label htmlFor="timezone">{t('timezone')}</Label>
            <Select id="timezone" name="timezone" defaultValue={settings.timezone}>
              {timeZones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replaceAll('_', ' ')}
                </option>
              ))}
            </Select>
            <FieldError>{fe.timezone && errorText(fe.timezone)}</FieldError>
          </div>
          <div>
            <Label htmlFor="locale">{t('language')}</Label>
            <Select id="locale" name="locale" defaultValue={settings.locale}>
              <option value="en">{tl('en')}</option>
              <option value="vi">{tl('vi')}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="timeFormat">{t('timeFormat')}</Label>
            <Select id="timeFormat" name="timeFormat" defaultValue={settings.timeFormat}>
              <option value="12h">{t('format12')}</option>
              <option value="24h">{t('format24')}</option>
            </Select>
          </div>
        </div>
      </Section>

      <Section title={t('appearance')}>
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wider">{t('theme')}</legend>
          <div className="flex flex-wrap gap-3">
            {(['system', 'light', 'dark'] as const).map((theme) => (
              <label key={theme} className="flex cursor-pointer items-center gap-2 border-3 border-line bg-surface px-4 py-2 font-bold has-checked:bg-ink has-checked:text-ink-inverse">
                <input type="radio" name="theme" value={theme} defaultChecked={settings.theme === theme} className="sr-only" />
                {tn(theme === 'system' ? 'themeSystem' : theme === 'light' ? 'themeLight' : 'themeDark')}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? tc('saving') : t('saveSettings')}
        </Button>
        <Success show={state.ok && !pending}>{tc('saved')}</Success>
        {state.error && <FieldError>{errorText(state.error)}</FieldError>}
      </div>
    </form>
  );
}

type TagRow = { id: string; label: string };

export function TagManager({ tags: initial }: { tags: TagRow[] }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tlog = useTranslations('log');
  const errorText = useErrorText();
  const toast = useToast();
  const [tags, setTags] = useState(initial);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [adding, setAdding] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<TagRow | null>(null);
  const [pending, startTransition] = useTransition();

  const saveRename = () => {
    if (!editing) return;
    const { id, value } = editing;
    startTransition(async () => {
      const result = await renameTag(id, value);
      if (result.tag) {
        setTags((list) => list.map((tag) => (tag.id === id ? { id, label: result.tag!.name ?? value } : tag)));
        setEditing(null);
        setError(null);
        toast(tc('saved'));
      } else setError(result.error ?? 'generic');
    });
  };

  const add = () =>
    startTransition(async () => {
      const result = await createTag(adding);
      if (result.tag) {
        setTags((list) => [...list, { id: result.tag!.id, label: result.tag!.name ?? adding }]);
        setAdding('');
        setError(null);
      } else setError(result.error ?? 'generic');
    });

  const remove = (tag: TagRow) =>
    startTransition(async () => {
      const result = await deleteTag(tag.id);
      if (!result.error) setTags((list) => list.filter((x) => x.id !== tag.id));
      else setError(result.error);
      setConfirm(null);
    });

  return (
    <Section title={t('tags')} intro={t('tagsIntro')}>
      {tags.length === 0 && <p className="text-muted">{t('noTags')}</p>}
      <ul className="divide-y-2 divide-line border-3 border-line">
        {tags.map((tag) => (
          <li key={tag.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            {editing?.id === tag.id ? (
              <>
                <Input
                  aria-label={t('rename')}
                  value={editing.value}
                  maxLength={40}
                  autoFocus
                  className="h-9 max-w-xs flex-1"
                  onChange={(e) => setEditing({ id: tag.id, value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      saveRename();
                    }
                    if (e.key === 'Escape') setEditing(null);
                  }}
                />
                <Button size="sm" onClick={saveRename} disabled={pending}>
                  {tc('save')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  {tc('cancel')}
                </Button>
              </>
            ) : (
              <>
                <span className="flex-1 font-bold">{tag.label}</span>
                <Button size="sm" variant="secondary" onClick={() => setEditing({ id: tag.id, value: tag.label })}>
                  {t('rename')}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setConfirm(tag)}>
                  {tc('delete')}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Input
          aria-label={tlog('newTagPlaceholder')}
          placeholder={tlog('newTagPlaceholder')}
          value={adding}
          maxLength={40}
          className="max-w-xs"
          onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (adding.trim()) add();
            }
          }}
        />
        <Button variant="secondary" onClick={add} disabled={pending || !adding.trim()}>
          {t('addTag')}
        </Button>
      </div>
      <FieldError>{error && errorText(error)}</FieldError>

      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} title={t('deleteTagTitle', { name: confirm?.label ?? '' })}>
        <p className="mb-6">{t('deleteTagBody')}</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            {tc('cancel')}
          </Button>
          <Button onClick={() => confirm && remove(confirm)} disabled={pending}>
            {tc('delete')}
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}

export function AccountForms({ email }: { email: string }) {
  const t = useTranslations('settings');
  const locale = useLocale();
  const errorText = useErrorText();
  const [pwState, pwAction, pwPending] = useActionState<ActionState, FormData>(changePassword, {});
  const [delState, delAction, delPending] = useActionState<ActionState, FormData>(deleteAccount, {});
  const pw = pwState.fieldErrors ?? {};
  const del = delState.fieldErrors ?? {};

  return (
    <Section title={t('account')} intro={t('signedInAs', { email })}>
      <form action={pwAction} className="space-y-4" key={pwState.ok ? 'done' : 'form'}>
        <input type="hidden" name="locale" value={locale} />
        <h3 className="text-lg font-bold uppercase">{t('changePassword')}</h3>
        <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3">
          <div>
            <Label htmlFor="currentPassword">{t('currentPassword')}</Label>
            <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
            <FieldError>{pw.currentPassword && errorText(pw.currentPassword)}</FieldError>
          </div>
          <div>
            <Label htmlFor="newPassword">{t('newPassword')}</Label>
            <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
            <FieldError>{pw.newPassword && errorText(pw.newPassword)}</FieldError>
          </div>
          <div>
            <Label htmlFor="confirmPassword">{t('confirmPassword')}</Label>
            <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
            <FieldError>{pw.confirmPassword && errorText(pw.confirmPassword)}</FieldError>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="secondary" disabled={pwPending}>
            {t('changePassword')}
          </Button>
          <Success show={pwState.ok}>{t('passwordChanged')}</Success>
        </div>
      </form>

      <form action={delAction} className="mt-8 space-y-4 border-t-3 border-line pt-6">
        <input type="hidden" name="locale" value={locale} />
        <h3 className="text-lg font-bold uppercase">{t('deleteAccount')}</h3>
        <p className="text-muted">{t('deleteAccountBody')}</p>
        <div className="max-w-md">
          <Label htmlFor="confirm">{t('deleteAccountConfirm', { email })}</Label>
          <Input id="confirm" name="confirm" autoComplete="off" required />
          <FieldError>{del.confirm && errorText(del.confirm)}</FieldError>
        </div>
        <Button type="submit" disabled={delPending}>
          {t('deleteAccountButton')}
        </Button>
      </form>
    </Section>
  );
}
