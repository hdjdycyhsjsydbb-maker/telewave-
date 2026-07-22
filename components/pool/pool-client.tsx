"use client"

import { useState, useTransition } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { createTemplate, markTemplateUsed, deleteTemplate } from "@/app/actions/templates"
import { Plus, Repeat, Clock, Copy, Trash2, Layers, X, Check } from "lucide-react"
import { cn } from "@/lib/utils"

type Template = {
  id: number
  title: string
  content: string
  category: string
  usedCount: number
  lastUsedAt: Date | null
}

const CATEGORIES = ["教程", "行情", "互动", "节日", "公告", "其他"]

function timeAgo(d: Date | null) {
  if (!d) return "从未使用"
  const diff = Date.now() - new Date(d).getTime()
  const days = Math.floor(diff / 86400000)
  if (days <= 0) return "今天"
  if (days === 1) return "昨天"
  if (days < 30) return `${days} 天前`
  return `${Math.floor(days / 30)} 个月前`
}

export function PoolClient({ initialTemplates }: { initialTemplates: Template[] }) {
  const [templates, setTemplates] = useState(initialTemplates)
  const [cat, setCat] = useState("全部")
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [category, setCategory] = useState("教程")
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()

  const filterTabs = ["全部", ...CATEGORIES]
  const filtered = cat === "全部" ? templates : templates.filter((t) => t.category === cat)

  async function handleCreate() {
    setError(null)
    const res = await createTemplate({ title, content, category })
    if (!res.ok) {
      setError(res.error ?? "保存失败")
      return
    }
    setTemplates((prev) => [
      { id: Date.now(), title: title.trim(), content: content.trim(), category, usedCount: 0, lastUsedAt: null },
      ...prev,
    ])
    setTitle("")
    setContent("")
    setAdding(false)
  }

  async function handleCopy(t: Template) {
    try {
      await navigator.clipboard.writeText(t.content)
      setCopiedId(t.id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // clipboard may be unavailable; ignore
    }
    startTransition(() => {
      void markTemplateUsed(t.id)
    })
    setTemplates((prev) => prev.map((x) => (x.id === t.id ? { ...x, usedCount: x.usedCount + 1, lastUsedAt: new Date() } : x)))
  }

  function handleDelete(id: number) {
    setTemplates((prev) => prev.filter((t) => t.id !== id))
    startTransition(() => {
      void deleteTemplate(id)
    })
  }

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                cat === c
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        {!adding ? (
          <Button className="gap-1.5" onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            新增模板
          </Button>
        ) : null}
      </div>

      {adding ? (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-4 pt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-medium">新增内容模板</h3>
              <button type="button" onClick={() => setAdding(false)} aria-label="关闭">
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="tpl-title">标题</label>
              <Input id="tpl-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：新人必读上手指南" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="tpl-content">内容</label>
              <Textarea id="tpl-content" value={content} onChange={(e) => setContent(e.target.value)} placeholder="输入可复用的内容正文…" rows={4} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">分类</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm transition-colors",
                      category === c ? "border-primary bg-accent text-accent-foreground" : "border-border text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="flex gap-2">
              <Button onClick={handleCreate}>保存模板</Button>
              <Button variant="outline" onClick={() => setAdding(false)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Layers className="size-7" />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-medium">{cat === "全部" ? "内容池还是空的" : `「${cat}」分类下暂无模板`}</h3>
              <p className="max-w-md text-pretty text-sm text-muted-foreground">
                把常用的开场白、群规、行情复盘等内容沉淀成模板，之后一键复用或加入排期。
              </p>
            </div>
            {!adding ? (
              <Button className="gap-1.5" onClick={() => setAdding(true)}>
                <Plus className="size-4" />
                新增模板
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="transition-colors hover:border-primary">
              <CardContent className="flex h-full flex-col pt-6">
                <div className="mb-2 flex items-center justify-between">
                  <Badge variant="secondary">{item.category}</Badge>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-muted-foreground transition-colors hover:text-destructive"
                    aria-label="删除模板"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <h3 className="text-base font-medium text-balance">{item.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-pretty text-sm text-muted-foreground">{item.content}</p>
                <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Repeat className="size-3.5" />
                    复用 {item.usedCount} 次
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {timeAgo(item.lastUsedAt)}
                  </span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                  <Button size="sm" className="flex-1 gap-1.5" onClick={() => handleCopy(item)}>
                    {copiedId === item.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copiedId === item.id ? "已复制" : "复制内容"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
