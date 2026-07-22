import { NextResponse } from "next/server"
import { and, eq, isNull, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { bots, rules, events, members, channelPosts } from "@/lib/db/schema"
import { sendMessage, renderTemplate } from "@/lib/telegram"

// Store a piece of observed channel/group content for later AI analysis.
async function recordContent(
  bot: typeof bots.$inferSelect,
  chat: { id: number; title?: string },
  text: string,
  messageId: number | undefined,
  source: "channel_post" | "message",
) {
  const trimmed = text.trim()
  // Skip commands and trivially short messages — they add noise to analysis.
  if (trimmed.length < 8 || trimmed.startsWith("/")) return
  await db.insert(channelPosts).values({
    userId: bot.userId,
    botId: bot.id,
    chatId: chat.id,
    chatTitle: chat.title ?? null,
    content: trimmed.slice(0, 4000),
    messageId: messageId ?? null,
    source,
  })
}

// Upsert an observed member (seen via join or message) into the members table.
async function recordMember(
  bot: typeof bots.$inferSelect,
  chatId: number,
  user: TelegramUser | undefined,
  bumpMessage: boolean,
) {
  if (!user?.id || user.is_bot) return
  const name = user.first_name ?? null
  const username = user.username ?? null
  await db
    .insert(members)
    .values({
      userId: bot.userId,
      botId: bot.id,
      chatId,
      tgUserId: user.id,
      name,
      username,
      messageCount: bumpMessage ? 1 : 0,
    })
    .onConflictDoUpdate({
      target: [members.userId, members.chatId, members.tgUserId],
      set: {
        name,
        username,
        lastSeen: new Date(),
        ...(bumpMessage ? { messageCount: sql`${members.messageCount} + 1` } : {}),
      },
    })
}

// Telegram sends POST updates here. The path carries our bot row id, and the
// secret token header verifies the request truly came from Telegram.
export async function POST(req: Request, { params }: { params: Promise<{ botId: string }> }) {
  const { botId } = await params
  const id = Number(botId)
  if (!id) return NextResponse.json({ ok: true })

  const [bot] = await db.select().from(bots).where(eq(bots.id, id))
  if (!bot) return NextResponse.json({ ok: true })

  const secret = req.headers.get("x-telegram-bot-api-secret-token")
  if (secret !== bot.webhookSecret) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const update = (await req.json().catch(() => null)) as TelegramUpdate | null
  if (!update) return NextResponse.json({ ok: true })

  try {
    await handleUpdate(bot, update)
  } catch (err) {
    await db.insert(events).values({
      userId: bot.userId,
      botId: bot.id,
      kind: "error",
      detail: err instanceof Error ? err.message : "webhook 处理异常",
    })
  }

  return NextResponse.json({ ok: true })
}

type TelegramUser = { id?: number; first_name?: string; username?: string; is_bot?: boolean }
type TelegramMessage = {
  message_id?: number
  chat: { id: number; title?: string }
  text?: string
  caption?: string
  from?: TelegramUser
  new_chat_members?: TelegramUser[]
}
type TelegramUpdate = {
  message?: TelegramMessage
  // Channels deliver posts as `channel_post` (and edits as `edited_channel_post`).
  channel_post?: TelegramMessage
}

async function handleUpdate(bot: typeof bots.$inferSelect, update: TelegramUpdate) {
  // Channel posts: the account owner publishes to the channel; capture the
  // content so the AI agent can learn the channel's existing style.
  if (update.channel_post) {
    const cp = update.channel_post
    const body = cp.text ?? cp.caption
    if (body) await recordContent(bot, cp.chat, body, cp.message_id, "channel_post")
    return
  }

  const msg = update.message
  if (!msg) return
  const chatId = msg.chat.id

  // 1) New members joined -> fire matching welcome rules.
  if (msg.new_chat_members && msg.new_chat_members.length > 0) {
    const welcomeRules = await db
      .select()
      .from(rules)
      .where(
        and(
          eq(rules.userId, bot.userId),
          eq(rules.botId, bot.id),
          eq(rules.kind, "welcome"),
          eq(rules.enabled, true),
          or(isNull(rules.chatId), eq(rules.chatId, chatId)),
        ),
      )

    for (const member of msg.new_chat_members) {
      await recordMember(bot, chatId, member, false)
      for (const rule of welcomeRules) {
        const text = renderTemplate(rule.reply, {
          name: member.first_name,
          username: member.username,
          title: msg.chat.title,
        })
        await sendMessage(bot.token, chatId, text)
        await db.update(rules).set({ triggerCount: rule.triggerCount + 1 }).where(eq(rules.id, rule.id))
        await db.insert(events).values({
          userId: bot.userId,
          botId: bot.id,
          chatId,
          ruleId: rule.id,
          kind: "welcome",
          detail: `欢迎 ${member.first_name || "新成员"}`,
        })
      }
    }
    return
  }

  // 2) Text message -> record sender + content + check keyword rules.
  if (msg.text) {
    await recordMember(bot, chatId, msg.from, true)
    await recordContent(bot, msg.chat, msg.text, msg.message_id, "message")
    const lower = msg.text.toLowerCase()
    const keywordRules = await db
      .select()
      .from(rules)
      .where(
        and(
          eq(rules.userId, bot.userId),
          eq(rules.botId, bot.id),
          eq(rules.kind, "keyword"),
          eq(rules.enabled, true),
          or(isNull(rules.chatId), eq(rules.chatId, chatId)),
        ),
      )

    for (const rule of keywordRules) {
      if (!rule.keyword) continue
      const kw = rule.keyword.toLowerCase()
      const hit = rule.matchType === "exact" ? lower === kw : lower.includes(kw)
      if (!hit) continue

      const text = renderTemplate(rule.reply, {
        name: msg.from?.first_name,
        username: msg.from?.username,
        title: msg.chat.title,
      })
      await sendMessage(bot.token, chatId, text)
      await db.update(rules).set({ triggerCount: rule.triggerCount + 1 }).where(eq(rules.id, rule.id))
      await db.insert(events).values({
        userId: bot.userId,
        botId: bot.id,
        chatId,
        ruleId: rule.id,
        kind: "keyword",
        detail: `关键词「${rule.keyword}」触发`,
      })
      break // only fire the first matching keyword rule
    }
  }
}
