import Link from "next/link"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar, TypeBadge, BarChart } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { getOverview } from "@/app/actions/overview"
import { PostDetail } from "@/components/schedule/post-detail"
import { getSetup } from "@/app/actions/setup"
import { Eye, ArrowUpRight, Radio, Send, Zap, Users, Check } from "lucide-react"
import { cn } from "@/lib/utils"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

const steps = [
  {
    key: "bot" as const,
    title: "连接机器人",
    detail: "在 Telegram 找 @BotFather 创建机器人，把 Token 贴到这里。",
    href: "/channels",
    action: "连接机器人",
  },
  {
    key: "chat" as const,
    title: "绑定频道",
    detail: "把机器人加进频道并设为管理员，再填写 @用户名。",
    href: "/channels#bind",
    action: "绑定频道",
  },
  {
    key: "post" as const,
    title: "排第一条内容",
    detail: "写一句话，定在明天早上 9 点发到已绑定的频道。",
    href: "/calendar?when=tomorrow",
    action: "排明天 9 点发",
  },
]

export default async function OverviewPage() {
  const [data, setup] = await Promise.all([getOverview(), getSetup()])
  const done = { bot: setup.hasBot, chat: setup.hasChat, post: setup.hasPost }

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
        description={setup.ready ? "已连接的频道和即将发出的内容。" : "先完成下面三步，其他功能可以先不用。"}
        actions={
          <Link href={setup.nextHref} className={buttonVariants()}>
            {setup.nextLabel}
          </Link>
        }
      />

      {!setup.ready ? (
        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => {
            const complete = done[step.key]
            const current = !complete && steps.slice(0, index).every((item) => done[item.key])
            return (
              <li key={step.key}>
                <Card className={cn(current && "border-primary")}>
                  <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                          complete ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                        )}
                      >
                        {complete ? <Check className="size-4" /> : index + 1}
                      </span>
                      <div>
                        <h2 className="text-base font-medium">{step.title}</h2>
                        <p className="mt-1 text-sm text-muted-foreground text-pretty">{step.detail}</p>
                      </div>
                    </div>
                    {current ? (
                      <Link href={step.href} className={buttonVariants()}>
                        {step.action}
                      </Link>
                    ) : (
                      <span className="text-sm text-muted-foreground">{complete ? "已完成" : "下一步再做"}</span>
                    )}
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ol>
      ) : (
        <>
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
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>近 7 天自动化活动</CardTitle>
              </CardHeader>
              <CardContent>
                {data.stats.eventCount === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">还没有自动化记录。发出内容后这里才会出现。</p>
                ) : (
                  <BarChart data={data.weekly} valueKey="views" formatValue={(v) => `${v}`} />
                )}
              </CardContent>
            </Card>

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
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>即将发布</CardTitle>
                <Link href="/calendar" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  查看排期
                  <ArrowUpRight className="size-4" />
                </Link>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {data.upcoming.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <p className="text-sm text-muted-foreground">还没有排期</p>
                    <Link href="/calendar?when=tomorrow" className={buttonVariants({ size: "sm" })}>
                      排明天 9 点发
                    </Link>
                  </div>
                ) : (
                  data.upcoming.map((p) => (
                    <div key={p.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                      <PostDetail title={p.entity} time={p.time} content={p.content}>
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-foreground">{p.entity}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{p.time}</span>
                        </span>
                        <span className="mt-2 line-clamp-2 text-pretty text-sm text-muted-foreground">{p.content}</span>
                      </PostDetail>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>近期发布</CardTitle>
                <Link href="/analytics" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  全部数据
                  <ArrowUpRight className="size-4" />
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
