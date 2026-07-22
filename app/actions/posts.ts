"use server"

import { and, asc, desc, eq, isNotNull, lte } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { bots, posts, events } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { sendMessage } from "@/lib/telegram"

async function getUserId() {
  return OWNER_ID
}

export async function getPosts() {
  const userId = await getUserId()
  return db.select().from(posts).where(eq(posts.userId, userId)).orderBy(desc(posts.createdAt))
}

async function tokenForBot(userId: string, botId: number) {
  const [bot] = await db
    .select()
    .from(bots)
    .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
    .limit(1)
  return bot?.token ?? null
}

// Actually delivers one post row via Telegram and updates its status.
async function deliver(userId: string, post: typeof posts.$inferSelect) {
  const token = await tokenForBot(userId, post.botId)
  if (!token) {
    await db.update(posts).set({ status: "failed", error: "找不到对应机器人" }).where(eq(posts.id, post.id))
    return { ok: false, error: "找不到对应机器人" }
  }
  const res = await sendMessage(token, post.chatId, post.content)
  if (res.ok) {
    await db
      .update(posts)
      .set({ status: "sent", sentAt: new Date(), messageId: res.result.message_id, error: null })
      .where(eq(posts.id, post.id))
    await db.insert(events).values({
      userId,
      botId: post.botId,
      chatId: post.chatId,
      kind: "publish",
      detail: `已发布到 ${post.chatTitle ?? post.chatId}`,
    })
    return { ok: true }
  }
  await db.update(posts).set({ status: "failed", error: res.error }).where(eq(posts.id, post.id))
  await db.insert(events).values({
    userId,
    botId: post.botId,
    chatId: post.chatId,
    kind: "error",
    detail: `发布失败：${res.error}`,
  })
  return { ok: false, error: res.error }
}

export async function createPost(input: {
  botId: number
  chatId: number
  chatTitle?: string
  content: string
  scheduledAt?: string | null // ISO string; null = send now
}) {
  const userId = await getUserId()
  const content = input.content?.trim()
  if (!content) return { ok: false as const, error: "内容不能为空" }

  const sendNow = !input.scheduledAt
  const [row] = await db
    .insert(posts)
    .values({
      userId,
      botId: input.botId,
      chatId: input.chatId,
      chatTitle: input.chatTitle,
      content,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      status: sendNow ? "sending" : "scheduled",
    })
    .returning()

  if (sendNow) {
    const res = await deliver(userId, row)
    revalidatePath("/calendar")
    revalidatePath("/")
    if (!res.ok) return { ok: false as const, error: res.error }
    return { ok: true as const, sent: true }
  }

  revalidatePath("/calendar")
  return { ok: true as const, sent: false }
}

export async function publishNow(postId: number) {
  const userId = await getUserId()
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, userId)))
    .limit(1)
  if (!row) return { ok: false as const, error: "找不到该内容" }
  const res = await deliver(userId, row)
  revalidatePath("/calendar")
  revalidatePath("/")
  return res.ok ? { ok: true as const } : { ok: false as const, error: res.error }
}

export async function deletePost(postId: number) {
  const userId = await getUserId()
  await db.delete(posts).where(and(eq(posts.id, postId), eq(posts.userId, userId)))
  revalidatePath("/calendar")
  return { ok: true as const }
}

// Called by the cron route. Sends every scheduled post whose time has arrived.
export async function sendDuePosts() {
  const due = await db
    .select()
    .from(posts)
    .where(and(eq(posts.status, "scheduled"), isNotNull(posts.scheduledAt), lte(posts.scheduledAt, new Date())))
    .orderBy(asc(posts.scheduledAt))
    .limit(25)

  let sent = 0
  for (const post of due) {
    const res = await deliver(post.userId, post)
    if (res.ok) sent++
  }
  return { processed: due.length, sent }
}
