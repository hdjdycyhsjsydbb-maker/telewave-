"use client"

import { useState } from "react"
import { PageHeader } from "@/components/dashboard/shell"
import { StatusBadge } from "@/components/dashboard/widgets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { entities, scheduleSlots, type PostStatus } from "@/lib/mock-data"
import { ChevronDown, Plus, ChevronLeft, ChevronRight, Clock, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

const weekDays = [
  { label: "周一", date: "7/21" },
  { label: "周二", date: "7/22" },
  { label: "周三", date: "7/23" },
  { label: "周四", date: "7/24" },
  { label: "周五", date: "7/25" },
  { label: "周六", date: "7/26" },
  { label: "周日", date: "7/27" },
]

interface SchedItem {
  day: number
  time: string
  entity: string
  color: string
  title: string
  status: PostStatus
}

const schedule: SchedItem[] = [
  { day: 1, time: "20:00", entity: "TeleWave 官方频道", color: entities[0].avatarColor, title: "产品更新：排期日历上线", status: "scheduled" },
  { day: 2, time: "08:30", entity: "Web3 早知道", color: entities[1].avatarColor, title: "每日早报 + 空投提醒", status: "scheduled" },
  { day: 2, time: "12:00", entity: "独居生活笔记", color: entities[4].avatarColor, title: "快手菜谱与购物清单", status: "scheduled" },
  { day: 3, time: "18:00", entity: "Web3 早知道", color: entities[1].avatarColor, title: "深度长文：理解 Rollup", status: "draft" },
  { day: 4, time: "09:00", entity: "TeleWave 官方频道", color: entities[0].avatarColor, title: "功能教程：群自动化", status: "scheduled" },
  { day: 5, time: "15:00", entity: "空投猎人俱乐部", color: entities[3].avatarColor, title: "周末语音房预告", status: "draft" },
  { day: 5, time: "21:00", entity: "独居生活笔记", color: entities[4].avatarColor, title: "周五夜谈：一个人的仪式感", status: "scheduled" },
  { day: 6, time: "10:00", entity: "Web3 早知道", color: entities[1].avatarColor, title: "周报：本周行情复盘", status: "scheduled" },
]

export default function CalendarPage() {
  const [week, setWeek] = useState("本周 · 7 月 21 - 27 日")

  return (
    <>
      <PageHeader
        title="排期日历"
        description="跨频道统一排期，可视化管理每一条内容的发布时间。"
        actions={
          <Button className="gap-1.5">
            <Plus className="size-4" />
            新建排期
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" aria-label="上一周">
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-40 text-center text-sm font-medium">{week}</span>
              <Button variant="outline" size="icon" aria-label="下一周">
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Button variant="ghost" size="sm" className="gap-1">
              周视图
              <ChevronDown className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((d, idx) => {
                const items = schedule.filter((s) => s.day === idx)
                const isToday = idx === 1
                return (
                  <div key={d.label} className="flex min-h-64 flex-col">
                    <div
                      className={cn(
                        "mb-2 rounded-lg py-1.5 text-center",
                        isToday ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                      )}
                    >
                      <p className="text-xs font-medium">{d.label}</p>
                      <p className="text-sm font-semibold">{d.date}</p>
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5">
                      {items.map((s, i) => (
                        <div
                          key={i}
                          className="cursor-pointer rounded-lg border border-border bg-card p-2 transition-colors hover:border-primary"
                          style={{ borderLeftWidth: 3, borderLeftColor: s.color }}
                        >
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3" />
                            {s.time}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs font-medium leading-snug">{s.title}</p>
                          <div className="mt-1.5">
                            <StatusBadge status={s.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-primary" />
                最佳发布时段
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {scheduleSlots.map((slot) => (
                <div
                  key={slot.time}
                  className="flex items-center justify-between rounded-lg border border-border p-2.5"
                >
                  <div>
                    <p className="text-sm font-medium">{slot.time}</p>
                    <p className="text-xs text-muted-foreground">{slot.label}</p>
                  </div>
                  {slot.recommended ? (
                    <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                      推荐
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">一般</span>
                  )}
                </div>
              ))}
              <p className="mt-1 text-xs text-muted-foreground">基于近 30 天各时段互动率分析</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">本周概况</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">已排期</span>
                <span className="font-semibold">6 条</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">草稿待定</span>
                <span className="font-semibold">2 条</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">覆盖频道</span>
                <span className="font-semibold">4 个</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
