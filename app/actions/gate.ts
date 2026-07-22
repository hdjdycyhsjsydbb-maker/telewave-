"use server"

import { redirect } from "next/navigation"
import { signIn, signOut } from "@/lib/gate"

export async function loginAction(_prev: unknown, formData: FormData) {
  const password = String(formData.get("password") || "")
  const ok = await signIn(password)
  if (!ok) {
    return { error: "访问密码错误，请重试" }
  }
  redirect("/")
}

export async function logoutAction() {
  await signOut()
  redirect("/login")
}
