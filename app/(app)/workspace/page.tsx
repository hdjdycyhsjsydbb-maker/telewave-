import { WorkspaceClient } from "@/components/workspace/workspace-client"
import { getWorkspaceTree } from "@/app/actions/workspace"

export const dynamic = "force-dynamic"

export default async function WorkspacePage() {
  const tree = await getWorkspaceTree()
  return <WorkspaceClient initialTree={tree} />
}
