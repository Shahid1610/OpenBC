import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

async function authorizeProject(projectId: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect("/login")
  }

  // 1. Get project
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, code, status, organization_id")
    .eq("id", projectId)
    .maybeSingle()

  if (projectError || !project) {
   

    notFound()
  }

  // 2. Verify this user is active owner of THIS project's organization
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("id, organization_id, role, status")
    .eq("user_id", user.id)
    .eq("organization_id", project.organization_id)
    .eq("role", "owner")
    .eq("status", "active")
    .maybeSingle()

  if (membershipError || !membership) {
   

    notFound()
  }

  return project
}
 
    

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{
    projectId: string
  }>
}) {
  const { projectId } = await params
  await authorizeProject(projectId)

  return <>{children}</>
}