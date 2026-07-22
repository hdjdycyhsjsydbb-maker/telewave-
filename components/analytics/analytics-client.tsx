"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { BarChart } from "@/components/dashboard/widgets"
import { EntityAvatar } from "@/components/dashboard/widgets"
import { TrendingUp, TrendingDown } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Analytics } from "@/app/actions/analytics"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

export function AnalyticsClient({ data }: { data: Analytics }) {
  const { stats, daily, hasActivity, breakdown, ranking } = data
  const maxMembers = Math.max(1, ...ranking.map((r) => r.members))

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight">{s.value}</span>
                {s.delta ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 text-xs font-medium",
                      s.positive ? "text-[oklch(0.55_0.13_160)]" : "text-destructive",
                    )}
                  >
                    {s.positive ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                    {s.delta}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>近 7 天活动</CardTitle>
          </CardHeader>
          <CardContent>
            {hasActivity ? (
              <BarChart data={daily} valueKey="views" formatValue={(v) => `${v}`} />
            ) : (
              <div className="flex h-52 flex-col items-center justify-center gap-2 text-center">
                <p className="text-sm font-medium text-foreground">暂无活动数据</p>
                <p className="text-sm text-muted-foreground">
                  机器人触发欢迎语、关键词回复或发布内容后，这里会显示每日活动。
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>事件构成</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {breakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">暂无事件</p>
            ) : (
              breakdown.map((b) => (
                <div key={b.label}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{b.label}</span>
                    <span className="font-medium">{b.value}%</span>
                  </div>
                  <Progress value={b.value} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>频道 / 群组排行</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {ranking.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              暂无绑定的频道或群，请先在「频道与群组」页连接机器人并绑定会话。
            </p>
          ) : (
            ranking.map((e, i) => (
              <div key={e.id} className="flex items-center gap-3">
                <span className="w-5 text-center text-sm font-semibold text-muted-foreground">{i + 1}</span>
                <EntityAvatar name={e.title} color={e.color} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{e.title}</span>
                    <span className="shrink-0 text-sm font-semibold">{formatCompact(e.members)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(e.members / maxMembers) * 100}%`, backgroundColor: e.color }}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </>
  )
}
