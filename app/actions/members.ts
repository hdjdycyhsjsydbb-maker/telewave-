"use server"

import { and, desc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { members, bots, chats, events } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { banChatMember, unbanChatMember, muteChatMember, unmuteChatMember } from "@/lib/telegram"

async function getUserId() {
  return OWNER_ID
}

export type MemberRow = {
  id: number
  chatId: number
  tgUserId: number
  name: string | null
  username: string | null
  status: string
  messageCount: number
  lastSeen: string
}

// Members observed for a specific bound chat (by chats.id).
export async function getMembers(chatDbId: number): Promise<MemberRow[]> {
  const userId = await getUserId()
  const [chat] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.id, chatDbId), eq(chats.userId, userId)))
  if (!chat) return []

  const rows = await db
    .select()
    .from(members)
    .where(and(eq(members.userId, userId), eq(members.chatId, chat.chatId)))
    .orderBy(desc(members.lastSeen))

  return rows.map((m) => ({
    id: m.id,
    chatId: m.chatId,
    tgUserId: m.tgUserId,
    name: m.name,
    username: m.username,
    status: m.status,
    messageCount: m.messageCount,
    lastSeen: m.lastSeen.toISOString(),
  }))
}

// Resolve the bot token that manages a given member row.
async function resolveToken(userId: string, memberId: number) {
  const [m] = await db
    .select()
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.userId, userId)))
  if (!m) return { error: "成员不存在" as const }
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, m.botId), eq(bots.userId, userId)))
  if (!bot) return { error: "机器人不存在" as const }
  return { member: m, bot }
}

async function logEvent(userId: string, botId: number, chatId: number, detail: string) {
  await db.insert(events).values({ userId, botId, chatId, kind: "moderation", detail })
}

export async function banMember(memberId: number) {
  const userId = await getUserId()
  const r = await resolveToken(userId, memberId)
  if ("error" in r) return { ok: false as const, error: r.error }
  const res = await banChatMember(r.bot.token, r.member.chatId, r.member.tgUserId)
  if (!res.ok) return { ok: false as const, error: `移出失败：${res.error}` }
  await db.update(members).set({ status: "banned" }).where(eq(members.id, memberId))
  await logEvent(userId, r.bot.id, r.member.chatId, `移出成员 ${r.member.name || r.member.tgUserId}`)
  revalidatePath("/channels")
  return { ok: true as const }
}

export async function unbanMember(memberId: number) {
  const userId = await getUserId()
  const r = await resolveToken(userId, memberId)
  if ("error" in r) return { ok: false as const, error: r.error }
  const res = await unbanChatMember(r.bot.token, r.member.chatId, r.member.tgUserId)
  if (!res.ok) return { ok: false as const, error: `解封失败：${res.error}` }
  await db.update(members).set({ status: "active" }).where(eq(members.id, memberId))
  await logEvent(userId, r.bot.id, r.member.chatId, `解封成员 ${r.member.name || r.member.tgUserId}`)
  revalidatePath("/channels")
  return { ok: true as const }
}

export async function muteMember(memberId: number) {
  const userId = await getUserId()
  const r = await resolveToken(userId, memberId)
  if ("error" in r) return { ok: false as const, error: r.error }
  const res = await muteChatMember(r.bot.token, r.member.chatId, r.member.tgUserId)
  if (!res.ok) return { ok: false as const, error: `禁言失败：${res.error}` }
  await db.update(members).set({ status: "muted" }).where(eq(members.id, memberId))
  await logEvent(userId, r.bot.id, r.member.chatId, `禁言成员 ${r.member.name || r.member.tgUserId}`)
  revalidatePath("/channels")
  return { ok: true as const }
}

export async function unmuteMember(memberId: number) {
  const userId = await getUserId()
  const r = await resolveToken(userId, memberId)
  if ("error" in r) return { ok: false as const, error: r.error }
  const res = await unmuteChatMember(r.bot.token, r.member.chatId, r.member.tgUserId)
  if (!res.ok) return { ok: false as const, error: `解除禁言失败：${res.error}` }
  await db.update(members).set({ status: "active" }).where(eq(members.id, memberId))
  await logEvent(userId, r.bot.id, r.member.chatId, `解除禁言 ${r.member.name || r.member.tgUserId}`)
  revalidatePath("/channels")
  return { ok: true as const }
}
