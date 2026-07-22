"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { EntityAvatar, TypeBadge } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { entities, members, type Member } from "@/lib/mock-data"
import {
  Plus,
  Users,
  TrendingUp,
  TrendingDown,
  Settings,
  Circle,
  VolumeX,
  Ban,
  Ellipsis,
} from "lucide-react"
import { cn } from "@/lib/utils"

function formatCompact(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

const roleMap: Record<Member["role"], { label: string; className: string }> = {
  owner: { label: "群主", className: "bg-[oklch(0.94_0.06_85)] text-[oklch(0.5_0.12_85)]" },
  admin: { label: "管理员", className: "bg-accent text-accent-foreground" },
  member: { label: "成员", className: "bg-secondary text-muted-foreground" },
}

const statusMap: Record<Member["status"], { label: string; className: string }> = {
  active: { label: "正常", className: "text-[oklch(0.55_0.13_160)]" },
  muted: { label: "已禁言", className: "text-destructive" },
  warned: { label: "已警告", className: "text-[oklch(0.6_0.15_65)]" },
}

export default function ChannelsPage() {
  const groups = entities.filter((e) => e.type === "group")
  const [activeGroup, setActiveGroup] = useState(groups[0].id)

  return (
    <>
      <PageHeader
        title="频道与群组"
        description="集中管理已接入的 Telegram 频道与群组，以及群成员权限。"
        actions={
          <Button className="gap-1.5">
            <Plus className="size-4" />
            接入新频道
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {entities.map((e) => (
          <Card key={e.id} className="transition-colors hover:border-primary">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <EntityAvatar name={e.name} color={e.avatarColor} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate font-medium">{e.name}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{e.handle}</p>
                </div>
                <TypeBadge type={e.type} />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">订阅 / 成员</p>
                  <p className="text-lg font-semibold">{formatCompact(e.members)}</p>
                </div>
                {e.online ? (
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">在线</p>
                    <p className="inline-flex items-center gap-1 text-lg font-semibold">
                      <Circle className="size-2 fill-[oklch(0.6_0.15_160)] text-[oklch(0.6_0.15_160)]" />
                      {formatCompact(e.online)}
                    </p>
                  </div>
                ) : (
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">周增长</p>
                    <p
                      className={cn(
                        "inline-flex items-center gap-0.5 text-lg font-semibold",
                        e.memberGrowth >= 0 ? "text-[oklch(0.55_0.13_160)]" : "text-destructive",
                      )}
                    >
                      {e.memberGrowth >= 0 ? (
                        <TrendingUp className="size-4" />
                      ) : (
                        <TrendingDown className="size-4" />
                      )}
                      {Math.abs(e.memberGrowth)}%
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-2 border-t border-border pt-3">
                <Button size="sm" variant="outline" className="flex-1 gap-1.5">
                  <Users className="size-3.5" />
                  成员
                </Button>
                <Button size="sm" variant="ghost" className="gap-1.5">
                  <Settings className="size-3.5" />
                  设置
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Member management */}
      <Card className="mt-8">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>成员管理</CardTitle>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroup(g.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                  activeGroup === g.id
                    ? "border-primary bg-accent/50 font-medium"
                    : "border-border text-muted-foreground hover:bg-secondary",
                )}
              >
                <EntityAvatar name={g.name} color={g.avatarColor} size={20} />
                {g.name}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">成员</th>
                  <th className="pb-2 pr-4 font-medium">角色</th>
                  <th className="pb-2 pr-4 font-medium">入群时间</th>
                  <th className="pb-2 pr-4 font-medium">发言数</th>
                  <th className="pb-2 pr-4 font-medium">状态</th>
                  <th className="pb-2 font-medium text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const role = roleMap[m.role]
                  const status = statusMap[m.status]
                  return (
                    <tr key={m.id} className="border-b border-border last:border-0">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                            {m.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-medium">{m.name}</p>
                            <p className="text-xs text-muted-foreground">{m.handle}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", role.className)}>
                          {role.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{m.joined}</td>
                      <td className="py-3 pr-4 font-medium">{m.messages.toLocaleString()}</td>
                      <td className="py-3 pr-4">
                        <span className={cn("inline-flex items-center gap-1 font-medium", status.className)}>
                          <Circle className="size-1.5 fill-current" />
                          {status.label}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                            aria-label="禁言"
                          >
                            <VolumeX className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            aria-label="移出群组"
                          >
                            <Ban className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                            aria-label="更多"
                          >
                            <Ellipsis className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
