"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { deleteCardPost, previewCharacterCards, publishCardNow, queuePreparedCards, rewriteCardPost, updateCardPost } from "@/app/actions/cards"
import { parseCardButtons, TAVERN_URL } from "@/lib/card-format"

type ChatOption = {
  id: number
  botId: number
  chatId: number
  title: string | null
  username: string | null
}

type CardPost = {
  id: number
  name: string | null
  rawText: string
  content: string | null
  inviteLinks: string
  chatTitle: string | null
  scheduledAt: string
  status: string
  error: string | null
}

const INTERVALS = [3, 4, 6, 8, 12, 24]

function nextSlotValue() {
  const peaks = [12.5, 18.5, 21.5]
  const now = new Date()
  const hour = now.getHours() + now.getMinutes() / 60
  const next = peaks.find((peak) => peak > hour + 0.25) ?? peaks[0] + 24
  const when = new Date(now)
  if (next >= 24) when.setDate(when.getDate() + 1)
  when.setHours(Math.floor(next % 24), Math.round((next % 1) * 60), 0, 0)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T${pad(when.getHours())}:${pad(when.getMinutes())}`
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function CardButtons({ raw }: { raw: string }) {
  const buttons = parseCardButtons(raw)
  if (buttons.length === 0) return null
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${Math.min(buttons.length, 3)}, minmax(0, 1fr))` }}
    >
      {buttons.map((button) => (
        <a
          key={`${button.text}-${button.url}`}
          href={button.url}
          target="_blank"
          rel="noreferrer"
          className="truncate rounded-md bg-secondary px-3 py-2 text-center text-sm text-secondary-foreground"
        >
          {button.text}
        </a>
      ))}
    </div>
  )
}

const STATUS: Record<string, string> = {
  ready: "待发布",
  sending: "发送中",
  sent: "已发布",
  failed: "失败",
}

export function CardsClient({
  chats,
  posts,
}: {
  chats: ChatOption[]
  posts: CardPost[]
}) {
  const router = useRouter()
  const [raw, setRaw] = useState("")
  const [previews, setPreviews] = useState<{ name: string; post: string; inviteLinks: string; rawText: string }[]>([])
  const [target, setTarget] = useState(chats[0] ? `${chats[0].botId}:${chats[0].chatId}` : "")
  const [startAt, setStartAt] = useState(nextSlotValue)
  const [interval, setIntervalHours] = useState(6)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})

  const count = useMemo(() => (raw.trim() ? raw.split(/\n\s*---\s*\n/).filter((part) => part.trim()).length : 0), [raw])

  async function handlePreview() {
    setBusy(true)
    setError(null)
    setNotice(null)
    const res = await previewCharacterCards(raw)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setPreviews(res.cards)
    setNotice(`已优化 ${res.cards.length} 张。看完预览，再点加入排期。`)
  }

  async function handleQueue() {
    const [botId, chatId] = target.split(":").map(Number)
    if (!botId || !chatId) {
      setError("先选择要发到的频道")
      return
    }
    if (previews.length === 0) {
      setError("先优化预览，确认文案后再加入排期。")
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    const res = await queuePreparedCards({
      cards: previews,
      botId,
      chatId,
      startAt: new Date(startAt).toISOString(),
      intervalHours: interval,
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setRaw("")
    setPreviews([])
    setNotice(`已排入 ${res.queued} 条。发出前还可以改文案。`)
    router.refresh()
  }

  async function save(id: number) {
    const content = drafts[id]
    if (content == null) return
    const res = await updateCardPost(id, content)
    if (!res.ok) setError(res.error)
    else router.refresh()
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle>提前准备</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
            把网页上复制的角色卡贴进来，多张可以连着贴。先点优化预览，确认名称、热度、详情、参数和标签，再加入排期。打开卡片用每张卡自己的链接。启动酒馆固定为 {TAVERN_URL}。
          </p>

          {chats.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              还没有绑定频道。先到
              <a href="/channels" className="mx-1 font-medium text-primary hover:underline">
                频道与群组
              </a>
              连接机器人。
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-foreground" htmlFor="card-target">
                发布到
              </label>
              <Select value={target} onValueChange={(value) => setTarget(value ?? "")}>
                <SelectTrigger id="card-target">
                  <SelectValue placeholder="选择频道" />
                </SelectTrigger>
                <SelectContent>
                  {chats.map((chat) => (
                    <SelectItem key={chat.id} value={`${chat.botId}:${chat.chatId}`}>
                      {chat.title ?? chat.username ?? String(chat.chatId)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-foreground" htmlFor="card-raw">
              角色卡原文{count > 0 ? ` · ${count} 张` : ""}
            </label>
            <Textarea
              id="card-raw"
              value={raw}
              placeholder={"角色卡名称\n123.4 万 热度\n\n详情\n\n平均消耗 1,200\n标签\nhttps://打开这张卡的链接"}
              onChange={(e) => {
                setRaw(e.target.value)
                setPreviews([])
              }}
              className="min-h-56"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-foreground" htmlFor="card-start">
                第一条发出时间
              </label>
              <Input id="card-start" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">间隔</span>
              <div className="flex flex-wrap gap-2">
                {INTERVALS.map((hours) => (
                  <Button
                    key={hours}
                    type="button"
                    size="sm"
                    variant={interval === hours ? "default" : "secondary"}
                    onClick={() => setIntervalHours(hours)}
                  >
                    {hours} 小时
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            时间按你电脑的本地时间选，展示按北京时间。默认会落到 12:30、18:30 或 21:30，这是频道打开率较高的三个点。部署后每 30 分钟检查一次到期帖；Hobby 套餐每天只会跑一次。
          </p>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p className="text-sm text-foreground">{notice}</p> : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy || !raw.trim()} onClick={handlePreview}>
              {busy ? "正在优化…" : "优化预览"}
            </Button>
            <Button type="button" variant="secondary" disabled={busy || chats.length === 0 || previews.length === 0} onClick={handleQueue}>
              加入排期
            </Button>
          </div>
          {previews.length > 0 ? (
            <div className="flex flex-col gap-3">
              {previews.map((preview, index) => (
                <div key={`${preview.name}-${index}`} className="flex flex-col gap-2 rounded-md border border-border p-3">
                  <p className="text-sm font-medium text-foreground">{preview.name}</p>
                  <Textarea
                    value={preview.post}
                    onChange={(e) =>
                      setPreviews((current) => current.map((item, i) => (i === index ? { ...item, post: e.target.value } : item)))
                    }
                    className="min-h-40 whitespace-pre-wrap font-sans leading-relaxed"
                    aria-label={`${preview.name}的预览`}
                  />
                  <CardButtons raw={preview.inviteLinks} />
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4 xl:col-span-3">
        {posts.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-sm text-muted-foreground">还没有排期。贴入角色卡后，改好的帖子会出现在这里，发出前可以改。</CardContent>
          </Card>
        ) : (
          posts.map((post) => {
            const value = drafts[post.id] ?? post.content ?? ""
            const locked = post.status === "sent" || post.status === "sending"
            return (
              <Card key={post.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{post.name || "未命名角色"}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatWhen(post.scheduledAt)} · {post.chatTitle ?? "频道"}
                    </p>
                  </div>
                  <Badge variant={post.status === "failed" ? "destructive" : "secondary"}>{STATUS[post.status] ?? post.status}</Badge>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Textarea
                    value={value}
                    disabled={locked}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    className="min-h-48 whitespace-pre-wrap font-sans leading-relaxed"
                    aria-label={`${post.name || "角色卡"}的发布文案`}
                  />
                  <CardButtons raw={post.inviteLinks} />
                  {post.error ? <p className="text-sm text-destructive">{post.error}</p> : null}
                  <details className="text-sm text-muted-foreground">
                    <summary className="cursor-pointer">查看原文</summary>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed">{post.rawText}</p>
                  </details>
                  {!locked ? (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="secondary" onClick={() => save(post.id)}>
                        保存修改
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const res = await rewriteCardPost(post.id)
                          if (!res.ok) setError(res.error)
                          else {
                            setDrafts((prev) => ({ ...prev, [post.id]: res.content }))
                            router.refresh()
                          }
                        }}
                      >
                        重新优化
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          const res = await publishCardNow(post.id)
                          if (!res.ok) setError(res.error ?? "发布失败")
                          else router.refresh()
                        }}
                      >
                        现在发布
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={async () => {
                        await deleteCardPost(post.id)
                        router.refresh()
                      }}>
                        删除
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
