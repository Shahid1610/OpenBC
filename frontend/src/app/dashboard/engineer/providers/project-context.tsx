"use client"

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react"

interface ProjectContextValue {
  projectId: string | null
  setProjectId: (id: string | null) => void
}

const ProjectContext = createContext<ProjectContextValue>({
  projectId: null,
  setProjectId: () => {},
})

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projectId, setProjectIdState] = useState<string | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem("currentProjectId")
    if (saved) setProjectIdState(saved)
  }, [])

  const setProjectId = useCallback((id: string | null) => {
    setProjectIdState(id)
    if (id) {
      localStorage.setItem("currentProjectId", id)
    } else {
      localStorage.removeItem("currentProjectId")
    }
    window.dispatchEvent(new CustomEvent("project-changed", { detail: { projectId: id } }))
  }, [])

  return (
    <ProjectContext.Provider value={{ projectId, setProjectId }}>
      {children}
    </ProjectContext.Provider>
  )
}

export function useCurrentProject() {
  return useContext(ProjectContext)
}
