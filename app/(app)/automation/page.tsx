import { redirect } from "next/navigation"

// 「群自动化」已并入「AI 员工」页面的「群互动」标签。保留此路由做重定向，
// 避免旧链接 404。
export default function AutomationPage() {
  redirect("/agent")
}
