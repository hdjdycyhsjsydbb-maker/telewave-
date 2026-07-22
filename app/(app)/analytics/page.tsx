"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar, BarChart } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { entities, weeklyActivity, overviewStats } from "@/lib/mock-data"
import { TrendingUp, TrendingDown, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

const sources = [
  { label: "频道转发", value: 38 },
  { label: "搜索发现", value: 24 },
  { label: "邀请链接", value: 21 },
  { label: "外部推荐", value: 12 },
  { label: "其他", value: 5 },
]

const metricTabs = ["曝光", "新增成员"] as const

export default function AnalyticsPage() {
  const [metric, setMetric] = useState<(typeof metricTabs)[number]>("曝光")
  const valueKey = metric === "曝光" ? "views" : "members"
  const ranked = [...entities].sort((a, b) => b.members - a.members)
  const maxMembers = ranked[0].members

  return (
    <>
      <PageHeader
        title="数据分析"
        description="跨频道与群组的增长、曝光与互动数据洞察。"
        actions={
          <Button variant="outline" className="gap-1.5">
            近 7 天
            <ChevronDown className="size-4" />
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewStats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight">{s.value}</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 text-xs font-medium",
                    s.positive ? "text-[oklch(0.55_0.13_160)]" : "text-destructive",
                  )}
                >
                  {s.positive ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {s.delta}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>趋势分析</CardTitle>
            <div className="flex gap-1 rounded-lg bg-secondary p-1">
              {metricTabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMetric(t)}
                  className={cn(
                    "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                    metric === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <BarChart
              data={weeklyActivity}
              valueKey={valueKey}
              formatValue={metric === "曝光" ? formatCompact : (v) => `+${v}`}
              color={metric === "曝光" ? "var(--chart-1)" : "var(--chart-3)"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>粉丝来源</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {sources.map((s) => (
              <div key={s.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{s.label}</span>
                  <span className="font-medium">{s.value}%</span>
                </div>
                <Progress value={s.value} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>频道 / 群组排行</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {ranked.map((e, i) => (
            <div key={e.id} className="flex items-center gap-3">
              <span className="w-5 text-center text-sm font-semibold text-muted-foreground">{i + 1}</span>
              <EntityAvatar name={e.name} color={e.avatarColor} size={36} />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{e.name}</span>
                  <span className="shrink-0 text-sm font-semibold">{formatCompact(e.members)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(e.members / maxMembers) * 100}%`,
                      backgroundColor: e.avatarColor,
                    }}
                  />
                </div>
              </div>
              <span
                className={cn(
                  "w-14 shrink-0 text-right text-xs font-medium",
                  e.memberGrowth >= 0 ? "text-[oklch(0.55_0.13_160)]" : "text-destructive",
                )}
              >
                {e.memberGrowth >= 0 ? "+" : ""}
                {e.memberGrowth}%
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
