import { WorkspaceClient } from "@/components/workspace/workspace-client"
import { getWorkspaceTree, getLibrary } from "@/app/actions/workspace"

export const dynamic = "force-dynamic"

export default async function WorkspacePage() {
  const [tree, library] = await Promise.all([getWorkspaceTree(), getLibrary()])
  return <WorkspaceClient initialTree={tree} initialLibrary={library} />
}
