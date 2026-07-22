import { PageHeader } from "@/components/dashboard/shell"
import { PoolClient } from "@/components/pool/pool-client"
import { getTemplates } from "@/app/actions/templates"

export default async function PoolPage() {
  const templates = await getTemplates()

  return (
    <>
      <PageHeader
        title="常青内容池"
        description="沉淀可复用的优质内容模板，随时一键复用或加入排期。"
      />
      <PoolClient
        initialTemplates={templates.map((t) => ({
          id: t.id,
          title: t.title,
          content: t.content,
          category: t.category,
          usedCount: t.usedCount,
          lastUsedAt: t.lastUsedAt,
        }))}
      />
    </>
  )
}
