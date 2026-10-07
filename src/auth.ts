import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { eq } from 'drizzle-orm';
import { authConfig } from './auth.config';
import { db } from './db';
import { users } from './db/schema';
import { verifyPassword } from './lib/password';
import { clearFailures, isRateLimited, recordFailure } from './lib/rate-limit';
import { loginSchema } from './lib/validation';

class RateLimitedError extends CredentialsSignin {
  code = 'rate_limited';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        if (isRateLimited(email)) throw new RateLimitedError();

        const [user] = await db
          .select({ id: users.id, email: users.email, name: users.name, passwordHash: users.passwordHash })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);

        // Always run a hash check so response time does not reveal whether the email exists.
        const ok = await verifyPassword(user?.passwordHash ?? null, password);
        if (!user || !ok) {
          recordFailure(email);
          return null;
        }
        clearFailures(email);
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});
