// Seed users, so the app has something to show from day one.
// - demo@goldentime.local / goldentime: English, 12h, 60 nights of varied logs
// - test@goldentime.local / test12345: Vietnamese, 24h, no logs (a fresh account)
// Run with `npm run db:seed`; safe to re-run (both users are recreated).
import './load-env';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../lib/password';
import { addMinutes, fromZonedDateTime, shiftDate, zonedDate } from '../lib/sleep';
import { db } from './index';
import { BUILT_IN_TAG_KEYS, sleepLogTags, sleepLogs, tags, userSettings, users } from './schema';

const DEMO_EMAIL = 'demo@goldentime.local';
const DEMO_PASSWORD = 'goldentime';
const TEST_EMAIL = 'test@goldentime.local';
const TEST_PASSWORD = 'test12345';
const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const NIGHTS = 60;
const C = 90;
const L = 15;

// Deterministic PRNG so every seed produces the same data.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261007);
const between = (min: number, max: number) => Math.round(min + rand() * (max - min));
const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
const clamp = (v: number) => Math.min(5, Math.max(1, Math.round(v)));

/** Deletes and recreates a user with settings; the caller adds tags. */
async function createUser(
  email: string,
  password: string,
  name: string,
  settings: { locale: 'en' | 'vi'; timeFormat: '12h' | '24h' },
): Promise<string> {
  await db.delete(users).where(eq(users.email, email)); // cascades to settings, logs and tags
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword(password), name })
    .returning({ id: users.id });
  await db.insert(userSettings).values({
    userId: user.id,
    cycleMinutes: C,
    fallAsleepMinutes: L,
    timezone: TIME_ZONE,
    theme: 'system',
    ...settings,
  });
  return user.id;
}

async function main() {
  console.log(`Seeding ${TEST_EMAIL} …`);
  const testUserId = await createUser(TEST_EMAIL, TEST_PASSWORD, 'Test', { locale: 'vi', timeFormat: '24h' });
  await db.insert(tags).values(BUILT_IN_TAG_KEYS.map((key) => ({ userId: testUserId, key })));

  console.log(`Seeding ${DEMO_EMAIL} …`);
  const user = { id: await createUser(DEMO_EMAIL, DEMO_PASSWORD, 'Demo', { locale: 'en', timeFormat: '12h' }) };
  const tagRows = await db
    .insert(tags)
    .values([
      ...BUILT_IN_TAG_KEYS.map((key) => ({ userId: user.id, key })),
      { userId: user.id, name: 'Reading' },
    ])
    .returning({ id: tags.id, key: tags.key, name: tags.name });
  const tagId = (k: string) => tagRows.find((t) => t.key === k || t.name === k)!.id;

  const today = zonedDate(new Date(), TIME_ZONE);
  let logCount = 0;

  for (let i = NIGHTS; i >= 1; i--) {
    if (rand() < 0.12) continue; // some nights were never logged

    const eveningDate = shiftDate(today, -i);
    const weekend = [5, 6].includes(new Date(`${eveningDate}T12:00:00Z`).getUTCDay());
    // Bedtime around 23:00, later on weekends.
    const bedOffset = between(-45, 60) + (weekend ? between(30, 90) : 0);
    const bedAt = addMinutes(fromZonedDateTime(eveningDate, '23:00', TIME_ZONE), bedOffset);

    const cycles = pick(weekend ? [5, 5, 6, 6, 4] : [4, 4, 5, 5, 5, 3]);
    const clean = rand() < 0.55;
    // Clean wakes land within 10 min of a boundary; mid-cycle wakes 25–55 min off.
    const offset = clean ? between(-10, 10) : pick([-1, 1]) * between(25, 55);
    const wakeAt = addMinutes(bedAt, L + cycles * C + offset);
    if (wakeAt.getTime() > Date.now()) continue; // never log a night that hasn't ended yet

    const nightTags: string[] = [];
    if (rand() < 0.3) nightTags.push(tagId('coffee'));
    if (rand() < 0.15) nightTags.push(tagId('alcohol'));
    if (rand() < 0.35) nightTags.push(tagId('exercise'));
    if (rand() < 0.4) nightTags.push(tagId('late_screen'));
    if (rand() < 0.1) nightTags.push(tagId('nap'));
    if (rand() < 0.2) nightTags.push(tagId('stress'));
    if (rand() < 0.25) nightTags.push(tagId('Reading'));

    // Feeling: better after clean wakes and longer nights, worse with alcohol and stress.
    let feeling = (clean ? 3.8 : 2.4) + (cycles - 4.5) * 0.4 + (rand() - 0.5);
    if (nightTags.includes(tagId('alcohol'))) feeling -= 0.8;
    if (nightTags.includes(tagId('stress'))) feeling -= 0.5;
    if (nightTags.includes(tagId('exercise'))) feeling += 0.3;

    const [log] = await db
      .insert(sleepLogs)
      .values({
        userId: user.id,
        bedAt,
        wakeAt,
        cycleMinutes: C,
        fallAsleepMinutes: L,
        feeling: rand() < 0.08 ? null : clamp(feeling),
        notes: rand() < 0.15 ? pick(['Woke up once around 3.', 'Hard to fall asleep.', 'Felt great.', 'Noisy street.']) : null,
      })
      .returning({ id: sleepLogs.id });
    if (nightTags.length) await db.insert(sleepLogTags).values(nightTags.map((t) => ({ logId: log.id, tagId: t })));
    logCount++;
  }

  console.log(`Done: ${logCount} nights.`);
  console.log(`Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD} (sample data)`);
  console.log(`         or ${TEST_EMAIL} / ${TEST_PASSWORD} (empty, Vietnamese)`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
