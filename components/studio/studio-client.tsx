"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Sparkles, Eye, Send, RefreshCw, Copy, CalendarClock, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { generateVariants, type GeneratedVariant } from "@/app/actions/ai"
import { createPost } from "@/app/actions/posts"

const tones = ["专业干货", "轻松活泼", "悬念钩子", "数据速报", "情感故事"]
const lengths = ["短推文", "中等", "长文"]

const palette = [
  "oklch(0.62 0.13 233)",
  "oklch(0.68 0.13 160)",
  "oklch(0.75 0.13 85)",
  "oklch(0.65 0.18 25)",
  "oklch(0.72 0.12 200)",
]

export type StudioChat = {
  id: number
  botId: number
  chatId: number
  title: string | null
  username: string | null
  type: string
}

export function StudioClient({ chats }: { chats: StudioChat[] }) {
  const [selected, setSelected] = useState<number | null>(chats[0]?.id ?? null)
  const [topic, setTopic] = useState("")
  const [tone, setTone] = useState(tones[0])
  const [length, setLength] = useState(lengths[1])
  const [variants, setVariants] = useState<GeneratedVariant[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [scheduleAt, setScheduleAt] = useState("")

  const chat = chats.find((c) => c.id === selected) ?? null
  const chatName = chat?.title ?? "我的频道"
  const chatColor = chat ? palette[chat.id % palette.length] : palette[0]
  const currentText = variants[active]?.text ?? ""

  async function handleGenerate() {
    setLoading(true)
    setError(null)
    setNotice(null)
    setVariants([])
    const res = await generateVariants({ topic, tone, length, entityName: chatName })
    setLoading(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setVariants(res.variants)
    setActive(0)
  }

  function handleCopy() {
    if (!currentText) return
    navigator.clipboard.writeText(currentText)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  async function handlePublish(schedule: boolean) {
    if (!chat || !currentText) return
    setPublishing(true)
    setNotice(null)
    setError(null)
    const res = await createPost({
      botId: chat.botId,
      chatId: chat.chatId,
      chatTitle: chat.title ?? undefined,
      content: currentText,
      scheduledAt: schedule ? new Date(scheduleAt).toISOString() : null,
    })
    setPublishing(false)
    if (!res.ok) {
      setError(res.error ?? "发布失败")
      return
    }
    setNotice(schedule ? "已加入排期，到点将自动发布" : "已发布到频道")
  }

  return (
    <>
      <PageHeader title="AI 内容工作室" description="输入主题，用真实大模型生成适配 Telegram 的多版本文案，可直接发布或排期。" />

      {chats.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Send className="size-6" />
            </div>
            <p className="text-sm text-muted-foreground">还没有绑定任何频道或群，先去连接机器人并绑定频道，才能发布内容。</p>
            <a href="/channels" className="text-sm font-medium text-primary hover:underline">
              前往「频道与群组」→
            </a>
            <p className="text-xs text-muted-foreground">（你仍可在下方生成文案并复制）</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>创作配置</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {chats.length > 0 ? (
              <div>
                <label className="mb-2 block text-sm font-medium">发布到</label>
                <div className="flex flex-col gap-1.5">
                  {chats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelected(c.id)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors",
                        selected === c.id ? "border-primary bg-accent/50" : "border-border hover:bg-secondary",
                      )}
                    >
                      <EntityAvatar name={c.title ?? "?"} color={palette[c.id % palette.length]} size={30} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.username ? `@${c.username}` : c.type}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "size-4 rounded-full border-2",
                          selected === c.id ? "border-primary bg-primary" : "border-muted-foreground/40",
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <label className="mb-2 block text-sm font-medium" htmlFor="topic">
                主题 / 要点
              </label>
              <Textarea
                id="topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                rows={3}
                placeholder="例如：本周产品更新、行情复盘、新人指南…"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">语气风格</label>
              <div className="flex flex-wrap gap-2">
                {tones.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm transition-colors",
                      tone === t
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">篇幅</label>
              <div className="flex gap-2">
                {lengths.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLength(l)}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-sm transition-colors",
                      length === l
                        ? "border-primary bg-accent/50 font-medium text-accent-foreground"
                        : "border-border text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <Button onClick={handleGenerate} disabled={loading} className="gap-2">
              {loading ? <RefreshCw className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {loading ? "生成中…" : "生成文案"}
            </Button>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>生成结果</CardTitle>
              {variants.length > 0 ? <Badge variant="secondary">{variants.length} 个版本</Badge> : null}
            </CardHeader>
            <CardContent>
              {variants.length === 0 && !loading ? (
                <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Sparkles className="size-6" />
                  </div>
                  <p className="text-sm text-muted-foreground">配置好左侧选项后，点击「生成文案」开始创作</p>
                </div>
              ) : null}

              {loading ? (
                <div className="flex flex-col gap-3 py-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-lg bg-secondary" />
                  ))}
                </div>
              ) : null}

              {variants.length > 0 && !loading ? (
                <div className="flex flex-col gap-2.5">
                  {variants.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActive(i)}
                      className={cn(
                        "rounded-lg border p-3 text-left transition-colors",
                        active === i ? "border-primary bg-accent/40" : "border-border hover:bg-secondary",
                      )}
                    >
                      <div className="mb-1.5 flex items-center gap-2">
                        <Badge variant={active === i ? "default" : "secondary"}>{v.tone}</Badge>
                      </div>
                      <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{v.text}</p>
                    </button>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Telegram 预览</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl bg-[oklch(0.95_0.02_233)] p-4">
                <div className="flex items-start gap-2.5">
                  <EntityAvatar name={chatName} color={chatColor} size={36} />
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-card p-3 shadow-sm">
                    <p className="mb-1 text-sm font-semibold text-primary">{chatName}</p>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-card-foreground">
                      {currentText || "生成后将在此处预览消息效果……"}
                    </p>
                    <div className="mt-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" />0
                      </span>
                      <span>刚刚</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="datetime-local"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                    className="w-auto"
                    aria-label="排期时间"
                  />
                  <Button
                    className="gap-1.5"
                    disabled={!currentText || !chat || !scheduleAt || publishing}
                    onClick={() => handlePublish(true)}
                  >
                    <CalendarClock className="size-4" />
                    加入排期
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-1.5"
                    disabled={!currentText || !chat || publishing}
                    onClick={() => handlePublish(false)}
                  >
                    {publishing ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}
                    立即发布
                  </Button>
                  <Button variant="ghost" className="gap-1.5" disabled={!currentText} onClick={handleCopy}>
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied ? "已复制" : "复制"}
                  </Button>
                </div>
                {notice ? <p className="text-sm text-primary">{notice}</p> : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
