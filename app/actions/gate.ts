"use server"

import { redirect } from "next/navigation"
import { passwordConfigured, signIn, signOut } from "@/lib/gate"

export async function loginAction(_prev: unknown, formData: FormData) {
  if (!passwordConfigured()) return { error: "访问密码还没设置，暂时不能进入。" }
  const password = String(formData.get("password") || "").trim()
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
