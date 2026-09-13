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

  const {
    data: membership,
    error: membershipError,
  } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single()

  if (membershipError || !membership) {
    notFound()
  }

  const {
    data: project,
    error: projectError,
  } = await supabase
    .from("projects")
    .select("id, name, code, status")
    .eq("id", projectId)
    .eq(
      "organization_id",
      membership.organization_id
    )
    .single()

  if (projectError || !project) {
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