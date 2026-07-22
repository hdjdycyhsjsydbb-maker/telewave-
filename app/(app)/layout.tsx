import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { DashboardShell } from "@/components/dashboard/shell"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/sign-in")
  return (
    <DashboardShell user={{ name: session.user.name, email: session.user.email }}>{children}</DashboardShell>
  )
}
