import { PageHeader } from "@/components/dashboard/shell"
import { AnalyticsClient } from "@/components/analytics/analytics-client"
import { getAnalytics } from "@/app/actions/analytics"

export default async function AnalyticsPage() {
  const data = await getAnalytics()

  return (
    <>
      <PageHeader title="数据分析" description="基于真实的频道、发布与自动化事件数据。" />
      <AnalyticsClient data={data} />
    </>
  )
}
