"use client"

import Link from "next/link"
import { Menu } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import type { SetupStatus } from "@/lib/setup-status"

export function Topbar({ setup, onMenu }: { setup: SetupStatus; onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-lg p-2 text-foreground hover:bg-secondary lg:hidden"
        aria-label="打开菜单"
      >
        <Menu className="size-5" />
      </button>
      <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
        {setup.ready ? "今天要发的内容，从排期开始。" : "先完成连接、绑定和第一条排期。"}
      </p>
      <Link href={setup.nextHref} className={buttonVariants({ size: "sm" })}>
        {setup.nextLabel}
      </Link>
    </header>
  )
}
