'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useSyncExternalStore } from 'react';
import { login, register } from '@/actions/auth';
import type { ActionState } from '@/actions/types';
import { Button } from './ui/button';
import { FieldError, Input, Label } from './ui/input';
import { useErrorText } from './use-error-text';

const noop = () => () => {};

function useBrowserTimeZone(): string {
  return useSyncExternalStore(
    noop,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
    () => '',
  );
}

export function LoginForm({ next }: { next: string | null }) {
  const t = useTranslations('auth');
  const locale = useLocale();
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<ActionState, FormData>(login, {});

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <Label htmlFor="email">{t('email')}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <Label htmlFor="password">{t('password')}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error && (
        <p role="alert" className="border-3 border-line bg-ink px-3 py-2 font-bold text-ink-inverse">
          {errorText(state.error)}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {t('submitLogin')}
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const errorText = useErrorText();
  const timezone = useBrowserTimeZone();
  const [state, action, pending] = useActionState<ActionState, FormData>(register, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="timezone" value={timezone} />
      <div>
        <Label htmlFor="name">{t('name')}</Label>
        <Input id="name" name="name" autoComplete="name" maxLength={80} />
        <FieldError>{fe.name && errorText(fe.name)}</FieldError>
      </div>
      <div>
        <Label htmlFor="email">{t('email')}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(fe.email)}
          aria-describedby={fe.email ? 'email-error' : undefined}
        />
        <FieldError id="email-error">{fe.email && errorText(fe.email)}</FieldError>
      </div>
      <div>
        <Label htmlFor="password">{t('password')}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-invalid={Boolean(fe.password)}
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="mt-1.5 text-sm text-muted">
          {t('passwordHint')}
        </p>
        <FieldError>{fe.password && errorText(fe.password)}</FieldError>
      </div>
      {state.error && (
        <p role="alert" className="border-3 border-line bg-ink px-3 py-2 font-bold text-ink-inverse">
          {errorText(state.error)}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {t('submitRegister')}
      </Button>
    </form>
  );
}
