"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { entities } from "@/lib/mock-data"
import { Sparkles, Eye, Heart, Forward, Send, RefreshCw, Copy, CalendarClock } from "lucide-react"
import { cn } from "@/lib/utils"

const tones = ["专业干货", "轻松活泼", "悬念钩子", "数据速报", "情感故事"]
const lengths = ["短推文", "中等", "长文"]

const sampleVariants = [
  {
    tone: "悬念钩子",
    text: "很多人以为 Rollup 只是「以太坊变快了」。\n\n但真相是——它正在悄悄重写整个链上经济的成本结构。\n\n今天用 3 分钟，讲清楚为什么它是未来。👇",
  },
  {
    tone: "数据速报",
    text: "📊 本周链上数据速览\n\n· L2 总锁仓 +12.4%\n· 平均 Gas 费 -38%\n· 活跃地址创近 3 月新高\n\n扩容叙事正在被数据验证。完整解读见评论区。",
  },
  {
    tone: "轻松活泼",
    text: "朋友问我 Rollup 是啥，我说：\n\n就像把一堆快递先打包成一个大箱子，再统一寄出去，省钱又高效 📦\n\n以太坊现在就在这么干，而且效果好到离谱。",
  },
]

export default function StudioPage() {
  const [selected, setSelected] = useState(entities[0].id)
  const [topic, setTopic] = useState("从零理解 Rollup：以太坊扩容的未来")
  const [tone, setTone] = useState(tones[0])
  const [length, setLength] = useState(lengths[1])
  const [generated, setGenerated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)

  const entity = entities.find((e) => e.id === selected) ?? entities[0]

  function handleGenerate() {
    setLoading(true)
    setGenerated(false)
    setTimeout(() => {
      setLoading(false)
      setGenerated(true)
      setActive(0)
    }, 900)
  }

  return (
    <>
      <PageHeader
        title="AI 内容工作室"
        description="输入主题，一键生成适配 Telegram 的多版本文案，并实时预览效果。"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Config panel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>创作配置</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div>
              <label className="mb-2 block text-sm font-medium">发布到</label>
              <div className="flex flex-col gap-1.5">
                {entities.slice(0, 4).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setSelected(e.id)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors",
                      selected === e.id ? "border-primary bg-accent/50" : "border-border hover:bg-secondary",
                    )}
                  >
                    <EntityAvatar name={e.name} color={e.avatarColor} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{e.handle}</p>
                    </div>
                    <span
                      className={cn(
                        "size-4 rounded-full border-2",
                        selected === e.id ? "border-primary bg-primary" : "border-muted-foreground/40",
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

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
          </CardContent>
        </Card>

        {/* Results + preview */}
        <div className="flex flex-col gap-6 lg:col-span-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>生成结果</CardTitle>
              {generated ? <Badge variant="secondary">3 个版本</Badge> : null}
            </CardHeader>
            <CardContent>
              {!generated && !loading ? (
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

              {generated && !loading ? (
                <div className="flex flex-col gap-2.5">
                  {sampleVariants.map((v, i) => (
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
                      <p className="line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{v.text}</p>
                    </button>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Telegram preview */}
          <Card>
            <CardHeader>
              <CardTitle>Telegram 预览</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl bg-[oklch(0.95_0.02_233)] p-4">
                <div className="flex items-start gap-2.5">
                  <EntityAvatar name={entity.name} color={entity.avatarColor} size={36} />
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-card p-3 shadow-sm">
                    <p className="mb-1 text-sm font-semibold text-primary">{entity.name}</p>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-card-foreground">
                      {generated ? sampleVariants[active].text : "生成后将在此处预览消息效果……"}
                    </p>
                    <div className="mt-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" />
                        0
                      </span>
                      <span>刚刚</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button className="gap-1.5" disabled={!generated}>
                  <CalendarClock className="size-4" />
                  加入排期
                </Button>
                <Button variant="outline" className="gap-1.5" disabled={!generated}>
                  <Send className="size-4" />
                  立即发布
                </Button>
                <Button variant="ghost" className="gap-1.5" disabled={!generated}>
                  <Copy className="size-4" />
                  复制
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
