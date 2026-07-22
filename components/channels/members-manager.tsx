"use client"

import { useEffect, useState, useTransition } from "react"
import { Users, VolumeX, Volume2, Ban, RotateCcw, AlertCircle } from "lucide-react"
import { Card } from "@/components/ui/card"
import { getMembers, banMember, unbanMember, muteMember, unmuteMember, type MemberRow } from "@/app/actions/members"

type ChatOpt = { id: number; title: string | null; username: string | null; chatId: number }

const statusLabel: Record<string, { text: string; className: string }> = {
  active: { text: "正常", className: "bg-chart-3/10 text-chart-3" },
  muted: { text: "已禁言", className: "bg-chart-4/15 text-chart-4" },
  banned: { text: "已移出", className: "bg-destructive/10 text-destructive" },
}

export function MembersManager({ chats }: { chats: ChatOpt[] }) {
  const [selected, setSelected] = useState<number | null>(chats[0]?.id ?? null)
  const [rows, setRows] = useState<MemberRow[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (selected == null) return
    setLoading(true)
    getMembers(selected)
      .then(setRows)
      .catch(() => setErr("加载成员失败"))
      .finally(() => setLoading(false))
  }, [selected])

  function act(fn: (id: number) => Promise<{ ok: boolean; error?: string }>, id: number) {
    setErr(null)
    startTransition(async () => {
      const res = await fn(id)
      if (!res.ok) setErr(res.error ?? "操作失败")
      if (selected != null) setRows(await getMembers(selected))
    })
  }

  if (chats.length === 0) return null

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-primary" />
          <h2 className="text-base font-semibold">成员管理</h2>
        </div>
        <select
          value={selected ?? ""}
          onChange={(e) => setSelected(Number(e.target.value))}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {chats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title || (c.username ? `@${c.username}` : `会话 ${c.chatId}`)}
            </option>
          ))}
        </select>
      </div>

      <p className="mb-4 text-sm text-muted-foreground text-pretty">
        Telegram 机器人无法获取全部成员名单，这里显示的是机器人已观察到的成员（新加入或发过言的成员）。禁言 / 移出会通过 Bot
        API 真实执行，需机器人具备管理员权限。
      </p>

      {err && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">加载中…</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          暂无观察到的成员。当有人加入或在群内发言后，会出现在这里。
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {rows.map((m) => {
            const s = statusLabel[m.status] ?? statusLabel.active
            return (
              <div key={m.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex size-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-muted-foreground">
                  {(m.name || "?").trim().charAt(0)}
                </div>
                <div className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-sm font-medium text-foreground">
                    {m.name || "未知成员"}
                    {m.username ? <span className="text-muted-foreground"> @{m.username}</span> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">{m.messageCount} 条消息</span>
                </div>
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.text}</span>
                <div className="flex items-center gap-1">
                  {m.status === "muted" ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => act(unmuteMember, m.id)}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                    >
                      <Volume2 className="size-3.5" />
                      解禁
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pending || m.status === "banned"}
                      onClick={() => act(muteMember, m.id)}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                    >
                      <VolumeX className="size-3.5" />
                      禁言
                    </button>
                  )}
                  {m.status === "banned" ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => act(unbanMember, m.id)}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                    >
                      <RotateCcw className="size-3.5" />
                      解封
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => act(banMember, m.id)}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                    >
                      <Ban className="size-3.5" />
                      移出
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
