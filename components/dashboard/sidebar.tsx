"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Sparkles,
  CalendarClock,
  Layers,
  IdCard,
  Radio,
  BotMessageSquare,
  ChartColumn,
  FolderKanban,
  Send,
  LogOut,
} from "lucide-react"
import { logoutAction } from "@/app/actions/gate"
import { cn } from "@/lib/utils"

const navGroups = [
  {
    label: "AI 员工",
    items: [
      { href: "/agent", label: "AI 员工", icon: BotMessageSquare },
      { href: "/workspace", label: "工作区", icon: FolderKanban },
    ],
  },
  {
    label: "内容运营",
    items: [
      { href: "/", label: "概览", icon: LayoutDashboard },
      { href: "/cards", label: "角色卡排期", icon: IdCard },
      { href: "/studio", label: "AI 内容工作室", icon: Sparkles },
      { href: "/calendar", label: "排期日历", icon: CalendarClock },
      { href: "/pool", label: "常青内容池", icon: Layers },
    ],
  },
  {
    label: "群组管理",
    items: [
      { href: "/channels", label: "频道与群组", icon: Radio },
    ],
  },
  {
    label: "洞察",
    items: [{ href: "/analytics", label: "数据分析", icon: ChartColumn }],
  },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Send className="size-5 -rotate-45" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-base font-semibold text-sidebar-foreground">TeleWave</span>
          <span className="text-xs text-muted-foreground">Telegram 运营台</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="px-3 pb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4.5 shrink-0" />
                      {item.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
            运
          </div>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-sm font-medium text-sidebar-foreground">运营者</span>
            <span className="truncate text-xs text-muted-foreground">私人工作台</span>
          </div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <LogOut className="size-4.5" />
            退出登录
          </button>
        </form>
      </div>
    </aside>
  )
}
