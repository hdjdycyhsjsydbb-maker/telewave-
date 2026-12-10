"use server"

import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { bots, cardPosts, chats, posts } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import type { SetupStatus } from "@/lib/setup-status"

export async function getSetup(): Promise<SetupStatus> {
  const userId = OWNER_ID
  const [botRows, chatRows, postRows, cardRows] = await Promise.all([
    db.select({ id: bots.id }).from(bots).where(eq(bots.userId, userId)).limit(1),
    db.select({ id: chats.id }).from(chats).where(eq(chats.userId, userId)).limit(1),
    db.select({ id: posts.id }).from(posts).where(eq(posts.userId, userId)).limit(1),
    db.select({ id: cardPosts.id }).from(cardPosts).where(eq(cardPosts.userId, userId)).limit(1),
  ])

  const hasBot = botRows.length > 0
  const hasChat = chatRows.length > 0
  const hasPost = postRows.length > 0 || cardRows.length > 0
  const ready = hasBot && hasChat && hasPost

  if (!hasBot) {
    return { hasBot, hasChat, hasPost, ready, nextHref: "/channels", nextLabel: "连接机器人" }
  }
  if (!hasChat) {
    return { hasBot, hasChat, hasPost, ready, nextHref: "/channels#bind", nextLabel: "绑定频道" }
  }
  return {
    hasBot,
    hasChat,
    hasPost,
    ready,
    nextHref: "/calendar?when=tomorrow",
    nextLabel: "排明天 9 点发",
  }
}
