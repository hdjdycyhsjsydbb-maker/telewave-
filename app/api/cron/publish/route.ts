import { sendDuePosts } from "@/app/actions/posts"
import { runAgentOnce } from "@/app/actions/pipeline"

// Triggered by Vercel Cron (see vercel.json). Also callable manually for testing.
export async function GET(req: Request) {
  // If a CRON_SECRET is configured, require it (Vercel sends it as a Bearer token).
  const secret = process.env.CRON_SECRET
  if (secret) {
    const auth = req.headers.get("authorization")
    if (auth !== `Bearer ${secret}`) {
      return new Response("Unauthorized", { status: 401 })
    }
  }

  // 1) Send any manually-scheduled posts that are due.
  const posts = await sendDuePosts()
  // 2) Run one autopilot cycle for the AI employee (plans, generates, publishes).
  const agent = await runAgentOnce()

  return Response.json({ ok: true, posts, agent, at: new Date().toISOString() })
}
