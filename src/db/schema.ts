import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    name: text('name'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('users_email_idx').on(t.email),
    check('email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);

export const userSettings = pgTable(
  'user_settings',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    cycleMinutes: smallint('cycle_minutes').notNull().default(90),
    fallAsleepMinutes: smallint('fall_asleep_minutes').notNull().default(15),
    timezone: text('timezone').notNull().default('Asia/Ho_Chi_Minh'),
    locale: text('locale', { enum: ['en', 'vi'] }).notNull().default('en'),
    theme: text('theme', { enum: ['system', 'light', 'dark'] }).notNull().default('system'),
    timeFormat: text('time_format', { enum: ['12h', '24h'] }).notNull().default('24h'),
  },
  (t) => [
    check('cycle_range', sql`${t.cycleMinutes} between 60 and 120`),
    check('fall_asleep_range', sql`${t.fallAsleepMinutes} between 0 and 60`),
    check('locale_values', sql`${t.locale} in ('en', 'vi')`),
    check('theme_values', sql`${t.theme} in ('system', 'light', 'dark')`),
    check('time_format_values', sql`${t.timeFormat} in ('12h', '24h')`),
  ],
);

export const sleepLogs = pgTable(
  'sleep_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bedAt: timestamp('bed_at', { withTimezone: true }).notNull(),
    wakeAt: timestamp('wake_at', { withTimezone: true }).notNull(),
    cycleMinutes: smallint('cycle_minutes').notNull(),
    fallAsleepMinutes: smallint('fall_asleep_minutes').notNull(),
    feeling: smallint('feeling'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('sleep_logs_user_bed_idx').on(t.userId, t.bedAt.desc()),
    check('wake_after_bed', sql`${t.wakeAt} > ${t.bedAt}`),
    check('max_16h', sql`${t.wakeAt} - ${t.bedAt} <= interval '16 hours'`),
    check('feeling_range', sql`${t.feeling} between 1 and 5`),
    check('notes_length', sql`char_length(${t.notes}) <= 1000`),
  ],
);

export const BUILT_IN_TAG_KEYS = ['coffee', 'alcohol', 'exercise', 'late_screen', 'nap', 'stress'] as const;
export type BuiltInTagKey = (typeof BUILT_IN_TAG_KEYS)[number];

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Built-in tag key, translated in the UI */
    key: text('key'),
    /** Custom tag name, shown as typed */
    name: text('name'),
  },
  (t) => [
    check('key_xor_name', sql`(${t.key} is null) <> (${t.name} is null)`),
    uniqueIndex('tags_user_key_idx').on(t.userId, t.key),
    uniqueIndex('tags_user_name_idx').on(t.userId, sql`lower(${t.name})`),
  ],
);

export const sleepLogTags = pgTable(
  'sleep_log_tags',
  {
    logId: uuid('log_id')
      .notNull()
      .references(() => sleepLogs.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.logId, t.tagId] }), index('sleep_log_tags_tag_idx').on(t.tagId)],
);

export type User = typeof users.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
export type SleepLog = typeof sleepLogs.$inferSelect;
export type Tag = typeof tags.$inferSelect;
