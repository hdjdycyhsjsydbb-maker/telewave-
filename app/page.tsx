import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar, StatusBadge, TypeBadge, BarChart } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  overviewStats,
  upcomingPosts,
  recentPosts,
  entities,
  weeklyActivity,
} from "@/lib/mock-data"
import { TrendingUp, TrendingDown, Eye, Heart, Forward, Image as ImageIcon, ArrowUpRight } from "lucide-react"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        title="概览"
        description="所有 Telegram 频道与群组的运营全景，一屏掌握。"
        actions={
          <Button variant="outline" className="gap-1.5">
            近 7 天
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewStats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight">{s.value}</span>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                    s.positive ? "text-[oklch(0.55_0.13_160)]" : "text-destructive"
                  }`}
                >
                  {s.positive ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {s.delta}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Activity chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>本周曝光趋势</CardTitle>
            <span className="text-sm text-muted-foreground">总曝光 1.86M</span>
          </CardHeader>
          <CardContent>
            <BarChart data={weeklyActivity} valueKey="views" formatValue={formatCompact} />
          </CardContent>
        </Card>

        {/* Managed entities */}
        <Card>
          <CardHeader>
            <CardTitle>我的频道 / 群组</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {entities.map((e) => (
              <div key={e.id} className="flex items-center gap-3">
                <EntityAvatar name={e.name} color={e.avatarColor} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{e.name}</span>
                    <TypeBadge type={e.type} />
                  </div>
                  <span className="text-xs text-muted-foreground">{e.handle}</span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatCompact(e.members)}</p>
                  <p
                    className={`text-xs ${e.memberGrowth >= 0 ? "text-[oklch(0.55_0.13_160)]" : "text-destructive"}`}
                  >
                    {e.memberGrowth >= 0 ? "+" : ""}
                    {e.memberGrowth}%
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>即将发布</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1 text-primary">
              查看排期
              <ArrowUpRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {upcomingPosts.map((p) => (
              <div key={p.id} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium">{p.entity}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{p.time}</span>
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground text-pretty">{p.content}</p>
                {p.hasMedia ? (
                  <span className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground">
                    <ImageIcon className="size-3.5" />
                    含图片
                  </span>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent performance */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>近期表现</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1 text-primary">
              全部数据
              <ArrowUpRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {recentPosts.map((p) => (
              <div key={p.id} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{p.entity}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{p.time}</span>
                </div>
                <p className="line-clamp-1 text-sm text-muted-foreground text-pretty">{p.content}</p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="size-3.5" />
                    {formatCompact(p.views ?? 0)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="size-3.5" />
                    {formatCompact(p.reactions ?? 0)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Forward className="size-3.5" />
                    {formatCompact(p.forwards ?? 0)}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
