"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/dashboard/shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import Image from "next/image"
import { Plus, ChevronLeft, ChevronRight, Clock, Sparkles, Send, X, ImageIcon, Loader2, Bot } from "lucide-react"
import { cn } from "@/lib/utils"
import { createPost, publishNow, deletePost, generateImagesForPost } from "@/app/actions/posts"
import { deleteCardPost, publishCardNow } from "@/app/actions/cards"
import { publishDraft, deleteDraft } from "@/app/actions/pipeline"
import { PostDetail } from "@/components/schedule/post-detail"

export type CalendarChat = {
  id: number
  botId: number
  chatId: number
  title: string | null
  username: string | null
}

export type CalendarPost = {
  id: number
  source: "manual" | "ai" | "card"
  kind?: string
  chatId: number
  chatTitle: string | null
  content: string
  imageUrls: string | null
  scheduledAt: string | null
  status: string
  sentAt: string | null
}

const palette = [
  "oklch(0.62 0.13 233)",
  "oklch(0.68 0.13 160)",
  "oklch(0.75 0.13 85)",
  "oklch(0.65 0.18 25)",
  "oklch(0.72 0.12 200)",
]

const slots = [
  { time: "08:00", label: "早高峰", recommended: true },
  { time: "12:00", label: "午间", recommended: true },
  { time: "18:00", label: "晚高峰", recommended: true },
  { time: "22:00", label: "睡前", recommended: false },
]

function startOfWeek(base: Date) {
  const d = new Date(base)
  const day = (d.getDay() + 6) % 7 // Monday = 0
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - day)
  return d
}

const dayLabels = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]

/** Count attached images from a post's stored imageUrls JSON. */
function imageCountOf(imageUrls: string | null): number {
  if (!imageUrls) return 0
  try {
    const parsed = JSON.parse(imageUrls)
    return Array.isArray(parsed) ? parsed.filter((p) => typeof p === "string" && p).length : 0
  } catch {
    return 0
  }
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    scheduled: { label: "已排期", className: "bg-accent text-accent-foreground" },
    sending: { label: "发送中", className: "bg-secondary text-muted-foreground" },
    sent: { label: "已发布", className: "bg-[oklch(0.94_0.05_160)] text-[oklch(0.45_0.12_160)]" },
    failed: { label: "失败", className: "bg-[oklch(0.94_0.05_25)] text-[oklch(0.5_0.18_25)]" },
  }
  const s = map[status] ?? map.scheduled
  return (
    <span className={cn("inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium", s.className)}>
      {s.label}
    </span>
  )
}

function tomorrowNine() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:00`
}

export function CalendarClient({
  chats,
  posts,
  startTomorrow = false,
}: {
  chats: CalendarChat[]
  posts: CalendarPost[]
  startTomorrow?: boolean
}) {
  const router = useRouter()
  const [weekOffset, setWeekOffset] = useState(0)
  const [composing, setComposing] = useState(startTomorrow && chats.length > 0)
  const [pending, startTransition] = useTransition()
  const [chatId, setChatId] = useState<string>(chats[0] ? String(chats[0].id) : "")
  const [content, setContent] = useState("")
  const [when, setWhen] = useState(startTomorrow ? tomorrowNine() : "")
  const [error, setError] = useState<string | null>(null)
  const [imageCount, setImageCount] = useState(1)
  const [images, setImages] = useState<string[]>([])
  const [genImages, startGenImages] = useTransition()
  const [imageError, setImageError] = useState<string | null>(null)

  const weekStart = useMemo(() => {
    const s = startOfWeek(new Date())
    s.setDate(s.getDate() + weekOffset * 7)
    return s
  }, [weekOffset])

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart)
        d.setDate(d.getDate() + i)
        return d
      }),
    [weekStart],
  )

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const colorFor = (cid: number) => palette[Math.abs(cid) % palette.length]

  function postsForDay(day: Date) {
    return posts
      .filter((p) => {
        const ref = p.scheduledAt ?? p.sentAt
        if (!ref) return false
        const d = new Date(ref)
        return (
          d.getFullYear() === day.getFullYear() &&
          d.getMonth() === day.getMonth() &&
          d.getDate() === day.getDate()
        )
      })
      .sort((a, b) => {
        const ta = new Date(a.scheduledAt ?? a.sentAt ?? 0).getTime()
        const tb = new Date(b.scheduledAt ?? b.sentAt ?? 0).getTime()
        return ta - tb
      })
  }

  const scheduledCount = posts.filter((p) => p.status === "scheduled").length
  const sentCount = posts.filter((p) => p.status === "sent").length
  const chatCount = new Set(posts.map((p) => p.chatId)).size

  function handleGenerateImages() {
    setImageError(null)
    if (!content.trim()) {
      setImageError("请先填写内容，AI 才能据此配图")
      return
    }
    startGenImages(async () => {
      const res = await generateImagesForPost(content, imageCount)
      if (!res.ok) {
        setImageError(res.error)
        return
      }
      setImages(res.images)
    })
  }

  function handleCreate() {
    setError(null)
    const chat = chats.find((c) => String(c.id) === chatId)
    if (!chat) return setError("请选择频道/群")
    if (!content.trim()) return setError("请填写内容")
    if (!when) return setError("请选择发布时间")
    startTransition(async () => {
      const res = await createPost({
        botId: chat.botId,
        chatId: chat.chatId,
        chatTitle: chat.title ?? undefined,
        content,
        imageUrls: images.length > 0 ? images : null,
        scheduledAt: new Date(when).toISOString(),
      })
      if (!res.ok) {
        setError(res.error ?? "创建排期失败")
        return
      }
      setContent("")
      setWhen("")
      setImages([])
      setImageError(null)
      setComposing(false)
    })
  }

  // Publish/delete route to the right backend depending on the item's source
  // (manual calendar posts vs. AI-employee drafts).
  function doPublish(p: CalendarPost) {
    startTransition(async () => {
      if (p.source === "ai") await publishDraft(p.id)
      else if (p.source === "card") await publishCardNow(p.id)
      else await publishNow(p.id)
      router.refresh()
    })
  }
  function doDelete(p: CalendarPost) {
    setError(null)
    startTransition(async () => {
      const res =
        p.source === "ai"
          ? await deleteDraft(p.id)
          : p.source === "card"
            ? await deleteCardPost(p.id)
            : await deletePost(p.id)
      if (!res.ok) {
        setError(res.error ?? "删除失败")
        return
      }
      router.refresh()
    })
  }

  const weekTitle = `${weekStart.getMonth() + 1} 月 ${weekStart.getDate()} 日起`

  return (
    <>
      <PageHeader
        title="排期日历"
        description="跨频道统一排期，到点由后台定时任务自动发布到 Telegram。"
        actions={
          chats.length === 0 ? (
            <a href="/channels" className={buttonVariants()}>去绑定频道</a>
          ) : (
            <Button
              className="gap-1.5"
              onClick={() => {
                if (composing) {
                  setComposing(false)
                  return
                }
                setWhen(tomorrowNine())
                setComposing(true)
              }}
            >
              {composing ? <X className="size-4" /> : <Plus className="size-4" />}
              {composing ? "取消" : "排明天 9 点发"}
            </Button>
          )
        }
      />

      {chats.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="max-w-md text-sm text-muted-foreground text-pretty">
              还没有绑定频道。先连接机器人并绑定频道，再排明天 9 点的内容。
            </p>
            <a href="/channels" className={buttonVariants()}>去绑定频道</a>
          </CardContent>
        </Card>
      ) : null}

      {composing ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">新建排期</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">发布到</label>
                <Select value={chatId} onValueChange={(v) => setChatId(v ?? "")}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择频道/群" />
                  </SelectTrigger>
                  <SelectContent>
                    {chats.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.title ?? (c.username ? `@${c.username}` : `会话 ${c.chatId}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">发布时间</label>
                <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">内容</label>
              <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="输入要发布到频道的内容…" />
            </div>

            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">配图</span>
                <div className="flex gap-1">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setImageCount(n)}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs transition-colors",
                        imageCount === n
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground hover:bg-secondary",
                      )}
                    >
                      {n} 张
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleGenerateImages}
                  disabled={genImages || !content.trim()}
                >
                  {genImages ? <Loader2 className="size-3.5 animate-spin" /> : <ImageIcon className="size-3.5" />}
                  {genImages ? "生成中…" : "AI 生成配图"}
                </Button>
                {images.length > 0 ? (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => setImages([])}
                  >
                    清除
                  </button>
                ) : null}
              </div>
              {images.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {images.map((p, i) => (
                    <div key={p} className="relative aspect-video w-24 overflow-hidden rounded-md border border-border">
                      <Image
                        src={`/api/media?pathname=${encodeURIComponent(p)}`}
                        alt={`配图 ${i + 1}`}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">可选。多张配图会以相册形式随帖子一起发布。</p>
              )}
              {imageError ? <p className="text-xs text-destructive">{imageError}</p> : null}
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="flex items-center gap-2">
              <Button onClick={handleCreate} disabled={pending} className="gap-1.5">
                <Clock className="size-4" />
                {pending ? "保存中…" : when.endsWith("T09:00") ? "排明天 9 点发" : "加入排期"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {chats.length > 0 ? <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" aria-label="上一周" onClick={() => setWeekOffset((w) => w - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-32 text-center text-sm font-medium">{weekTitle}</span>
              <Button variant="outline" size="icon" aria-label="下一周" onClick={() => setWeekOffset((w) => w + 1)}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
            {weekOffset !== 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)}>
                回到本周
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {days.map((day, idx) => {
                const items = postsForDay(day)
                const isToday = day.getTime() === today.getTime()
                return (
                  <div key={idx} className="flex min-h-64 flex-col">
                    <div
                      className={cn(
                        "mb-2 rounded-lg py-1.5 text-center",
                        isToday ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                      )}
                    >
                      <p className="text-xs font-medium">{dayLabels[idx]}</p>
                      <p className="text-sm font-semibold">
                        {day.getMonth() + 1}/{day.getDate()}
                      </p>
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5">
                      {items.map((p) => {
                        const ref = p.scheduledAt ?? p.sentAt
                        const time = ref
                          ? new Date(ref).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
                          : ""
                        return (
                          <div
                            key={`${p.source}-${p.id}`}
                            className="group rounded-lg border border-border bg-card p-2"
                            style={{ borderLeftWidth: 3, borderLeftColor: colorFor(p.chatId) }}
                          >
                            <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="size-3" />
                                {time}
                              </span>
                              <span className="flex items-center gap-1">
                                {p.source === "ai" && p.kind === "promo" ? (
                                  <span className="rounded bg-primary/10 px-1 py-0.5 text-[10px] font-medium text-primary">推广</span>
                                ) : null}
                                {p.source === "ai" ? (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-accent px-1 py-0.5 text-[10px] font-medium text-accent-foreground">
                                    <Bot className="size-3" />
                                    AI
                                  </span>
                                ) : null}
                              </span>
                            </div>
                            <PostDetail
                              title={p.chatTitle ?? "频道"}
                              time={time || "待定"}
                              content={p.content}
                              onDelete={() => doDelete(p)}
                            >
                              <span className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-foreground">{p.content}</span>
                            </PostDetail>
                            {(() => {
                              const n = imageCountOf(p.imageUrls)
                              return n > 0 ? (
                                <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                  <ImageIcon className="size-3" />
                                  {n} 图
                                </span>
                              ) : null
                            })()}
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{p.chatTitle}</p>
                            <div className="mt-1.5 flex items-center justify-between">
                              <StatusPill status={p.status} />
                              {p.status === "scheduled" || p.status === "failed" ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    aria-label="立即发布"
                                    className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-primary"
                                    onClick={() => doPublish(p)}
                                  >
                                    <Send className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    className="rounded px-1.5 py-0.5 text-[11px] text-destructive hover:bg-secondary"
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      doDelete(p)
                                    }}
                                  >
                                    删除
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-primary" />
                最佳发布时段
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {slots.map((slot) => (
                <div key={slot.time} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                  <div>
                    <p className="text-sm font-medium">{slot.time}</p>
                    <p className="text-xs text-muted-foreground">{slot.label}</p>
                  </div>
                  {slot.recommended ? (
                    <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">推荐</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">一般</span>
                  )}
                </div>
              ))}
              <p className="mt-1 text-xs text-muted-foreground">基于常见活跃时段的经验推荐</p>
            </CardContent>
          </Card>

          {scheduledCount + sentCount === 0 ? null : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">总体概况</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">待发布</span>
                  <span className="font-semibold">{scheduledCount} 条</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">已发布</span>
                  <span className="font-semibold">{sentCount} 条</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">覆盖频道</span>
                  <span className="font-semibold">{chatCount} 个</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div> : null}
    </>
  )
}
