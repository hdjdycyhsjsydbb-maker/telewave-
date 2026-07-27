"use client"

import { useState, useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import {
  Bot,
  Play,
  Plus,
  Sparkles,
  Send,
  Trash2,
  Loader2,
  ImageIcon,
  Video,
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  Zap,
  Wand2,
  ScanSearch,
  ClipboardPaste,
  MessagesSquare,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  saveAgent,
  setAutopilot,
  deleteAgent,
  analyzeChannel,
  importChannelPosts,
  deleteChannelPost,
  type AgentInput,
} from "@/app/actions/agent"
import { planBatch, generateDraft, publishDraft, deleteDraft, runAgentOnce } from "@/app/actions/pipeline"
import { AutomationClient } from "@/components/automation/automation-client"
import { cn } from "@/lib/utils"

type Agent = {
  id: number
  name: string
  persona: string
  topics: string | null
  modes: string
  postsPerDay: number
  activeFrom: number
  activeTo: number
  chatId: number | null
  autopilot: boolean
  useChannelStyle: boolean
  maxImages: number
  promoLinks: string | null
  promoRatio: number
  imageStyle: string | null
  language: string
  chatTitle: string | null
  lastRunAt: Date | null
}

type Target = { chatId: number; title: string | null; username: string | null; type: string }

type ContentStat = { chatId: number; chatTitle: string | null; count: number }

type BotOption = { id: number; username: string | null }
type ChatOption = { id: number; botId: number; chatId: number; title: string | null }
type RuleRow = {
  id: number
  botId: number
  chatId: number | null
  kind: string
  keyword: string | null
  matchType: string | null
  reply: string
  enabled: boolean
  triggerCount: number
}

type Draft = {
  id: number
  agentId: number
  topic: string | null
  kind: string
  mode: string
  content: string | null
  imageUrl: string | null
  imageUrls: string | null
  status: string
  error: string | null
  publishedAt: Date | null
  createdAt: Date
}

type ChannelPost = { id: number; chatId: number; content: string; source: string }

/**
 * Renders a locale-formatted date/time only after the component mounts on the
 * client. The server and the first client render both output the raw ISO-ish
 * fallback, so there is no hydration mismatch from timezone/locale differences.
 */
function ClientTime({ value }: { value: Date | string }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    setText(new Date(value).toLocaleString("zh-CN", { hour12: false }))
  }, [value])
  // Before mount, render nothing to keep server and client markup identical.
  return <>{text ?? ""}</>
}

const ALL_MODES = [
  { value: "text", label: "纯文案", icon: FileText },
  { value: "text_image", label: "文案 + 图片", icon: ImageIcon },
  { value: "text_video", label: "文案 + 视频", icon: Video },
  { value: "image_video", label: "图片 + 视频", icon: Video },
]

// Image style presets (labels/values must match IMAGE_STYLES in lib/generate.ts,
// which owns the English prompt suffix used at generation time).
const IMAGE_STYLES = [
  { value: "", label: "由 AI 按内容决定" },
  { value: "photo", label: "写实摄影" },
  { value: "anime", label: "日系动漫" },
  { value: "painterly", label: "厚涂插画" },
  { value: "3d", label: "3D 渲染" },
  { value: "cyberpunk", label: "赛博朋克" },
  { value: "flat", label: "极简扁平" },
  { value: "film", label: "复古胶片" },
]


export function AgentClient({
  agents,
  targets,
  drafts,
  contentStats,
  bots,
  chats,
  rules,
  posts,
}: {
  agents: Agent[]
  targets: Target[]
  drafts: Draft[]
  contentStats: ContentStat[]
  bots: BotOption[]
  chats: ChatOption[]
  rules: RuleRow[]
  posts: ChannelPost[]
}) {
  const router = useRouter()
  // Selected employee. `null` = "new employee" mode (empty setup form).
  const [selectedId, setSelectedId] = useState<number | null>(agents[0]?.id ?? null)
  const [tab, setTab] = useState(agents.length > 0 ? "console" : "setup")
  const [pending, startTransition] = useTransition()

  const selected = agents.find((a) => a.id === selectedId) ?? null
  const agentDrafts = selected ? drafts.filter((d) => d.agentId === selected.id) : []

  function newEmployee() {
    setSelectedId(null)
    setTab("setup")
  }

  function removeEmployee(id: number, name: string) {
    if (!confirm(`确定删除员工「${name}」？其草稿和排期也会一并删除。`)) return
    startTransition(async () => {
      await deleteAgent(id)
      setSelectedId(null)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Employee selector: one chip per channel-bound employee + new button. */}
      <div className="flex flex-wrap items-center gap-2">
        {agents.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => { setSelectedId(a.id); setTab("console") }}
            className={cn(
              "group flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
              selectedId === a.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            <Bot className="size-4" />
            <span className="font-medium">{a.name}</span>
            <span
              className={cn(
                "rounded-full px-1.5 text-xs",
                selectedId === a.id ? "bg-primary-foreground/20" : "bg-secondary text-muted-foreground",
              )}
            >
              {a.chatTitle ?? "未绑频道"}
            </span>
          </button>
        ))}
        <Button variant="outline" size="sm" onClick={newEmployee} className={cn(selectedId === null && "border-primary text-primary")}>
          <Plus className="mr-1.5 size-4" />
          新建员工
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="gap-6">
        <div className="flex items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="setup">
              <Bot className="mr-1.5 size-4" />
              {selected ? "员工设定" : "新建员工"}
            </TabsTrigger>
            <TabsTrigger value="console">
              <Zap className="mr-1.5 size-4" />
              工作台
            </TabsTrigger>
            <TabsTrigger value="interact">
              <MessagesSquare className="mr-1.5 size-4" />
              群互动
            </TabsTrigger>
          </TabsList>
          {selected && (
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => removeEmployee(selected.id, selected.name)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="mr-1.5 size-4" />
              删除员工
            </Button>
          )}
        </div>

        <TabsContent value="setup">
          <SetupForm
            key={selected?.id ?? "new"}
            agent={selected}
            targets={targets}
            contentStats={contentStats}
            posts={posts}
            onSaved={(id) => { if (id) setSelectedId(id); setTab("console"); router.refresh() }}
          />
        </TabsContent>

        <TabsContent value="console">
          {selected ? (
            <Console agent={selected} drafts={agentDrafts} />
          ) : (
            <EmptyConsole onGoSetup={() => setTab("setup")} />
          )}
        </TabsContent>

        <TabsContent value="interact">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground text-pretty">
              当有人加入或在群里发消息��，机器人自动回复。这里配置迎新语和关键词自动回复。
            </p>
            <AutomationClient bots={bots} chats={chats} rules={rules} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function EmptyConsole({ onGoSetup }: { onGoSetup: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 p-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Bot className="size-7" />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold text-foreground">还没有创建 AI 员工</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          先给它一个人设与工作规则，它就能自动规划选题、生成文案配图，并发布到你的频道。
        </p>
      </div>
      <Button onClick={onGoSetup}>
        <Bot className="mr-1.5 size-4" />
        去创建
      </Button>
    </Card>
  )
}

function AnalyzeCard({
  contentStats,
  onApply,
}: {
  contentStats: ContentStat[]
  onApply: (a: { persona: string; tone: string; topics: string }) => void
}) {
  const total = contentStats.reduce((s, c) => s + c.count, 0)
  const [target, setTarget] = useState<string>(
    contentStats.length > 0 ? String(contentStats[0].chatId) : "all",
  )
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<
    { persona: string; tone: string; topics: string; summary: string; sampleCount: number } | null
  >(null)
  const [applied, setApplied] = useState(false)

  function analyze() {
    setError(null)
    setResult(null)
    setApplied(false)
    start(async () => {
      const res = await analyzeChannel(target === "all" ? null : Number(target))
      if (!res.ok) {
        setError(res.error)
        return
      }
      setResult(res.analysis)
    })
  }

  return (
    <Card className="flex flex-col gap-4 border-primary/30 bg-primary/[0.03] p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <ScanSearch className="size-5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base font-semibold text-foreground">从频道内容反向生成设定</h3>
          <p className="text-sm text-muted-foreground">
            AI 会分析机器人已捕获的频道帖子，自动总结出人设、语气和主题，一键填入下方设定。
          </p>
        </div>
      </div>

      {total === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
          还没有捕获到频道内容。请把机器人设为频道管��员，之后在频道里发布几条�����子——系统会自动收集，再回来分析。
          <span className="mt-1 block text-xs">（Telegram 限制：机器人无法读取加入前的历史消息。）</span>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex flex-1 flex-col gap-2">
              <label className="text-sm font-medium text-foreground">选择分析来源</label>
              <Select value={target} onValueChange={(v) => setTarget(v ?? "all")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {contentStats.map((c) => (
                    <SelectItem key={c.chatId} value={String(c.chatId)}>
                      {(c.chatTitle ?? String(c.chatId)) + ` · ${c.count} 条`}
                    </SelectItem>
                  ))}
                  {contentStats.length > 1 && (
                    <SelectItem value="all">全部频道 · {total} 条</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={analyze} disabled={pending}>
              {pending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <ScanSearch className="mr-1.5 size-4" />}
              分析内容
            </Button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}

          {result && (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-muted-foreground">
                  基于 {result.sampleCount} 条内容
                </span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-muted-foreground">
                  语气：{result.tone}
                </span>
              </div>
              {result.summary && <p className="text-sm text-muted-foreground">{result.summary}</p>}
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-foreground">推断人设</span>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{result.persona}</p>
              </div>
              {result.topics && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-foreground">核心主题</span>
                  <p className="text-sm text-foreground/90">{result.topics}</p>
                </div>
              )}
              <div className="flex items-center gap-3 border-t border-border pt-3">
                <Button
                  size="sm"
                  onClick={() => {
                    onApply({ persona: result.persona, tone: result.tone, topics: result.topics })
                    setApplied(true)
                  }}
                >
                  <Wand2 className="mr-1.5 size-4" />
                  应用到设定
                </Button>
                {applied && (
                  <span className="flex items-center gap-1 text-sm text-chart-1">
                    <CheckCircle2 className="size-4" />
                    已填入下方，可继续微调后保存
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function ImportCard({
  targets,
  posts,
  channel,
  onChannelChange,
}: {
  targets: Target[]
  posts: ChannelPost[]
  // Controlled by the employee's channel binding so a new (unbound) employee
  // starts empty instead of borrowing another channel's collected posts.
  channel: string
  onChannelChange: (v: string) => void
}) {
  const router = useRouter()
  const target = channel
  const setTarget = onChannelChange
  const [text, setText] = useState("")
  const [deletingId, setDeletingId] = useState<number | null>(null)
  // "single" = the whole box is ONE post (best for long multi-line posts);
  // "multi" = split into several posts on a separator line of only dashes.
  const [mode, setMode] = useState<"single" | "multi">("single")
  const [pending, start] = useTransition()
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Split pasted text into individual posts based on the chosen mode. Internal
  // line breaks and blank lines within a post are always preserved.
  function splitPosts(raw: string): string[] {
    if (mode === "single") {
      const one = raw.trim()
      return one ? [one] : []
    }
    // Multi mode: posts are separated by a line containing only dashes (--- or
    // more). This keeps each post intact even when it spans many lines.
    return raw
      .split(/\n[ \t]*-{3,}[ \t]*\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  }

  const previewCount = splitPosts(text).length

  function submit() {
    setNotice(null)
    setError(null)
    const parts = splitPosts(text)
    if (!target) {
      setError("请选择要归属的频道 / 群")
      return
    }
    if (parts.length === 0) {
      setError("请粘贴至少一条帖子内容")
      return
    }
    start(async () => {
      const res = await importChannelPosts(Number(target), parts)
      if (!res.ok) {
        setError(res.error)
        return
      }
      setNotice(`已导入 ${res.count} 条历史帖子，AI 已可用于分析和写作。`)
      setText("")
      router.refresh()
    })
  }

  function remove(id: number) {
    setDeletingId(id)
    start(async () => {
      await deleteChannelPost(id)
      setDeletingId(null)
      router.refresh()
    })
  }

  // Posts already collected for the currently selected channel (imported +
  // auto-captured). This is what reassures the user their imports persisted.
  const collected = target ? posts.filter((p) => String(p.chatId) === target) : []

  if (targets.length === 0) return null

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <ClipboardPaste className="size-5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base font-semibold text-foreground">导入历史帖子</h3>
          <p className="text-sm text-muted-foreground text-pretty">
            机器人看不到加入频道前的老帖子。把频道已有的代表性帖子粘贴进来，AI 就能学到你原本的风格来规划和写作。
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-foreground">归属频道 / 群</label>
        <Select value={target} onValueChange={(v) => setTarget(v ?? "")}>
          <SelectTrigger>
            <SelectValue placeholder="选择一个已绑定的频道" />
          </SelectTrigger>
          <SelectContent>
            {targets.map((t) => (
              <SelectItem key={t.chatId} value={String(t.chatId)}>
                {t.title ?? (t.username ? "@" + t.username : String(t.chatId))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-foreground">导入方式</label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "single" ? "default" : "secondary"}
            size="sm"
            className="flex-1"
            onClick={() => setMode("single")}
          >
            整段作为一条帖子
          </Button>
          <Button
            type="button"
            variant={mode === "multi" ? "default" : "secondary"}
            size="sm"
            className="flex-1"
            onClick={() => setMode("multi")}
          >
            一次导入多条
          </Button>
        </div>
        <p className="text-xs text-muted-foreground text-pretty">
          {mode === "single"
            ? "无论多少行、多少空行，整个输入框里的内容都会当成一条完整帖子导入。长帖子选这个。"
            : "把多条帖子一起粘进来，每两条之间单独用一行「---���隔开。每条内部的换行和空行都会原样保留。"}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-foreground">帖子内容</label>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={
            mode === "single"
              ? "把一整条帖子粘进来，可以有很多行、很多段落……"
              : "第一条帖子的完整内容\n可以有多行\n\n---\n\n第二条帖子的完整内容\n也可以有多行"
          }
        />
        {text.trim() && (
          <p className="text-xs text-muted-foreground">
            将导入 <span className="font-medium text-foreground">{previewCount}</span> 条帖子
          </p>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 text-sm text-chart-1">
          <CheckCircle2 className="size-4" />
          {notice}
        </div>
      )}

      <div>
        <Button onClick={submit} disabled={pending || !text.trim()}>
          {pending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <ClipboardPaste className="mr-1.5 size-4" />}
          {previewCount > 1 ? `导入 ${previewCount} 条帖子` : "导入帖子"}
        </Button>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">已收录的帖子</span>
          <span className="text-xs text-muted-foreground">
            共 {collected.length} 条{collected.length > 0 ? "，AI 会用它们来分析和写作" : ""}
          </span>
        </div>
        {collected.length === 0 ? (
          <p className="text-xs text-muted-foreground text-pretty">
            该频道还没有收录任何帖子。导入后会永久保存在这里，切换页面也不会消失。
          </p>
        ) : (
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {collected.map((p) => (
              <li
                key={p.id}
                className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3"
              >
                <span className="mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-accent text-accent-foreground">
                  {p.source === "manual" ? "手动导入" : "自动捕获"}
                </span>
                <p className="flex-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground line-clamp-3">
                  {p.content}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(p.id)}
                  disabled={pending && deletingId === p.id}
                  aria-label="删除这条帖子"
                >
                  {pending && deletingId === p.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function SetupForm({
  agent,
  targets,
  contentStats,
  posts,
  onSaved,
}: {
  agent: Agent | null
  targets: Target[]
  contentStats: ContentStat[]
  posts: ChannelPost[]
  onSaved: (id?: number) => void
}) {
  const [name, setName] = useState(agent?.name ?? "")
  const [persona, setPersona] = useState(agent?.persona ?? "")
  const [imageStyle, setImageStyle] = useState(agent?.imageStyle ?? "")
  const [topics, setTopics] = useState(agent?.topics ?? "")
  const [modes, setModes] = useState<string[]>(agent?.modes.split(",").filter(Boolean) ?? ["text", "text_image"])
  const [postsPerDay, setPostsPerDay] = useState(agent?.postsPerDay ?? 2)
  const [activeFrom, setActiveFrom] = useState(agent?.activeFrom ?? 9)
  const [activeTo, setActiveTo] = useState(agent?.activeTo ?? 22)
  const [chatId, setChatId] = useState<string>(agent?.chatId != null ? String(agent.chatId) : "")
  const [language, setLanguage] = useState(agent?.language ?? "中文")
  const [useChannelStyle, setUseChannelStyle] = useState(agent?.useChannelStyle ?? true)
  const [maxImages, setMaxImages] = useState(agent?.maxImages ?? 3)
  const [promoLinks, setPromoLinks] = useState(agent?.promoLinks ?? "")
  const [promoRatio, setPromoRatio] = useState(agent?.promoRatio ?? 25)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function toggleMode(m: string) {
    setModes((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))
  }

  function applyAnalysis(a: { persona: string; tone: string; topics: string }) {
    setPersona(a.persona)
    if (a.topics) setTopics(a.topics)
    if (!name.trim()) {
      const t = contentStats[0]?.chatTitle
      if (t) setName(`${t} · AI 运营`)
    }
  }

  function submit() {
    setError(null)
    if (!name.trim() || !persona.trim()) {
      setError("请填写员工名称和人设设定")
      return
    }
    if (modes.length === 0) {
      setError("请至少选择一种内容模式")
      return
    }
    const input: AgentInput = {
      name,
      persona,
      topics,
      modes,
      postsPerDay,
      activeFrom,
      activeTo,
      chatId: chatId ? Number(chatId) : null,
      autopilot: agent?.autopilot ?? false,
      useChannelStyle,
      maxImages,
      promoLinks,
      promoRatio,
      imageStyle,
      language,
    }
    start(async () => {
      const res = await saveAgent(input, agent?.id)
      if (!res.ok) {
        setError(res.error ?? "保存失败")
        return
      }
      onSaved(res.id)
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <ImportCard targets={targets} posts={posts} channel={chatId} onChannelChange={setChatId} />

      <AnalyzeCard contentStats={contentStats} onApply={applyAnalysis} />

      <Card className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">员工名称</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：小波 · 科技资讯编辑" />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">人设与职责设定</label>
          <Textarea
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
            rows={5}
            placeholder="描述这个 AI 员工是谁、为哪个账号服务、目标受众、内容方向、要达成的目标。例如：你是一个专注 AI 前沿资讯的频道主理人，面向中文科技爱好者，每天分享最新 AI 产品、通俗解读趋势，语气专业但接地气���目标是把频道做成大家追更 AI 动态的第一站。"
          />
          <p className="text-xs text-muted-foreground">这���驱动所有规划与生成的核心，写得越具体，产出越贴合你的需求。</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">配图风格</label>
            <Select value={imageStyle} onValueChange={(v) => setImageStyle(v ?? "")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {IMAGE_STYLES.map((s) => (
                  <SelectItem key={s.value || "auto"} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground text-pretty">所有配图统一使用这个视觉风格，保持频道观感一致。</p>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">输出语言</label>
            <Select value={language} onValueChange={(v) => setLanguage(v ?? "中文")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["中文", "English", "中英双语"].map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">重点主题（可选，逗号分隔）</label>
          <Input
            value={topics}
            onChange={(e) => setTopics(e.target.value)}
            placeholder="例如：大模型, AI 绘画, 效率工具, 行业动态"
          />
        </div>
      </Card>

      <Card className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-2.5">
          <label className="text-sm font-medium text-foreground">内容模式（可多选，自动轮换）</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_MODES.map((m) => {
              const active = modes.includes(m.value)
              const Icon = m.icon
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => toggleMode(m.value)}
                  className={
                    "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-sm transition-colors " +
                    (active
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border text-muted-foreground hover:bg-secondary")
                  }
                >
                  <Icon className="size-5" />
                  {m.label}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            视频生成暂未启用（当前 AI 服务不支持视频）；选择含视频的模式时会自动生成文案与图片，视频位留待后续接入。
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">每天发帖数</label>
            <Input
              type="number"
              min={1}
              max={20}
              value={postsPerDay}
              onChange={(e) => setPostsPerDay(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">活跃时段（从）</label>
            <Input
              type="number"
              min={0}
              max={23}
              value={activeFrom}
              onChange={(e) => setActiveFrom(Math.min(23, Math.max(0, Number(e.target.value) || 0)))}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground">活跃时段（到）</label>
            <Input
              type="number"
              min={0}
              max={23}
              value={activeTo}
              onChange={(e) => setActiveTo(Math.min(23, Math.max(0, Number(e.target.value) || 0)))}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">发布目标频道 / 群</label>
          {targets.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              还没有可用的频道 / 群。请先到「频道与群组」连接机器人并绑定目标，AI 员工才能发布。
            </div>
          ) : (
            <Select value={chatId} onValueChange={(v) => setChatId(v ?? "")}>
              <SelectTrigger>
                <SelectValue placeholder="选择一个已绑定的频道 / 群" />
              </SelectTrigger>
              <SelectContent>
                {targets.map((t) => (
                  <SelectItem key={t.chatId} value={String(t.chatId)}>
                    {t.title ?? t.username ?? String(t.chatId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">参照频道已有帖子风格</span>
            <span className="text-xs text-muted-foreground text-pretty">
              开启后，AI 规划选题、写文案和配图时会参考目标频道里的真实帖子（含手动导入的历史帖），让产出更像你原本的风格。
            </span>
          </div>
          <Switch checked={useChannelStyle} onCheckedChange={setUseChannelStyle} />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">每帖配图数量（上限）</label>
          <div className="flex gap-2">
            {[1, 2, 3].map((n) => (
              <Button
                key={n}
                type="button"
                variant={maxImages === n ? "default" : "secondary"}
                size="sm"
                className="flex-1"
                onClick={() => setMaxImages(n)}
              >
                最多 {n} 张
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground text-pretty">
            带图模式下，AI 会根据选题自动决定用 1 到 {maxImages} 张图（多图以相册形式发布）。
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">推广链接（可选）</label>
          <Textarea
            value={promoLinks}
            onChange={(e) => setPromoLinks(e.target.value)}
            rows={3}
            placeholder={"每行一个链接，例如：\nhttps://your-site.com/vip\nhttps://t.me/your_channel"}
          />
          <p className="text-xs text-muted-foreground text-pretty">
            填写后，AI 会在部分帖子结尾自然地加入其中一个链接作为行动号召；留空则不加任何链接。
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-foreground">推广占比</label>
            <span className="text-sm font-semibold text-primary">{promoRatio}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={promoRatio}
            onChange={(e) => setPromoRatio(Number(e.target.value))}
            className="w-full accent-primary"
            aria-label="推广占比"
          />
          <p className="text-xs text-muted-foreground text-pretty">
            每批规划中约 {promoRatio}% 是软性推广帖，其余 {100 - promoRatio}% 是纯价值/趣味内容，避免频道像推广垃圾号。
            {promoRatio === 0 ? "（当前为 0：完全不发推广。）" : ""}
            {!promoLinks.trim() ? "（未填写推广链接时，本项不生效，全部按纯内容规划。）" : ""}
          </p>
        </div>
      </Card>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4" />
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={submit} disabled={pending}>
          {pending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Bot className="mr-1.5 size-4" />}
          {agent ? "保存设定" : "创建 AI 员工"}
        </Button>
      </div>
    </div>
  )
}

function Console({ agent, drafts }: { agent: Agent; drafts: Draft[] }) {
  const router = useRouter()
  const [autopilot, setAutopilotState] = useState(agent.autopilot)
  const [pending, start] = useTransition()
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function toggleAuto(v: boolean) {
    setAutopilotState(v)
    start(async () => {
      await setAutopilot(agent.id, v)
      router.refresh()
    })
  }

  function run(
    label: string,
    fn: () => Promise<{ ok: boolean; error?: string; skipped?: string }>,
    onDone?: (res: { ok: boolean; error?: string; skipped?: string }) => void,
  ) {
    setBusy(label)
    setNotice(null)
    start(async () => {
      const res = await fn()
      setBusy(null)
      if (!res.ok) setNotice(res.error ?? "操作失败")
      else if (res.skipped) setNotice(res.skipped)
      onDone?.(res)
      router.refresh()
    })
  }

  const publishedCount = drafts.filter((d) => d.status === "published").length
  const readyCount = drafts.filter((d) => d.status === "ready").length

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Bot className="size-6" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-semibold text-foreground">{agent.name}</span>
              <span className="text-sm text-muted-foreground">
                目标：{agent.chatTitle ?? "未设置频道"} · 每天 {agent.postsPerDay} 帖
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border px-4 py-2.5">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-foreground">全自动驾驶</span>
              <span className="text-xs text-muted-foreground">
                {autopilot ? "自动规划·生成·发布中" : "已暂停，仅手动运行"}
              </span>
            </div>
            <Switch checked={autopilot} onCheckedChange={toggleAuto} disabled={pending} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => run("plan", () => planBatch(agent.id))}
          >
            {busy === "plan" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Sparkles className="mr-1.5 size-4" />}
            规划选题
          </Button>
          <Button
            size="sm"
            disabled={pending}
            onClick={() => run("run", () => runAgentOnce(agent.id, true))}
          >
            {busy === "run" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Play className="mr-1.5 size-4" />}
            立即运行一轮
          </Button>
        </div>

        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}

        <div className="flex gap-6 border-t border-border pt-4 text-sm">
          <div>
            <span className="text-muted-foreground">待发布</span>{" "}
            <span className="font-semibold text-foreground">{readyCount}</span>
          </div>
          <div>
            <span className="text-muted-foreground">已发布</span>{" "}
            <span className="font-semibold text-foreground">{publishedCount}</span>
          </div>
          {agent.lastRunAt && (
            <div className="text-muted-foreground">
              上次运行：<ClientTime value={agent.lastRunAt} />
            </div>
          )}
        </div>
      </Card>

      {drafts.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-10 text-center">
          <Sparkles className="size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            还没有内容。点上方「规划选题」让 AI 员工生成一批选题，或「立即运行一轮」跑完整流程。
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {drafts.map((d) => (
            <DraftCard key={d.id} draft={d} pending={pending} onRun={run} />
          ))}
        </div>
      )}
    </div>
  )
}

const MODE_LABEL: Record<string, string> = {
  text: "纯文案",
  text_image: "文案+图片",
  text_video: "文案+视频",
  image_video: "图片+视频",
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: typeof Clock }> = {
    planned: { label: "已规划", cls: "bg-secondary text-muted-foreground", icon: Clock },
    generating: { label: "生成中", cls: "bg-chart-2/15 text-chart-2", icon: Loader2 },
    ready: { label: "待发布", cls: "bg-chart-4/15 text-chart-4", icon: CheckCircle2 },
    published: { label: "已发布", cls: "bg-chart-1/15 text-chart-1", icon: Send },
    failed: { label: "失败", cls: "bg-destructive/10 text-destructive", icon: AlertCircle },
  }
  const s = map[status] ?? map.planned
  const Icon = s.icon
  return (
    <span className={"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium " + s.cls}>
      <Icon className={"size-3 " + (status === "generating" ? "animate-spin" : "")} />
      {s.label}
    </span>
  )
}

function DraftCard({
  draft,
  pending,
  onRun,
}: {
  draft: Draft
  pending: boolean
  onRun: (
    label: string,
    fn: () => Promise<{ ok: boolean; error?: string; skipped?: string }>,
    onDone?: (res: { ok: boolean; error?: string; skipped?: string }) => void,
  ) => void
}) {
  const [actionError, setActionError] = useState<string | null>(null)
  const handle = (label: string, fn: () => Promise<{ ok: boolean; error?: string; skipped?: string }>) => {
    setActionError(null)
    onRun(label, fn, (res) => {
      if (!res.ok) setActionError(res.error ?? "操作失败")
    })
  }
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={draft.status} />
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-muted-foreground">
              {MODE_LABEL[draft.mode] ?? draft.mode}
            </span>
            {draft.kind === "promo" ? (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">推广</span>
            ) : (
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">内容</span>
            )}
          </div>
          <p className="truncate text-sm font-medium text-foreground">{draft.topic ?? "（无选题）"}</p>
        </div>
        <button
          type="button"
          aria-label="删除"
          disabled={pending}
          onClick={() => onRun("del" + draft.id, () => deleteDraft(draft.id))}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      {(() => {
        let imgs: string[] = []
        if (draft.imageUrls) {
          try {
            const parsed = JSON.parse(draft.imageUrls)
            if (Array.isArray(parsed)) imgs = parsed.filter((p) => typeof p === "string")
          } catch {
            imgs = []
          }
        }
        if (imgs.length === 0 && draft.imageUrl) imgs = [draft.imageUrl]
        if (imgs.length === 0) return null
        return (
          <div className="flex flex-wrap gap-2">
            {imgs.map((p, i) => (
              <div
                key={p}
                className="relative aspect-video w-full max-w-[180px] overflow-hidden rounded-lg border border-border"
              >
                <Image
                  src={`/api/media?pathname=${encodeURIComponent(p)}`}
                  alt={`${draft.topic ?? "配图"} ${i + 1}`}
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
            ))}
          </div>
        )
      })()}

      {draft.content && (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{draft.content}</p>
      )}

      {draft.error && <p className="text-xs text-chart-4">{draft.error}</p>}

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap gap-2">
          {(draft.status === "planned" || draft.status === "failed") && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => handle("gen" + draft.id, () => generateDraft(draft.id))}>
              <Sparkles className="mr-1.5 size-4" />
              生成内容
            </Button>
          )}
          {draft.status === "ready" && (
            <>
              <Button size="sm" disabled={pending} onClick={() => handle("pub" + draft.id, () => publishDraft(draft.id))}>
                <Send className="mr-1.5 size-4" />
                发布
              </Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => handle("regen" + draft.id, () => generateDraft(draft.id))}>
                重新生成
              </Button>
            </>
          )}
          {draft.status === "published" && draft.publishedAt && (
            <span className="text-xs text-muted-foreground">
              已发布 · <ClientTime value={draft.publishedAt} />
            </span>
          )}
        </div>
        {actionError && (
          <p className="flex items-start gap-1.5 text-xs text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{actionError}</span>
          </p>
        )}
      </div>
    </Card>
  )
}
