import { redirect } from "next/navigation"
import { isAuthed } from "@/lib/gate"
import { getSetup } from "@/app/actions/setup"
import { DashboardShell } from "@/components/dashboard/shell"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (!(await isAuthed())) redirect("/login")
  const setup = await getSetup()
  return <DashboardShell setup={setup}>{children}</DashboardShell>
}
