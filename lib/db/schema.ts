import {
  pgTable,
  text,
  timestamp,
  boolean,
  serial,
  bigint,
  integer,
} from 'drizzle-orm/pg-core'

// --- Better Auth required tables -------------------------------------------
// Column names are camelCase to match Better Auth's defaults. Do not rename.

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// --- App tables ------------------------------------------------------------
// Every table carries a plain `userId` column so all queries can be scoped per
// user (there is no RLS on Neon). No foreign keys by default.

// A Telegram bot connected by the user (identified by its BotFather token).
export const bots = pgTable('bots', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  token: text('token').notNull(),
  // Telegram bot identity (filled from getMe)
  botId: bigint('botId', { mode: 'number' }),
  username: text('username'),
  displayName: text('displayName'),
  // Secret token used to verify incoming webhook calls from Telegram.
  webhookSecret: text('webhookSecret').notNull(),
  webhookActive: boolean('webhookActive').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// A channel or group the bot has been added to.
export const chats = pgTable('chats', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId').notNull(), // references bots.id (no FK by design)
  // Telegram chat id (can be negative for groups/channels, hence bigint)
  chatId: bigint('chatId', { mode: 'number' }).notNull(),
  type: text('type').notNull(), // 'channel' | 'group' | 'supergroup'
  title: text('title'),
  username: text('username'),
  memberCount: integer('memberCount').default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Automation rules: welcome messages and keyword auto-replies.
export const rules = pgTable('rules', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId').notNull(),
  // null chatId = applies to all chats of this bot
  chatId: bigint('chatId', { mode: 'number' }),
  kind: text('kind').notNull(), // 'welcome' | 'keyword'
  // For keyword rules: the trigger word/phrase. Null for welcome rules.
  keyword: text('keyword'),
  matchType: text('matchType').default('contains'), // 'contains' | 'exact'
  reply: text('reply').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  triggerCount: integer('triggerCount').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Scheduled / published posts sent to a channel or group.
export const posts = pgTable('posts', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId').notNull(),
  chatId: bigint('chatId', { mode: 'number' }).notNull(),
  chatTitle: text('chatTitle'),
  content: text('content').notNull(),
  // When to publish. Null means "send immediately".
  scheduledAt: timestamp('scheduledAt'),
  status: text('status').notNull().default('scheduled'), // 'scheduled' | 'sent' | 'failed'
  sentAt: timestamp('sentAt'),
  messageId: bigint('messageId', { mode: 'number' }),
  views: integer('views').default(0),
  error: text('error'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Members observed by the bot (via new-member joins or messages). The Bot API
// cannot enumerate all members, so this table only holds members the bot has seen.
export const members = pgTable('members', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId').notNull(),
  chatId: bigint('chatId', { mode: 'number' }).notNull(),
  tgUserId: bigint('tgUserId', { mode: 'number' }).notNull(),
  name: text('name'),
  username: text('username'),
  status: text('status').notNull().default('active'), // 'active' | 'muted' | 'banned'
  messageCount: integer('messageCount').notNull().default(0),
  lastSeen: timestamp('lastSeen').notNull().defaultNow(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Log of automation events (welcome sent, keyword matched) for the activity feed.
export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId'),
  chatId: bigint('chatId', { mode: 'number' }),
  ruleId: integer('ruleId'),
  kind: text('kind').notNull(), // 'welcome' | 'keyword' | 'error'
  detail: text('detail'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Reusable content templates for the evergreen content pool.
export const templates = pgTable('templates', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('其他'),
  usedCount: integer('usedCount').notNull().default(0),
  lastUsedAt: timestamp('lastUsedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})
