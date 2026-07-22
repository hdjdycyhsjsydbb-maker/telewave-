"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { automationRules, type AutomationRule } from "@/lib/mock-data"
import { Plus, UserPlus, Hash, Shield, Clock, Zap } from "lucide-react"
import { cn } from "@/lib/utils"

const categoryMeta: Record<
  AutomationRule["category"],
  { label: string; icon: typeof UserPlus; color: string }
> = {
  welcome: { label: "欢迎", icon: UserPlus, color: "oklch(0.62 0.13 233)" },
  keyword: { label: "关键词", icon: Hash, color: "oklch(0.68 0.13 160)" },
  antispam: { label: "反垃圾", icon: Shield, color: "oklch(0.65 0.18 25)" },
  schedule: { label: "定时", icon: Clock, color: "oklch(0.75 0.13 85)" },
}

export default function AutomationPage() {
  const [rules, setRules] = useState(automationRules)

  function toggle(id: string) {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)))
  }

  const activeCount = rules.filter((r) => r.enabled).length
  const totalTriggered = rules.reduce((s, r) => s + r.triggered, 0)

  return (
    <>
      <PageHeader
        title="群自动化"
        description="配置自动欢迎、关键词回复、反垃圾与定时消息，让群组 7×24 自动运转。"
        actions={
          <Button className="gap-1.5">
            <Plus className="size-4" />
            新建规则
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Zap className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold">{activeCount}</p>
              <p className="text-sm text-muted-foreground">启用中的规则</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Shield className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold">428</p>
              <p className="text-sm text-muted-foreground">本周拦截垃圾消息</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Zap className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold">{totalTriggered.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground">累计自动触发</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        {rules.map((rule) => {
          const meta = categoryMeta[rule.category]
          const Icon = meta.icon
          return (
            <Card key={rule.id}>
              <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `color-mix(in oklch, ${meta.color} 15%, white)`, color: meta.color }}
                >
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{rule.name}</h3>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: `color-mix(in oklch, ${meta.color} 15%, white)`,
                        color: meta.color,
                      }}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground text-pretty">{rule.description}</p>
                </div>
                <div className="flex items-center gap-6 sm:gap-8">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">触发条件</p>
                    <p className="text-sm font-medium">{rule.trigger}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">已触发</p>
                    <p className="text-sm font-medium">{rule.triggered.toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "hidden text-xs sm:inline",
                        rule.enabled ? "text-[oklch(0.55_0.13_160)]" : "text-muted-foreground",
                      )}
                    >
                      {rule.enabled ? "运行中" : "已暂停"}
                    </span>
                    <Switch checked={rule.enabled} onCheckedChange={() => toggle(rule.id)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}
