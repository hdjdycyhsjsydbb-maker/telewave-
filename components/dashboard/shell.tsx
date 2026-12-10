import type { ReactNode } from "react"
import { AppFrame } from "@/components/dashboard/app-frame"
import type { SetupStatus } from "@/lib/setup-status"

export function DashboardShell({ setup, children }: { setup: SetupStatus; children: ReactNode }) {
  return <AppFrame setup={setup}>{children}</AppFrame>
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground text-pretty">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}
