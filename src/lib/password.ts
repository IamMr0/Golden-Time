import { hash, verify } from '@node-rs/argon2';

// Argon2id with the OWASP-recommended baseline (19 MiB, 2 iterations).
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

// A real hash of a random string, verified when the user does not exist.
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$6j2UbiVT1NZClQGqwiFZPg$zzus88T7DG4hlpyaueZ+wBdrHC5+S/AA8LBOWIVYyUM';

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string | null, password: string): Promise<boolean> {
  try {
    const ok = await verify(passwordHash ?? DUMMY_HASH, password);
    return passwordHash !== null && ok;
  } catch {
    return false;
  }
}
