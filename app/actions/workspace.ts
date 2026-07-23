"use server"

import { and, asc, desc, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { workspaceProjects, workspaceConversations, workspaceMessages, templates } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"

async function getUserId() {
  return OWNER_ID
}

export type ProjectTree = {
  id: number
  name: string
  instructions: string | null
  conversations: { id: number; title: string; updatedAt: Date }[]
}

/** Full project → conversations tree for the sidebar. */
export async function getWorkspaceTree(): Promise<ProjectTree[]> {
  const userId = await getUserId()
  const projects = await db
    .select()
    .from(workspaceProjects)
    .where(eq(workspaceProjects.userId, userId))
    .orderBy(asc(workspaceProjects.position), asc(workspaceProjects.id))

  const convos = await db
    .select({
      id: workspaceConversations.id,
      projectId: workspaceConversations.projectId,
      title: workspaceConversations.title,
      updatedAt: workspaceConversations.updatedAt,
    })
    .from(workspaceConversations)
    .where(eq(workspaceConversations.userId, userId))
    .orderBy(desc(workspaceConversations.updatedAt))

  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    instructions: p.instructions,
    conversations: convos.filter((c) => c.projectId === p.id),
  }))
}

/** Messages of one conversation (for initial render), scoped to the owner. */
export async function getConversation(conversationId: number) {
  const userId = await getUserId()
  const rows = await db
    .select()
    .from(workspaceConversations)
    .where(and(eq(workspaceConversations.id, conversationId), eq(workspaceConversations.userId, userId)))
    .limit(1)
  const convo = rows[0]
  if (!convo) return null

  const messages = await db
    .select({
      id: workspaceMessages.id,
      role: workspaceMessages.role,
      content: workspaceMessages.content,
    })
    .from(workspaceMessages)
    .where(eq(workspaceMessages.conversationId, conversationId))
    .orderBy(asc(workspaceMessages.id))

  return { convo, messages }
}

export async function createProject(name: string) {
  const userId = await getUserId()
  const clean = name.trim() || "未命名项目"
  const [row] = await db
    .insert(workspaceProjects)
    .values({ userId, name: clean })
    .returning({ id: workspaceProjects.id })
  revalidatePath("/workspace")
  return { ok: true as const, id: row.id }
}

export async function renameProject(id: number, name: string) {
  const userId = await getUserId()
  await db
    .update(workspaceProjects)
    .set({ name: name.trim() || "未命名项目" })
    .where(and(eq(workspaceProjects.id, id), eq(workspaceProjects.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}

export async function setProjectInstructions(id: number, instructions: string) {
  const userId = await getUserId()
  await db
    .update(workspaceProjects)
    .set({ instructions: instructions.trim() || null })
    .where(and(eq(workspaceProjects.id, id), eq(workspaceProjects.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}

export async function deleteProject(id: number) {
  const userId = await getUserId()
  // Remove conversations + their messages, then the project.
  const convos = await db
    .select({ id: workspaceConversations.id })
    .from(workspaceConversations)
    .where(and(eq(workspaceConversations.projectId, id), eq(workspaceConversations.userId, userId)))
  for (const c of convos) {
    await db.delete(workspaceMessages).where(eq(workspaceMessages.conversationId, c.id))
  }
  await db
    .delete(workspaceConversations)
    .where(and(eq(workspaceConversations.projectId, id), eq(workspaceConversations.userId, userId)))
  await db
    .delete(workspaceProjects)
    .where(and(eq(workspaceProjects.id, id), eq(workspaceProjects.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}

export async function createConversation(projectId: number) {
  const userId = await getUserId()
  const [row] = await db
    .insert(workspaceConversations)
    .values({ userId, projectId, title: "新对话" })
    .returning({ id: workspaceConversations.id })
  revalidatePath("/workspace")
  return { ok: true as const, id: row.id }
}

export async function renameConversation(id: number, title: string) {
  const userId = await getUserId()
  await db
    .update(workspaceConversations)
    .set({ title: title.trim() || "新对话" })
    .where(and(eq(workspaceConversations.id, id), eq(workspaceConversations.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}

export async function deleteConversation(id: number) {
  const userId = await getUserId()
  await db.delete(workspaceMessages).where(eq(workspaceMessages.conversationId, id))
  await db
    .delete(workspaceConversations)
    .where(and(eq(workspaceConversations.id, id), eq(workspaceConversations.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}

// --- Material library (imported md/zip documents stored as templates) --------

export type LibraryItem = {
  id: number
  title: string
  content: string
  category: string
  createdAt: Date
}

/** All imported documents for the owner (the reusable material library). */
export async function getLibrary(): Promise<LibraryItem[]> {
  const userId = await getUserId()
  const rows = await db
    .select({
      id: templates.id,
      title: templates.title,
      content: templates.content,
      category: templates.category,
      createdAt: templates.createdAt,
    })
    .from(templates)
    .where(eq(templates.userId, userId))
    .orderBy(desc(templates.createdAt))
  return rows
}

/** Save a batch of parsed documents into the material library. */
export async function importToLibrary(
  category: string,
  items: { title: string; content: string }[],
) {
  const userId = await getUserId()
  const clean = items
    .map((it) => ({
      userId,
      title: (it.title || "未命名文档").slice(0, 200),
      content: it.content.trim(),
      category: (category || "导入").slice(0, 60),
    }))
    .filter((it) => it.content.length > 0)

  if (clean.length === 0) return { ok: false as const, error: "没有可导入的内容" }
  await db.insert(templates).values(clean)
  revalidatePath("/workspace")
  return { ok: true as const, count: clean.length }
}

export async function deleteLibraryItem(id: number) {
  const userId = await getUserId()
  await db.delete(templates).where(and(eq(templates.id, id), eq(templates.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}
