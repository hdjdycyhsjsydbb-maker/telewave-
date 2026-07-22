import { redirect } from "next/navigation"
import { isAuthed } from "@/lib/gate"
import { LoginForm } from "@/components/login-form"

export default async function LoginPage() {
  if (await isAuthed()) redirect("/")
  return <LoginForm />
}
