import { redirect } from "next/navigation"
import { isAuthed } from "@/lib/gate"
import { DashboardShell } from "@/components/dashboard/shell"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (!(await isAuthed())) redirect("/login")
  return <DashboardShell>{children}</DashboardShell>
}
