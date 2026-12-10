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
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react"
import { logoutAction } from "@/app/actions/gate"
import { cn } from "@/lib/utils"
import type { SetupStatus } from "@/lib/setup-status"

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
    items: [{ href: "/channels", label: "频道与群组", icon: Radio }],
  },
  {
    label: "洞察",
    items: [{ href: "/analytics", label: "数据分析", icon: ChartColumn }],
  },
]

const extraWhileSetup = navGroups.flatMap((group) => group.items).filter((item) => item.href !== "/")

export function Sidebar({
  setup,
  collapsed = false,
  onToggle,
  onNavigate,
}: {
  setup: SetupStatus
  collapsed?: boolean
  onToggle?: () => void
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className={cn("flex h-16 items-center gap-2.5", collapsed ? "justify-center px-2" : "px-5")}>
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Send className="size-5 -rotate-45" />
        </div>
        {collapsed ? null : (
          <div className="flex min-w-0 flex-1 flex-col leading-none">
            <span className="text-base font-semibold text-sidebar-foreground">TeleWave</span>
            <span className="text-xs text-muted-foreground">Telegram 运营台</span>
          </div>
        )}
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {setup.ready ? (
          navGroups.map((group) => (
            <NavGroup
              key={group.label}
              label={group.label}
              items={group.items}
              pathname={pathname}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))
        ) : (
          <>
            <NavGroup
              label="先完成这三步"
              items={[
                { href: "/", label: "概览", icon: LayoutDashboard },
                { href: setup.nextHref, label: setup.nextLabel, icon: setup.hasChat ? CalendarClock : Radio },
              ]}
              pathname={pathname}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
            {collapsed ? null : (
              <details className="mb-5">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-muted-foreground">
                  更多功能
                </summary>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {extraWhileSetup.map((item) => (
                    <NavLink key={item.href} item={item} pathname={pathname} collapsed={false} onNavigate={onNavigate} />
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        {collapsed ? null : (
          <div className="flex items-center gap-3 rounded-lg px-3 py-2">
            <div className="flex size-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              运
            </div>
            <div className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-sm font-medium text-sidebar-foreground">运营者</span>
              <span className="truncate text-xs text-muted-foreground">私人工作台</span>
            </div>
          </div>
        )}
        <form action={logoutAction}>
          <button
            type="submit"
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
              collapsed ? "justify-center" : "mt-1",
            )}
            aria-label="退出登录"
          >
            <LogOut className="size-4.5" />
            {collapsed ? null : "退出登录"}
          </button>
        </form>
      </div>
    </aside>
  )
}

function NavGroup({
  label,
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  label: string
  items: { href: string; label: string; icon: typeof LayoutDashboard }[]
  pathname: string
  collapsed: boolean
  onNavigate?: () => void
}) {
  return (
    <div className="mb-5">
      {collapsed ? null : (
        <p className="px-3 pb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      )}
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
      </ul>
    </div>
  )
}

function NavLink({
  item,
  pathname,
  collapsed,
  onNavigate,
}: {
  item: { href: string; label: string; icon: typeof LayoutDashboard }
  pathname: string
  collapsed: boolean
  onNavigate?: () => void
}) {
  const path = item.href.split("?")[0].split("#")[0]
  const active = pathname === path
  const Icon = item.icon
  return (
    <li>
      <Link
        href={item.href}
        title={item.label}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          collapsed && "justify-center px-2",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground hover:bg-secondary hover:text-foreground",
        )}
      >
        <Icon className="size-4.5 shrink-0" />
        {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
      </Link>
    </li>
  )
}
