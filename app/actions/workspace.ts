"use server"

import { and, asc, desc, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import {
  workspaceProjects,
  workspaceConversations,
  workspaceMessages,
  workspaceDocuments,
} from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"

async function getUserId() {
  return OWNER_ID
}

export type ProjectTree = {
  id: number
  name: string
  instructions: string | null
  docCount: number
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

  // Count knowledge documents per project for the sidebar badge.
  const docCounts = await db
    .select({
      projectId: workspaceDocuments.projectId,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(workspaceDocuments)
    .where(eq(workspaceDocuments.userId, userId))
    .groupBy(workspaceDocuments.projectId)

  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    instructions: p.instructions,
    docCount: docCounts.find((d) => d.projectId === p.id)?.count ?? 0,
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
    .delete(workspaceDocuments)
    .where(and(eq(workspaceDocuments.projectId, id), eq(workspaceDocuments.userId, userId)))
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

// --- Project knowledge documents (imported md/zip, scoped per project) -------

export type ProjectDocument = {
  id: number
  title: string
  content: string
  createdAt: Date
}

/** Documents that belong to one project (its knowledge base). */
export async function getProjectDocuments(projectId: number): Promise<ProjectDocument[]> {
  const userId = await getUserId()
  return db
    .select({
      id: workspaceDocuments.id,
      title: workspaceDocuments.title,
      content: workspaceDocuments.content,
      createdAt: workspaceDocuments.createdAt,
    })
    .from(workspaceDocuments)
    .where(and(eq(workspaceDocuments.userId, userId), eq(workspaceDocuments.projectId, projectId)))
    .orderBy(desc(workspaceDocuments.createdAt))
}

/** Save a batch of parsed documents into a project's knowledge base. */
export async function importProjectDocuments(
  projectId: number,
  items: { title: string; content: string }[],
) {
  const userId = await getUserId()
  const clean = items
    .map((it) => ({
      userId,
      projectId,
      title: (it.title || "未命名文档").slice(0, 200),
      content: it.content.trim(),
    }))
    .filter((it) => it.content.length > 0)

  if (clean.length === 0) return { ok: false as const, error: "没有可导入的内容" }
  await db.insert(workspaceDocuments).values(clean)
  revalidatePath("/workspace")
  return { ok: true as const, count: clean.length }
}

export async function deleteProjectDocument(id: number) {
  const userId = await getUserId()
  await db
    .delete(workspaceDocuments)
    .where(and(eq(workspaceDocuments.id, id), eq(workspaceDocuments.userId, userId)))
  revalidatePath("/workspace")
  return { ok: true as const }
}
