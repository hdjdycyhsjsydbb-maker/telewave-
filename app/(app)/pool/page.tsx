"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { contentPool } from "@/lib/mock-data"
import { Plus, Repeat, Clock, Send, CalendarClock, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

const categories = ["全部", "教程", "行情", "互动", "节日", "公告"]

const perfMap = {
  high: { label: "高互动", className: "bg-[oklch(0.94_0.05_160)] text-[oklch(0.45_0.12_160)]" },
  medium: { label: "中等", className: "bg-accent text-accent-foreground" },
  low: { label: "偏低", className: "bg-secondary text-muted-foreground" },
}

export default function PoolPage() {
  const [cat, setCat] = useState("全部")
  const filtered = cat === "全部" ? contentPool : contentPool.filter((c) => c.category === cat)

  return (
    <>
      <PageHeader
        title="常青内容池"
        description="沉淀可复用的优质内容模板，随时一键复用或加入排期。"
        actions={
          <Button className="gap-1.5">
            <Plus className="size-4" />
            新增模板
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {categories.map((c) => (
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const perf = perfMap[item.performance]
          return (
            <Card key={item.id} className="transition-colors hover:border-primary">
              <CardContent className="flex h-full flex-col pt-6">
                <div className="mb-2 flex items-center justify-between">
                  <Badge variant="secondary">{item.category}</Badge>
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", perf.className)}>
                    {perf.label}
                  </span>
                </div>
                <h3 className="text-base font-medium text-balance">{item.title}</h3>
                <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Repeat className="size-3.5" />
                    复用 {item.usedCount} 次
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {item.lastUsed}
                  </span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                  <Button size="sm" className="flex-1 gap-1.5">
                    <CalendarClock className="size-3.5" />
                    排期
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1 gap-1.5">
                    <Send className="size-3.5" />
                    发布
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="mt-6">
        <CardContent className="flex flex-wrap items-center gap-6 pt-6">
          <div className="flex items-center gap-2 text-sm">
            <TrendingUp className="size-4 text-primary" />
            <span className="text-muted-foreground">内容池表现</span>
          </div>
          <div className="text-sm">
            共 <span className="font-semibold">{contentPool.length}</span> 个模板
          </div>
          <div className="text-sm">
            累计复用{" "}
            <span className="font-semibold">
              {contentPool.reduce((sum, c) => sum + c.usedCount, 0)}
            </span>{" "}
            次
          </div>
          <div className="text-sm">
            高互动模板{" "}
            <span className="font-semibold">
              {contentPool.filter((c) => c.performance === "high").length}
            </span>{" "}
            个
          </div>
        </CardContent>
      </Card>
    </>
  )
}
