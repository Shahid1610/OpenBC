"use client"

import { useEffect, useCallback, useRef } from "react"

export function useProjectChange(callback: (projectId: string | null) => void) {
  const savedCallback = useRef(callback)
  savedCallback.current = callback

  const handler = useCallback((e: Event) => {
    const detail = (e as CustomEvent).detail
    savedCallback.current(detail?.projectId ?? null)
  }, [])

  useEffect(() => {
    window.addEventListener("project-changed", handler)
    return () => window.removeEventListener("project-changed", handler)
  }, [handler])
}
