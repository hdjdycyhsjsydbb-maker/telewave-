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
  // JSON array of private Blob pathnames for attached images (0-10). Sent as a
  // single photo or an album when the scheduled post is delivered.
  imageUrls: text('imageUrls'),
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

// The AI "employee": a persona-driven agent that plans, generates, and posts.
export const agents = pgTable('agents', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  // Free-form persona / role description ("设定") that drives all generation.
  persona: text('persona').notNull(),
  tone: text('tone').notNull().default('专业友好'),
  // Comma-separated topic themes the agent should cover.
  topics: text('topics'),
  // Which content modes to rotate through: 'text' | 'text_image' | 'text_video' | 'image_video'.
  modes: text('modes').notNull().default('text,text_image'),
  // Posts per day the agent should aim for.
  postsPerDay: integer('postsPerDay').notNull().default(2),
  // Active window (hour of day, 0-23) during which posting is allowed.
  activeFrom: integer('activeFrom').notNull().default(9),
  activeTo: integer('activeTo').notNull().default(22),
  // Target chat to publish into.
  botId: integer('botId'),
  chatId: bigint('chatId', { mode: 'number' }),
  chatTitle: text('chatTitle'),
  // Full self-driving: plan -> generate -> publish with no approval.
  autopilot: boolean('autopilot').notNull().default(false),
  // When true, planning + caption + image generation reference the channel's
  // real captured/imported posts so output matches the existing style.
  useChannelStyle: boolean('useChannelStyle').notNull().default(true),
  // Max images to attach to an image post (AI picks 1..maxImages per post).
  maxImages: integer('maxImages').notNull().default(3),
  // Newline-separated promotional links the AI may occasionally weave into a
  // post's call-to-action. Empty = never add links.
  promoLinks: text('promoLinks'),
  // Percent of planned posts that should be promotional (0-100). The rest are
  // pure value/engagement content so the channel doesn't feel like spam.
  promoRatio: integer('promoRatio').notNull().default(25),
  language: text('language').notNull().default('��文'),
  lastRunAt: timestamp('lastRunAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// A single planned/generated post produced by the agent pipeline.
export const drafts = pgTable('drafts', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  agentId: integer('agentId').notNull(),
  topic: text('topic'),
  // Content classification: 'content' = pure value/engagement post (no promo),
  // 'promo' = soft promotional post that weaves in a call-to-action + link.
  kind: text('kind').notNull().default('content'),
  mode: text('mode').notNull().default('text'),
  content: text('content'),
  imageUrl: text('imageUrl'),
  // JSON array of blob pathnames when a post has multiple images (1-3).
  // imageUrl always mirrors the first entry for backward compatibility.
  imageUrls: text('imageUrls'),
  videoUrl: text('videoUrl'),
  // 'planned' | 'generating' | 'ready' | 'published' | 'failed'
  status: text('status').notNull().default('planned'),
  scheduledAt: timestamp('scheduledAt'),
  publishedAt: timestamp('publishedAt'),
  messageId: bigint('messageId', { mode: 'number' }),
  error: text('error'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Content the bot observes in a channel/group (channel_post + group messages).
// Used to analyze the channel's existing style and reverse-feed the AI agent.
// NOTE: the Bot API cannot fetch history, so this only holds content seen after
// the bot was added as admin.
export const channelPosts = pgTable('channel_posts', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  botId: integer('botId').notNull(),
  chatId: bigint('chatId', { mode: 'number' }).notNull(),
  chatTitle: text('chatTitle'),
  content: text('content').notNull(),
  messageId: bigint('messageId', { mode: 'number' }),
  source: text('source').notNull().default('channel_post'), // 'channel_post' | 'message'
  postedAt: timestamp('postedAt').notNull().defaultNow(),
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

// --- Workspace (Grok-style project folders + AI chat conversations) ---------

// A project folder that groups conversations by business line / topic.
export const workspaceProjects = pgTable('workspace_projects', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  // Optional per-project system prompt that steers every conversation inside it.
  instructions: text('instructions'),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// A single chat thread (like a Grok "conversation") inside a project.
export const workspaceConversations = pgTable('workspace_conversations', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  projectId: integer('projectId').notNull(),
  title: text('title').notNull().default('新对话'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// A message within a conversation.
export const workspaceMessages = pgTable('workspace_messages', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  conversationId: integer('conversationId').notNull(),
  role: text('role').notNull(), // 'user' | 'assistant'
  content: text('content').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Prepared character-card posts. Raw notes stay here; `content` is the
// Telegram-ready version written before the scheduled send.
export const cardPosts = pgTable('card_posts', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name'),
  rawText: text('rawText').notNull(),
  inviteLinks: text('inviteLinks').notNull(),
  content: text('content'),
  mediaPath: text('mediaPath'),
  mediaKind: text('mediaKind'),
  botId: integer('botId').notNull(),
  chatId: bigint('chatId', { mode: 'number' }).notNull(),
  chatTitle: text('chatTitle'),
  scheduledAt: timestamp('scheduledAt').notNull(),
  status: text('status').notNull().default('ready'), // ready | sending | sent | failed
  error: text('error'),
  messageId: bigint('messageId', { mode: 'number' }),
  sentAt: timestamp('sentAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const channelPrefs = pgTable('channel_prefs', {
  userId: text('userId').primaryKey(),
  inviteLinks: text('inviteLinks'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Project-level knowledge documents (imported md/zip). These are automatically
// used as background context for every conversation inside the project —
// mirroring Grok's per-project files.
export const workspaceDocuments = pgTable('workspace_documents', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  projectId: integer('projectId').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})
