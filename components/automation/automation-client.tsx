"use client"

import { useState, useTransition } from "react"
import { Plus, Trash2, MessageSquarePlus, Hash, Sparkles, Zap } from "lucide-react"
import { addWelcomeRule, addKeywordRule, toggleRule, deleteRule } from "@/app/actions/rules"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"

type BotOption = { id: number; username: string | null }
type ChatOption = { id: number; botId: number; chatId: number; title: string | null }
type RuleRow = {
  id: number
  botId: number
  chatId: number | null
  kind: string
  keyword: string | null
  matchType: string | null
  reply: string
  enabled: boolean
  triggerCount: number
}

export function AutomationClient({
  bots,
  chats,
  rules,
}: {
  bots: BotOption[]
  chats: ChatOption[]
  rules: RuleRow[]
}) {
  const [pending, startTransition] = useTransition()
  const [tab, setTab] = useState<"welcome" | "keyword">("welcome")

  const welcomeRules = rules.filter((r) => r.kind === "welcome")
  const keywordRules = rules.filter((r) => r.kind === "keyword")

  function chatLabel(chatId: number | null) {
    if (chatId == null) return "全部会话"
    const c = chats.find((x) => x.chatId === chatId)
    return c?.title || `ID ${chatId}`
  }

  if (bots.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
        <Zap className="size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground text-pretty">
          还没有连接机器人。请先到「频道与群组」页面连接机器人并绑定群组，再回来配置自动化规则。
        </p>
        <a href="/channels" className={buttonVariants({ variant: "outline" })}>
          去连接机器人
        </a>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-1 rounded-lg bg-secondary p-1">
        <button
          type="button"
          onClick={() => setTab("welcome")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === "welcome" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          <MessageSquarePlus className="size-4" />
          欢迎语（{welcomeRules.length}）
        </button>
        <button
          type="button"
          onClick={() => setTab("keyword")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === "keyword" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          <Hash className="size-4" />
          关键词回复（{keywordRules.length}）
        </button>
      </div>

      {tab === "welcome" ? (
        <>
          <Card className="p-5">
            <h2 className="mb-1 text-base font-semibold">新增欢迎语</h2>
            <p className="mb-4 text-sm text-muted-foreground text-pretty">
              新成员加入时自动发送。支持变量：<code className="rounded bg-secondary px-1">{"{name}"}</code>{" "}
              成员名、<code className="rounded bg-secondary px-1">{"{username}"}</code> @用户名、
              <code className="rounded bg-secondary px-1">{"{title}"}</code> 群名。
            </p>
            <form
              action={(fd) => startTransition(() => addWelcomeRule(fd).then(() => undefined))}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <BotSelect bots={bots} />
                <ChatSelect chats={chats} />
              </div>
              <textarea
                name="reply"
                required
                rows={3}
                placeholder="欢迎 {name} 加入 {title}！请阅读群规并友好交流 🎉"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
              <div>
                <Button type="submit" disabled={pending}>
                  <Plus className="size-4" />
                  添加欢迎语
                </Button>
              </div>
            </form>
          </Card>

          <RuleList
            rules={welcomeRules}
            pending={pending}
            onToggle={(id, en) => startTransition(() => toggleRule(id, en).then(() => undefined))}
            onDelete={(id) => startTransition(() => deleteRule(id).then(() => undefined))}
            chatLabel={chatLabel}
            emptyText="还没有欢迎语规则"
          />
        </>
      ) : (
        <>
          <Card className="p-5">
            <h2 className="mb-1 text-base font-semibold">新增关键词回复</h2>
            <p className="mb-4 text-sm text-muted-foreground text-pretty">
              群里出现指定关键词时，机器人自动回复。可选择精确匹配或包含匹配。
            </p>
            <form
              action={(fd) => startTransition(() => addKeywordRule(fd).then(() => undefined))}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <BotSelect bots={bots} />
                <ChatSelect chats={chats} />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex flex-1 flex-col gap-1.5">
                  <label className="text-sm font-medium">触发关键词</label>
                  <Input name="keyword" required placeholder="例如：价格 / 客服 / how to buy" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium">匹配方式</label>
                  <select
                    name="matchType"
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="contains">包含</option>
                    <option value="exact">精确</option>
                  </select>
                </div>
              </div>
              <textarea
                name="reply"
                required
                rows={3}
                placeholder="你好 {name}，这是自动回复内容…"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
              <div>
                <Button type="submit" disabled={pending}>
                  <Plus className="size-4" />
                  添加关键词
                </Button>
              </div>
            </form>
          </Card>

          <RuleList
            rules={keywordRules}
            pending={pending}
            onToggle={(id, en) => startTransition(() => toggleRule(id, en).then(() => undefined))}
            onDelete={(id) => startTransition(() => deleteRule(id).then(() => undefined))}
            chatLabel={chatLabel}
            emptyText="还没有关键词规则"
          />
        </>
      )}
    </div>
  )
}

function BotSelect({ bots }: { bots: BotOption[] }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label className="text-sm font-medium">机器人</label>
      <select name="botId" required className="h-9 rounded-md border border-input bg-background px-3 text-sm">
        {bots.map((b) => (
          <option key={b.id} value={b.id}>
            @{b.username}
          </option>
        ))}
      </select>
    </div>
  )
}

function ChatSelect({ chats }: { chats: ChatOption[] }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label className="text-sm font-medium">应用范围</label>
      <select name="chatId" className="h-9 rounded-md border border-input bg-background px-3 text-sm">
        <option value="">全部已绑定会话</option>
        {chats.map((c) => (
          <option key={c.id} value={c.chatId}>
            {c.title}
          </option>
        ))}
      </select>
    </div>
  )
}

function RuleList({
  rules,
  pending,
  onToggle,
  onDelete,
  chatLabel,
  emptyText,
}: {
  rules: RuleRow[]
  pending: boolean
  onToggle: (id: number, enabled: boolean) => void
  onDelete: (id: number) => void
  chatLabel: (chatId: number | null) => string
  emptyText: string
}) {
  if (rules.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center gap-2 p-10 text-center">
        <Sparkles className="size-7 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </Card>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {rules.map((r) => (
        <Card key={r.id} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {r.keyword && (
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {r.matchType === "exact" ? "精确" : "包含"}：{r.keyword}
                  </span>
                )}
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                  {chatLabel(r.chatId)}
                </span>
                <span className="text-xs text-muted-foreground">已触发 {r.triggerCount} 次</span>
              </div>
              <p className="text-sm text-foreground/90 text-pretty">{r.reply}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={r.enabled} disabled={pending} onCheckedChange={(v) => onToggle(r.id, v)} />
              <button
                type="button"
                onClick={() => onDelete(r.id)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label="删除规则"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
