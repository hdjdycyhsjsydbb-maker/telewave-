import { Radio, MessagesSquare, CircleCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ChannelType, PostStatus } from "@/lib/mock-data"

export function EntityAvatar({
  name,
  color,
  size = 40,
}: {
  name: string
  color: string
  size?: number
}) {
  const initial = name.trim().charAt(0)
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ backgroundColor: color, width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {initial}
    </div>
  )
}

export function TypeBadge({ type }: { type: ChannelType }) {
  const isChannel = type === "channel"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
        isChannel ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {isChannel ? <Radio className="size-3" /> : <MessagesSquare className="size-3" />}
      {isChannel ? "频道" : "群组"}
    </span>
  )
}

const statusMap: Record<PostStatus, { label: string; className: string }> = {
  scheduled: { label: "已排期", className: "bg-accent text-accent-foreground" },
  published: { label: "已发布", className: "bg-[oklch(0.94_0.05_160)] text-[oklch(0.45_0.12_160)]" },
  draft: { label: "草稿", className: "bg-secondary text-muted-foreground" },
}

export function StatusBadge({ status }: { status: PostStatus }) {
  const s = statusMap[status]
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", s.className)}>
      {status === "published" ? <CircleCheck className="size-3" /> : null}
      {s.label}
    </span>
  )
}

export function BarChart({
  data,
  valueKey,
  color = "var(--chart-1)",
  formatValue,
}: {
  data: { day: string; views: number; members: number }[]
  valueKey: "views" | "members"
  color?: string
  formatValue?: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => d[valueKey]))
  return (
    <div className="flex h-52 items-stretch justify-between gap-3">
      {data.map((d) => {
        const pct = (d[valueKey] / max) * 100
        return (
          <div key={d.day} className="flex h-full flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end">
              <div
                className="group relative w-full rounded-t-md transition-all hover:opacity-80"
                style={{ height: `${pct}%`, backgroundColor: color, minHeight: 4 }}
              >
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-xs text-background opacity-0 transition-opacity group-hover:opacity-100">
                  {formatValue ? formatValue(d[valueKey]) : d[valueKey]}
                </span>
              </div>
            </div>
            <span className="text-xs text-muted-foreground">{d.day}</span>
          </div>
        )
      })}
    </div>
  )
}
