import Link from "next/link"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar, TypeBadge, BarChart } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { getOverview } from "@/app/actions/overview"
import { Eye, ArrowUpRight, Radio, Send, Zap, Users, Plus } from "lucide-react"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

export default async function OverviewPage() {
  const data = await getOverview()

  const stats = [
    { label: "频道 / 群组", value: `${data.stats.channelCount + data.stats.groupCount}`, hint: `${data.stats.channelCount} 频道 · ${data.stats.groupCount} 群组`, icon: Radio },
    { label: "总成员数", value: formatCompact(data.stats.totalMembers), hint: "已绑定会话合计", icon: Users },
    { label: "已发布内容", value: `${data.stats.publishedCount}`, hint: "累计发送成功", icon: Send },
    { label: "自动化触发", value: `${data.stats.eventCount}`, hint: "欢迎语 / 关键词等", icon: Zap },
  ]

  return (
    <>
      <PageHeader
        title="概览"
        description="所有 Telegram 频道与群组的运营全景，一屏掌握。"
      />

      {!data.hasChats ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Radio className="size-7" />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-medium">还没有连接任何频道或群组</h3>
              <p className="max-w-md text-pretty text-sm text-muted-foreground">
                连接你的 Telegram 机器人并绑定频道 / 群组后，这里会显示真实的成员、发布与自动化数据。
              </p>
            </div>
            <Link href="/channels">
              <Button className="gap-1.5">
                <Plus className="size-4" />
                去连接机器人
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => (
              <Card key={s.label}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                    <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <s.icon className="size-4" />
                    </span>
                  </div>
                  <span className="mt-2 block text-3xl font-semibold tracking-tight">{s.value}</span>
                  <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Activity chart */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>近 7 天自动化活动</CardTitle>
              </CardHeader>
              <CardContent>
                <BarChart data={data.weekly} valueKey="views" formatValue={(v) => `${v}`} />
              </CardContent>
            </Card>

            {/* Managed entities */}
            <Card>
              <CardHeader>
                <CardTitle>我的频道 / 群组</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {data.entities.map((e) => (
                  <div key={e.id} className="flex items-center gap-3">
                    <EntityAvatar name={e.name} color={e.color} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{e.name}</span>
                        <TypeBadge type={e.type} />
                      </div>
                      <span className="text-xs text-muted-foreground">{e.handle}</span>
                    </div>
                    <span className="text-sm font-semibold">{formatCompact(e.members)}</span>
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
                <Link href="/calendar">
                  <Button variant="ghost" size="sm" className="gap-1 text-primary">
                    查看排期
                    <ArrowUpRight className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {data.upcoming.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">暂无排期内容</p>
                ) : (
                  data.upcoming.map((p) => (
                    <div key={p.id} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{p.entity}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{p.time}</span>
                      </div>
                      <p className="line-clamp-2 text-pretty text-sm text-muted-foreground">{p.content}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Recent performance */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>近期发布</CardTitle>
                <Link href="/analytics">
                  <Button variant="ghost" size="sm" className="gap-1 text-primary">
                    全部数据
                    <ArrowUpRight className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {data.recent.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">还没有已发布的内容</p>
                ) : (
                  data.recent.map((p) => (
                    <div key={p.id} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{p.entity}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{p.time}</span>
                      </div>
                      <p className="line-clamp-1 text-pretty text-sm text-muted-foreground">{p.content}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="size-3.5" />
                          {formatCompact(p.views)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </>
  )
}
