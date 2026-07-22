"use server"

import { and, desc, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { bots, chats, events } from "@/lib/db/schema"
import { getMe, getChat, getChatMemberCount, setWebhook, deleteWebhook } from "@/lib/telegram"

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error("Unauthorized")
  return session.user.id
}

function baseUrl() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return process.env.V0_RUNTIME_URL || ""
}

export async function getBots() {
  const userId = await getUserId()
  return db.select().from(bots).where(eq(bots.userId, userId)).orderBy(desc(bots.createdAt))
}

export async function getChatsForUser() {
  const userId = await getUserId()
  return db.select().from(chats).where(eq(chats.userId, userId)).orderBy(desc(chats.createdAt))
}

/** Validate a bot token via getMe, then persist it and register a webhook. */
export async function addBot(formData: FormData) {
  const userId = await getUserId()
  const name = String(formData.get("name") || "").trim()
  const token = String(formData.get("token") || "").trim()

  if (!token) return { ok: false as const, error: "请填写 Bot Token" }

  const me = await getMe(token)
  if (!me.ok) return { ok: false as const, error: `Token 无效：${me.error}` }

  const webhookSecret = randomBytes(16).toString("hex")

  const [row] = await db
    .insert(bots)
    .values({
      userId,
      token,
      botId: me.result.id,
      username: me.result.username,
      displayName: name || me.result.first_name,
      webhookSecret,
      webhookActive: false,
    })
    .returning()

  // Register webhook so the bot can respond to group messages in real time.
  const url = baseUrl()
  let webhookActive = false
  if (url) {
    const hook = await setWebhook(token, `${url}/api/telegram/${row.id}`, webhookSecret)
    webhookActive = hook.ok
    if (hook.ok) {
      await db.update(bots).set({ webhookActive: true }).where(eq(bots.id, row.id))
    }
  }

  await db.insert(events).values({
    userId,
    botId: row.id,
    kind: "bot_added",
    detail: `添加机器人 @${me.result.username}`,
  })

  revalidatePath("/channels")
  return { ok: true as const, username: me.result.username, webhookActive }
}

export async function removeBot(botId: number) {
  const userId = await getUserId()
  const [row] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId)))
  if (!row) return { ok: false as const, error: "机器人不存在" }

  await deleteWebhook(row.token)
  await db.delete(chats).where(and(eq(chats.botId, botId), eq(chats.userId, userId)))
  await db.delete(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId)))

  revalidatePath("/channels")
  return { ok: true as const }
}

/**
 * Bind a channel/group by its @username or numeric id. The bot must already be
 * an admin/member of that chat, otherwise Telegram returns an error.
 */
export async function addChat(formData: FormData) {
  const userId = await getUserId()
  const botId = Number(formData.get("botId"))
  const rawChatId = String(formData.get("chatId") || "").trim()

  if (!botId) return { ok: false as const, error: "请选择一个机器人" }
  if (!rawChatId) return { ok: false as const, error: "请填写频道/群的 @用户名 或 ID" }

  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId)))
  if (!bot) return { ok: false as const, error: "机器人不存在" }

  const normalized = rawChatId.startsWith("@") || rawChatId.startsWith("-") ? rawChatId : `@${rawChatId}`

  const chat = await getChat(bot.token, normalized)
  if (!chat.ok) {
    return {
      ok: false as const,
      error: `无法读取该会话：${chat.error}。请确认机器人已被加入并设为管理员。`,
    }
  }

  const countRes = await getChatMemberCount(bot.token, chat.result.id)
  const memberCount = countRes.ok ? countRes.result : 0

  const existing = await db
    .select()
    .from(chats)
    .where(and(eq(chats.userId, userId), eq(chats.chatId, chat.result.id)))
  if (existing.length > 0) {
    return { ok: false as const, error: "该频道/群已绑定" }
  }

  await db.insert(chats).values({
    userId,
    botId,
    chatId: chat.result.id,
    title: chat.result.title || chat.result.username || "未命名会话",
    type: chat.result.type === "channel" ? "channel" : "group",
    username: chat.result.username,
    memberCount,
  })

  revalidatePath("/channels")
  revalidatePath("/automation")
  return { ok: true as const, title: chat.result.title }
}

export async function removeChat(chatRowId: number) {
  const userId = await getUserId()
  await db.delete(chats).where(and(eq(chats.id, chatRowId), eq(chats.userId, userId)))
  revalidatePath("/channels")
  revalidatePath("/automation")
  return { ok: true as const }
}
