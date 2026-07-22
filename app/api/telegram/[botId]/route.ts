import { NextResponse } from "next/server"
import { and, eq, isNull, or } from "drizzle-orm"
import { db } from "@/lib/db"
import { bots, rules, events } from "@/lib/db/schema"
import { sendMessage, renderTemplate } from "@/lib/telegram"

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

type TelegramUser = { first_name?: string; username?: string }
type TelegramUpdate = {
  message?: {
    chat: { id: number; title?: string }
    text?: string
    from?: TelegramUser
    new_chat_members?: TelegramUser[]
  }
}

async function handleUpdate(bot: typeof bots.$inferSelect, update: TelegramUpdate) {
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

  // 2) Text message -> check keyword rules.
  if (msg.text) {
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
