"use client"

import { useState, useTransition } from "react"
import { Bot, Plus, Radio, MessagesSquare, Trash2, CheckCircle2, AlertCircle, Users } from "lucide-react"
import { addBot, removeBot, addChat, removeChat } from "@/app/actions/bots"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"

type BotRow = {
  id: number
  username: string | null
  displayName: string | null
  webhookActive: boolean
}
type ChatRow = {
  id: number
  botId: number
  chatId: number
  type: string
  title: string | null
  username: string | null
  memberCount: number | null
}

function Notice({ tone, children }: { tone: "ok" | "err"; children: React.ReactNode }) {
  return (
    <div
      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
        tone === "ok"
          ? "border-chart-3/30 bg-chart-3/10 text-chart-3"
          : "border-destructive/30 bg-destructive/10 text-destructive"
      }`}
    >
      {tone === "ok" ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
      )}
      <span>{children}</span>
    </div>
  )
}

export function ChannelsClient({ bots, chats }: { bots: BotRow[]; chats: ChatRow[] }) {
  const [pending, startTransition] = useTransition()
  const [botMsg, setBotMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null)
  const [chatMsg, setChatMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null)

  function handleAddBot(formData: FormData) {
    setBotMsg(null)
    startTransition(async () => {
      const res = await addBot(formData)
      if (res.ok) {
        setBotMsg({
          tone: "ok",
          text: res.webhookActive
            ? `已连接 @${res.username}，Webhook 已激活，可实时响应群消息。`
            : `已连接 @${res.username}，但 Webhook 未激活（部署到公网后自动生效）。`,
        })
      } else {
        setBotMsg({ tone: "err", text: res.error })
      }
    })
  }

  function handleAddChat(formData: FormData) {
    setChatMsg(null)
    startTransition(async () => {
      const res = await addChat(formData)
      if (res.ok) setChatMsg({ tone: "ok", text: `已绑定「${res.title}」` })
      else setChatMsg({ tone: "err", text: res.error })
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Add bot */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bot className="size-5 text-primary" />
          <h2 className="text-base font-semibold">连接机器人</h2>
        </div>
        <p className="mb-4 text-sm text-muted-foreground text-pretty">
          在 Telegram 中通过 @BotFather 创建机器人并复制 Token，粘贴到这里。我们会校验 Token 并注册 Webhook。
        </p>
        <form action={handleAddBot} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-medium">
              显示名称（可选）
            </label>
            <Input id="name" name="name" placeholder="我的运营机器人" />
          </div>
          <div className="flex flex-[2] flex-col gap-1.5">
            <label htmlFor="token" className="text-sm font-medium">
              Bot Token
            </label>
            <Input id="token" name="token" placeholder="123456:ABC-DEF..." required />
          </div>
          <Button type="submit" disabled={pending}>
            <Plus className="size-4" />
            {pending ? "验证中…" : "连接机器人"}
          </Button>
        </form>
        {botMsg && <div className="mt-3">{<Notice tone={botMsg.tone}>{botMsg.text}</Notice>}</div>}

        {bots.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {bots.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Bot className="size-4.5" />
                  </div>
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-medium">{b.displayName || `@${b.username}`}</span>
                    <span className="text-xs text-muted-foreground">
                      @{b.username} ·{" "}
                      {b.webhookActive ? (
                        <span className="text-chart-3">Webhook 已激活</span>
                      ) : (
                        <span className="text-chart-4">Webhook 待激活</span>
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startTransition(() => removeBot(b.id).then(() => setBotMsg(null)))}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label="移除机器人"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Bind chat */}
      <Card id="bind" className="scroll-mt-24 p-5">
        <div className="mb-4 flex items-center gap-2">
          <Radio className="size-5 text-primary" />
          <h2 className="text-base font-semibold">绑定频道</h2>
        </div>
        {bots.length === 0 ? (
          <p className="text-sm text-muted-foreground">请先连接一个机器人。</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground text-pretty">
              先把机器人加入你的频道/群并设为管理员，然后填写 @用户名（公开）或数字 ID（私有）来绑定。
            </p>
            <form action={handleAddChat} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="botId" className="text-sm font-medium">
                  使用机器人
                </label>
                <select
                  id="botId"
                  name="botId"
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  required
                >
                  {bots.map((b) => (
                    <option key={b.id} value={b.id}>
                      @{b.username}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor="chatId" className="text-sm font-medium">
                  频道/群 @用户名 或 ID
                </label>
                <Input id="chatId" name="chatId" placeholder="@my_channel 或 -1001234567890" required />
              </div>
              <Button type="submit" disabled={pending}>
                <Plus className="size-4" />
                {pending ? "读取中…" : "绑定频道"}
              </Button>
            </form>
            {chatMsg && <div className="mt-3">{<Notice tone={chatMsg.tone}>{chatMsg.text}</Notice>}</div>}
          </>
        )}
      </Card>

      {/* Bound chats */}
      <div className="grid gap-4 sm:grid-cols-2">
        {chats.length === 0 ? (
          <Card className="col-span-full flex flex-col items-center justify-center gap-2 p-10 text-center">
            <Radio className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">还没有绑定任何频道或群组</p>
          </Card>
        ) : (
          chats.map((c) => (
            <Card key={c.id} className="flex items-start justify-between gap-3 p-4">
              <div className="flex items-start gap-3">
                <div
                  className={`flex size-11 items-center justify-center rounded-xl ${
                    c.type === "channel" ? "bg-primary/10 text-primary" : "bg-chart-2/10 text-chart-2"
                  }`}
                >
                  {c.type === "channel" ? <Radio className="size-5" /> : <MessagesSquare className="size-5" />}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold">{c.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.username ? `@${c.username}` : `ID ${c.chatId}`} ·{" "}
                    {c.type === "channel" ? "频道" : "群组"}
                  </span>
                  <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3.5" />
                    {(c.memberCount || 0).toLocaleString("zh-CN")} 成员
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  startTransition(() => {
                    void removeChat(c.id)
                  })
                }
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label="解绑"
              >
                <Trash2 className="size-4" />
              </button>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
