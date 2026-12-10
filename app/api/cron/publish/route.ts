import { sendDuePosts } from "@/app/actions/posts"
import { publishDueCards } from "@/app/actions/cards"
import { runAgentOnce } from "@/app/actions/pipeline"

export const dynamic = "force-dynamic"

/**
 * Publish trigger, run on a schedule by Vercel Cron (see vercel.json). Vercel's
 * Pro can run this every 30 minutes. Hobby only runs the first cron once per day.
 *
 * Auth: Vercel Cron automatically sends `Authorization: Bearer <CRON_SECRET>`
 * when CRON_SECRET is set in the project's env vars. A ?secret=<secret> query
 * param is also accepted so you can trigger a run manually from the browser.
 * Both GET and POST are accepted.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const url = new URL(req.url)
    const auth = req.headers.get("authorization")
    const qp = url.searchParams.get("secret")
    const ok = auth === `Bearer ${secret}` || qp === secret
    if (!ok) {
      return new Response("Unauthorized", { status: 401 })
    }
  }

  // 1) Send any manually-scheduled posts that are due.
  const posts = await sendDuePosts()
  // 2) Send prepared character-card posts that are due.
  const cards = await publishDueCards()
  // 3) Run one autopilot cycle for the AI employee (plans, generates, publishes).
  const agent = await runAgentOnce()

  return Response.json({ ok: true, posts, cards, agent, at: new Date().toISOString() })
}

export async function GET(req: Request) {
  return handle(req)
}

export async function POST(req: Request) {
  return handle(req)
}
