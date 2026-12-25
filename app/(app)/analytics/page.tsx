import { PageHeader } from "@/components/dashboard/shell"
import { SetupEmpty } from "@/components/dashboard/setup-empty"
import { AnalyticsClient } from "@/components/analytics/analytics-client"
import { getAnalytics } from "@/app/actions/analytics"
import { getSetup } from "@/app/actions/setup"

export default async function AnalyticsPage() {
  const setup = await getSetup()

  return (
    <>
      <PageHeader title="数据分析" description="有真实发布和自动化记录后，这里才显示数字。" />
      {!setup.hasChat ? (
        <SetupEmpty
          title="还没有连接频道"
          description="先连接机器人并绑定频道。没有频道时，这里不会显示一排 0。"
          href={setup.nextHref}
          action={setup.nextLabel}
        />
      ) : !setup.hasPost ? (
        <SetupEmpty
          title="还没有发布记录"
          description="排一条明天早上 9 点的内容。发出去之后，这里才会出现图表。"
          href="/calendar?when=tomorrow"
          action="排明天 9 点发"
        />
      ) : (
        <AnalyticsClient data={await getAnalytics()} />
      )}
    </>
  )
}
