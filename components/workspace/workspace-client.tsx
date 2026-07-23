"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import {
  FolderKanban,
  Folder,
  FolderOpen,
  Plus,
  MoreHorizontal,
  MessageSquare,
  Trash2,
  Pencil,
  Send,
  Loader2,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import {
  createProject,
  renameProject,
  deleteProject,
  setProjectInstructions,
  createConversation,
  renameConversation,
  deleteConversation,
  getConversation,
  type ProjectTree,
} from "@/app/actions/workspace"

type DbMessage = { id: number; role: string; content: string }

function toUIMessages(rows: DbMessage[]): UIMessage[] {
  return rows.map((m) => ({
    id: String(m.id),
    role: m.role === "assistant" ? "assistant" : "user",
    parts: [{ type: "text", text: m.content }],
  }))
}

export function WorkspaceClient({ initialTree }: { initialTree: ProjectTree[] }) {
  const router = useRouter()
  const tree = initialTree
  const [expanded, setExpanded] = useState<Set<number>>(
    () => new Set(initialTree.map((p) => p.id)),
  )
  const [activeId, setActiveId] = useState<number | null>(null)
  const [activeProject, setActiveProject] = useState<ProjectTree | null>(null)
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([])
  const [loadingConvo, setLoadingConvo] = useState(false)
  const [, startTransition] = useTransition()

  function toggle(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function openConversation(convId: number, project: ProjectTree) {
    setLoadingConvo(true)
    setActiveId(convId)
    setActiveProject(project)
    const data = await getConversation(convId)
    setInitialMessages(data ? toUIMessages(data.messages) : [])
    setLoadingConvo(false)
  }

  async function handleNewProject() {
    const res = await createProject("新项目")
    startTransition(() => router.refresh())
    setExpanded((prev) => new Set(prev).add(res.id))
  }

  async function handleNewConversation(project: ProjectTree) {
    const res = await createConversation(project.id)
    setExpanded((prev) => new Set(prev).add(project.id))
    setActiveId(res.id)
    setActiveProject(project)
    setInitialMessages([])
    startTransition(() => router.refresh())
  }

  return (
    <div className="flex h-[calc(100vh-7rem)] gap-4">
      {/* Left: project / conversation tree */}
      <aside className="flex w-72 shrink-0 flex-col rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4.5 text-primary" />
            <span className="text-sm font-semibold text-foreground">工作区</span>
          </div>
          <Button size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs" onClick={handleNewProject}>
            <Plus className="size-4" />
            新建项目
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {tree.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <Folder className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">还没有项目</p>
              <Button size="sm" variant="outline" onClick={handleNewProject}>
                <Plus className="mr-1 size-4" />
                创建第一个项目
              </Button>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {tree.map((project) => (
                <ProjectNode
                  key={project.id}
                  project={project}
                  open={expanded.has(project.id)}
                  activeId={activeId}
                  onToggle={() => toggle(project.id)}
                  onOpenConversation={(cid) => openConversation(cid, project)}
                  onNewConversation={() => handleNewConversation(project)}
                  onChanged={() => router.refresh()}
                />
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Right: chat panel */}
      <section className="flex min-w-0 flex-1 flex-col rounded-xl border border-border bg-card">
        {activeId == null ? (
          <EmptyState hasProjects={tree.length > 0} />
        ) : loadingConvo ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <ChatPanel
            key={activeId}
            conversationId={activeId}
            projectName={activeProject?.name ?? ""}
            initialMessages={initialMessages}
            onFinish={() => router.refresh()}
          />
        )}
      </section>
    </div>
  )
}

function ProjectNode({
  project,
  open,
  activeId,
  onToggle,
  onOpenConversation,
  onNewConversation,
  onChanged,
}: {
  project: ProjectTree
  open: boolean
  activeId: number | null
  onToggle: () => void
  onOpenConversation: (id: number) => void
  onNewConversation: () => void
  onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(project.name)
  const [showInstr, setShowInstr] = useState(false)
  const [instr, setInstr] = useState(project.instructions ?? "")

  async function saveName() {
    setEditing(false)
    if (name.trim() && name !== project.name) {
      await renameProject(project.id, name)
      onChanged()
    } else {
      setName(project.name)
    }
  }

  async function saveInstr() {
    setShowInstr(false)
    await setProjectInstructions(project.id, instr)
    onChanged()
  }

  return (
    <li>
      <div className="group flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-secondary">
        <button onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          {open ? (
            <FolderOpen className="size-4 shrink-0 text-primary" />
          ) : (
            <Folder className="size-4 shrink-0 text-muted-foreground" />
          )}
          {editing ? (
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveName()
                if (e.key === "Escape") {
                  setName(project.name)
                  setEditing(false)
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="min-w-0 flex-1 rounded border border-input bg-background px-1 py-0.5 text-sm text-foreground outline-none"
            />
          ) : (
            <span className="truncate text-sm font-medium text-foreground">{project.name}</span>
          )}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground group-hover:opacity-100">
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onNewConversation}>
              <Plus className="mr-2 size-4" />
              新建对话
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil className="mr-2 size-4" />
              重命名
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowInstr((v) => !v)}>
              <SlidersHorizontal className="mr-2 size-4" />
              项目指令
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                await deleteProject(project.id)
                onChanged()
              }}
            >
              <Trash2 className="mr-2 size-4" />
              删除项目
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {showInstr && (
        <div className="mx-2 mb-2 mt-1 flex flex-col gap-2 rounded-lg border border-border bg-background p-2">
          <Textarea
            value={instr}
            onChange={(e) => setInstr(e.target.value)}
            placeholder="给这个项目下所有对话的 AI 设定一个专属方向，例如：以红药丸理论视角分析，语气犀利直接。"
            className="min-h-20 text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowInstr(false)}>
              取消
            </Button>
            <Button size="sm" className="h-7 text-xs" onClick={saveInstr}>
              保存
            </Button>
          </div>
        </div>
      )}

      {open && (
        <ul className="mb-1 ml-4 flex flex-col gap-0.5 border-l border-border pl-2">
          {project.conversations.length === 0 ? (
            <li>
              <button
                onClick={onNewConversation}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <Plus className="size-3.5" />
                新建对话
              </button>
            </li>
          ) : (
            project.conversations.map((c) => (
              <ConversationNode
                key={c.id}
                id={c.id}
                title={c.title}
                active={activeId === c.id}
                onOpen={() => onOpenConversation(c.id)}
                onChanged={onChanged}
              />
            ))
          )}
        </ul>
      )}
    </li>
  )
}

function ConversationNode({
  id,
  title,
  active,
  onOpen,
  onChanged,
}: {
  id: number
  title: string
  active: boolean
  onOpen: () => void
  onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(title)

  async function save() {
    setEditing(false)
    if (value.trim() && value !== title) {
      await renameConversation(id, value)
      onChanged()
    } else {
      setValue(title)
    }
  }

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-md px-2 py-1.5",
          active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-secondary",
        )}
      >
        <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
          {editing ? (
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={save}
              onKeyDown={(e) => {
                if (e.key === "Enter") save()
                if (e.key === "Escape") {
                  setValue(title)
                  setEditing(false)
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="min-w-0 flex-1 rounded border border-input bg-background px-1 py-0.5 text-sm text-foreground outline-none"
            />
          ) : (
            <span className="truncate text-sm">{title}</span>
          )}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground group-hover:opacity-100">
            <MoreHorizontal className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil className="mr-2 size-4" />
              重命名
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                await deleteConversation(id)
                onChanged()
              }}
            >
              <Trash2 className="mr-2 size-4" />
              删除对话
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}

function ChatPanel({
  conversationId,
  projectName,
  initialMessages,
  onFinish,
}: {
  conversationId: number
  projectName: string
  initialMessages: UIMessage[]
  onFinish: () => void
}) {
  const [input, setInput] = useState("")
  const scrollRef = useRef<HTMLDivElement>(null)
  const firstMessageSent = useRef(false)

  const { messages, sendMessage, status, stop, error } = useChat({
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/workspace/chat",
      body: { conversationId },
    }),
    onFinish: () => {
      // Refresh the tree so an auto-generated title shows up after the 1st turn.
      if (!firstMessageSent.current) {
        firstMessageSent.current = true
      }
      onFinish()
    },
  })

  const busy = status === "submitted" || status === "streaming"

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
  }, [messages, status])

  function submit() {
    const text = input.trim()
    if (!text || busy) return
    sendMessage({ text })
    setInput("")
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-5 py-3">
        <Sparkles className="size-4 text-primary" />
        <span className="truncate text-sm font-medium text-foreground">
          {projectName ? `${projectName} · 对话` : "对话"}
        </span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <Sparkles className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">开始和 AI 对话吧，帮你构思选题、打磨文案、讨论策略。</p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-5">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}>
                {m.role === "assistant" && (
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Sparkles className="size-3.5" />
                  </div>
                )}
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-foreground",
                  )}
                >
                  {m.parts.map((p, i) => (p.type === "text" ? <span key={i}>{p.text}</span> : null))}
                </div>
              </div>
            ))}
            {status === "submitted" && (
              <div className="flex gap-3">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Sparkles className="size-3.5" />
                </div>
                <div className="rounded-2xl bg-secondary px-4 py-3">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mx-5 mb-2 rounded-lg bg-destructive/10 px-4 py-2 text-sm text-destructive">
          出错了，请重试。
        </div>
      )}

      <div className="border-t border-border p-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault()
                submit()
              }
            }}
            placeholder="输入消息，Enter 发送，Shift+Enter 换行"
            className="max-h-40 min-h-11 flex-1 resize-none"
          />
          {busy ? (
            <Button variant="secondary" onClick={() => stop()} className="h-11 shrink-0">
              停止
            </Button>
          ) : (
            <Button onClick={submit} disabled={!input.trim()} className="h-11 shrink-0" aria-label="发送">
              <Send className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function EmptyState({ hasProjects }: { hasProjects: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary">
        <FolderKanban className="size-7 text-primary" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">选择或创建一个对话</h2>
      <p className="max-w-sm text-sm text-muted-foreground text-pretty">
        {hasProjects
          ? "从左侧展开一个项目，选择已有对话，或新建一个对话开始和 AI 交流。"
          : "先在左侧创建一个项目（业务线），然后在项目里新建对话，即可开始和 AI 交流。"}
      </p>
    </div>
  )
}
