import { cn } from "@/lib/utils"

/**
 * Shared styled error banner. Replaces the ad-hoc destructive boxes and bare
 * red <p> tags scattered across modules. Pass the message returned by a server
 * action as `children`; optionally set a short `title`.
 */
function ErrorBanner({
  className,
  title,
  children,
}: {
  className?: string
  title?: string
  children: React.ReactNode
}) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive",
        className
      )}
    >
      {title ? <p className="mb-0.5 font-semibold">{title}</p> : null}
      <p>{children}</p>
    </div>
  )
}

export { ErrorBanner }
