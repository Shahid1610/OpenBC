import { getClientSession } from "@/lib/portal/session";
import { createClient } from "@/lib/supabase/server";
import { getClientDocuments } from "@/lib/portal/documents";
import { getClientMedia } from "@/lib/portal/media";
import { getClientSiteUpdates } from "@/lib/portal/site-updates";
import { getClientIssues } from "@/lib/portal/issues";
import { getClientDecisions } from "@/lib/portal/decisions";
import { getClientChangeOrders } from "@/lib/portal/change-orders";
import DecisionResponseForm from "./decision-response-form";
import ChangeOrderResponseForm from "./change-order-response-form";
import ClientPortalAnimations from "./client-portal-animations";

export default async function ClientPortalDashboard() {
  const clientSession = await getClientSession();
  const supabase = await createClient();

  const projectId = clientSession.project_id;

  // ------------------------------------------------------------
  // Visibility settings
  // ------------------------------------------------------------

  const { data: visibility, error: visibilityError } = await supabase
    .from("project_visibility_settings")
    .select(
      `
        progress,
        milestones,
        site_updates,
        photos,
        documents,
        issues,
        decisions,
        change_orders
      `,
    )
    .eq("project_id", projectId)
    .maybeSingle();

  if (visibilityError) {
    console.error(
      "Project visibility settings lookup failed:",
      visibilityError,
    );
    throw new Error("Unable to load project visibility settings.");
  }

  const showProgress = visibility?.progress ?? true;
  const showMilestones = visibility?.milestones ?? true;
  const showSiteUpdates = visibility?.site_updates ?? true;
  const showPhotos = visibility?.photos ?? true;
  const showDocuments = visibility?.documents ?? true;
  const showIssues = visibility?.issues ?? true;
  const showDecisions = visibility?.decisions ?? true;
  const showChangeOrders = visibility?.change_orders ?? true;

  // ------------------------------------------------------------
  // Project
  // ------------------------------------------------------------

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(
      "id, name, address, status, progress_percentage, start_date, target_completion_date",
    )
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    console.error("Project lookup failed:", projectError);
    throw new Error("Unable to load project.");
  }

  // ------------------------------------------------------------
  // Data
  // ------------------------------------------------------------

  const [documents, media, siteUpdates, issues, decisions, changeOrders] =
    await Promise.all([
      showDocuments ? getClientDocuments(projectId) : Promise.resolve([]),

      showPhotos ? getClientMedia(projectId) : Promise.resolve([]),

      showSiteUpdates ? getClientSiteUpdates(projectId) : Promise.resolve([]),

      showIssues ? getClientIssues(projectId) : Promise.resolve([]),

      showDecisions ? getClientDecisions(projectId) : Promise.resolve([]),

      showChangeOrders ? getClientChangeOrders(projectId) : Promise.resolve([]),
    ]);

  // ------------------------------------------------------------
  // Milestones
  // ------------------------------------------------------------

  const { data: phases, error: phasesError } = showMilestones
    ? await supabase
        .from("phases")
        .select(
          `
            id,
            name,
            description,
            sequence,
            milestones (
              id,
              name,
              description,
              status,
              start_date,
              target_date,
              completion_date,
              progress,
              sequence
            )
          `,
        )
        .eq("project_id", projectId)
        .order("sequence", { ascending: true })
    : { data: [], error: null };

  if (phasesError) {
    console.error("Phases lookup failed:", phasesError);
    throw new Error("Unable to load project milestones.");
  }

  const progress = Math.min(Math.max(project.progress_percentage ?? 0, 0), 100);

  return (
    <ClientPortalAnimations>
      <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.16),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.14),_transparent_30%),linear-gradient(to_bottom,_#f8fafc,_#ffffff)] px-4 py-6 sm:px-6 lg:px-8 dark:bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.18),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.16),_transparent_30%),linear-gradient(to_bottom,_#09090b,_#18181b)]">
        <div className="mx-auto max-w-7xl space-y-8">
          {/* ====================================================
              HERO
          ===================================================== */}

          <section
            data-animate
            className="relative overflow-hidden rounded-3xl border bg-white/80 p-6 shadow-xl backdrop-blur-xl sm:p-8 dark:bg-zinc-950/75"
          >
            <div className="absolute -right-24 -top-24 h-64 w-64 animate-pulse rounded-full bg-indigo-500/20 blur-3xl" />
            <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-purple-500/10 blur-3xl" />

            <div className="relative">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  CLIENT PORTAL
                </span>

                <span className="rounded-full border px-3 py-1 text-xs font-medium">
                  {project.status ?? "Active"}
                </span>
              </div>

              <h1 className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-3xl font-black tracking-tight text-transparent sm:text-5xl">
                {project.name}
              </h1>

              <p className="mt-3 max-w-2xl text-muted-foreground">
                A live view of your project progress, milestones, updates,
                documents and decisions.
              </p>

              {showProgress && (
                <div className="mt-8 max-w-3xl">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      Overall Progress
                    </span>

                    <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                      {progress}%
                    </span>
                  </div>

                  <div className="h-4 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-1000"
                      style={{
                        width: `${progress}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {showProgress && (
                <div className="mt-8 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border bg-background/70 p-4">
                    <p className="text-xs text-muted-foreground">Address</p>
                    <p className="mt-1 font-semibold">
                      {project.address ?? "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl border bg-background/70 p-4">
                    <p className="text-xs text-muted-foreground">Start Date</p>
                    <p className="mt-1 font-semibold">
                      {project.start_date ?? "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl border bg-background/70 p-4">
                    <p className="text-xs text-muted-foreground">
                      Target Completion
                    </p>
                    <p className="mt-1 font-semibold">
                      {project.target_completion_date ?? "—"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ====================================================
              MILESTONES
          ===================================================== */}

          {showMilestones && (
            <section
              data-animate
              className="portal-card overflow-hidden rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-violet-500/10 px-3 py-2 text-violet-600 dark:text-violet-400">
                  ◆
                </div>

                <h2 className="text-2xl font-bold">Project Milestones</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Track your project phases and milestone progress.
                </p>
              </div>

              <div className="space-y-8">
                {phases && phases.length > 0 ? (
                  phases.map((phase) => (
                    <div
                      key={phase.id}
                      className="rounded-2xl border bg-background/60 p-5"
                    >
                      <h3 className="text-lg font-bold">{phase.name}</h3>

                      {phase.description && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {phase.description}
                        </p>
                      )}

                      <div className="mt-5 space-y-4">
                        {phase.milestones && phase.milestones.length > 0 ? (
                          [...phase.milestones]
                            .sort(
                              (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0),
                            )
                            .map((milestone) => {
                              const milestoneProgress = Math.min(
                                Math.max(milestone.progress ?? 0, 0),
                                100,
                              );

                              return (
                                <div
                                  key={milestone.id}
                                  className="rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                                >
                                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                      <h4 className="font-semibold">
                                        {milestone.name}
                                      </h4>

                                      {milestone.description && (
                                        <p className="mt-1 text-sm text-muted-foreground">
                                          {milestone.description}
                                        </p>
                                      )}
                                    </div>

                                    <span className="rounded-full bg-violet-500/10 px-3 py-1 text-sm font-bold text-violet-600 dark:text-violet-400">
                                      {milestoneProgress}%
                                    </span>
                                  </div>

                                  <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-1000"
                                      style={{
                                        width: `${milestoneProgress}%`,
                                      }}
                                    />
                                  </div>

                                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                                    <span className="rounded-full border px-2.5 py-1">
                                      {milestone.status ?? "—"}
                                    </span>

                                    {milestone.target_date && (
                                      <span className="rounded-full border px-2.5 py-1">
                                        Target: {milestone.target_date}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No milestones available for this phase.
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No project phases are available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              SITE UPDATES
          ===================================================== */}

          {showSiteUpdates && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-cyan-500/10 px-3 py-2 text-cyan-600 dark:text-cyan-400">
                  ✦
                </div>

                <h2 className="text-2xl font-bold">Site Updates</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Recent activity and updates from the project site.
                </p>
              </div>

              <div className="space-y-4">
                {siteUpdates.length > 0 ? (
                  siteUpdates.map((update) => (
                    <article
                      key={update.id}
                      className="rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="font-bold">
                          {update.summary ?? "Site Update"}
                        </h3>

                        <time
                          dateTime={update.update_date}
                          className="text-xs text-muted-foreground"
                        >
                          {new Date(update.update_date).toLocaleDateString()}
                        </time>
                      </div>

                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        {update.work_completed && (
                          <div className="rounded-xl bg-emerald-500/10 p-4">
                            <p className="text-xs font-bold uppercase tracking-wide text-emerald-600">
                              Completed
                            </p>

                            <p className="mt-1 text-sm">
                              {update.work_completed}
                            </p>
                          </div>
                        )}

                        {update.work_in_progress && (
                          <div className="rounded-xl bg-blue-500/10 p-4">
                            <p className="text-xs font-bold uppercase tracking-wide text-blue-600">
                              In Progress
                            </p>

                            <p className="mt-1 text-sm">
                              {update.work_in_progress}
                            </p>
                          </div>
                        )}

                        {update.issues_text && (
                          <div className="rounded-xl bg-amber-500/10 p-4">
                            <p className="text-xs font-bold uppercase tracking-wide text-amber-600">
                              Issues
                            </p>

                            <p className="mt-1 text-sm">{update.issues_text}</p>
                          </div>
                        )}

                        {update.delays && (
                          <div className="rounded-xl bg-rose-500/10 p-4">
                            <p className="text-xs font-bold uppercase tracking-wide text-rose-600">
                              Delays
                            </p>

                            <p className="mt-1 text-sm">{update.delays}</p>
                          </div>
                        )}
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No site updates are currently available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              DOCUMENTS
          ===================================================== */}

          {showDocuments && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-blue-500/10 px-3 py-2 text-blue-600 dark:text-blue-400">
                  ▣
                </div>

                <h2 className="text-2xl font-bold">Documents</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Published documents available for your project.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {documents.length > 0 ? (
                  documents.map((document) => (
                    <article
                      key={document.id}
                      className="group rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:border-blue-500/40 hover:shadow-lg"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-bold">{document.file_name}</h3>

                          <p className="mt-1 text-sm text-muted-foreground">
                            {document.category}
                          </p>
                        </div>

                        <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-600">
                          v{document.version}
                        </span>
                      </div>

                      <div className="mt-5 flex items-center justify-between">
                        {document.published_at && (
                          <span className="text-xs text-muted-foreground">
                            {new Date(
                              document.published_at,
                            ).toLocaleDateString()}
                          </span>
                        )}

                        <a
                          href={`/portal/documents/${document.id}`}
                          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:scale-105 hover:bg-blue-700"
                        >
                          Download
                        </a>
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No documents are currently available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              PHOTOS
          ===================================================== */}

          {showPhotos && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-pink-500/10 px-3 py-2 text-pink-600 dark:text-pink-400">
                  ▧
                </div>

                <h2 className="text-2xl font-bold">Photos</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Photos shared from your project.
                </p>
              </div>

              {media.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {media.map((item) => (
                    <article
                      key={item.id}
                      className="group overflow-hidden rounded-2xl border bg-background transition-all duration-500 hover:-translate-y-2 hover:shadow-xl"
                    >
                      <div className="aspect-video overflow-hidden bg-muted">
                        <img
                          src={`/portal/media/${item.id}`}
                          alt={item.caption ?? item.file_name}
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                          loading="lazy"
                        />
                      </div>

                      <div className="p-4">
                        <h3 className="font-semibold">{item.file_name}</h3>

                        {item.caption && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {item.caption}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No photos are currently available.
                </p>
              )}
            </section>
          )}

          {/* ====================================================
              ISSUES
          ===================================================== */}

          {showIssues && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-orange-500/10 px-3 py-2 text-orange-600 dark:text-orange-400">
                  !
                </div>

                <h2 className="text-2xl font-bold">Issues</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Issues currently visible to you.
                </p>
              </div>

              <div className="space-y-4">
                {issues.length > 0 ? (
                  issues.map((issue) => (
                    <article
                      key={issue.id}
                      className="rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="font-bold">{issue.title}</h3>

                          {issue.description && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {issue.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-600">
                            {issue.priority}
                          </span>

                          <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-600">
                            {issue.status}
                          </span>
                        </div>
                      </div>

                      {issue.resolution_notes && (
                        <div className="mt-4 rounded-xl bg-emerald-500/10 p-4">
                          <p className="text-xs font-bold uppercase text-emerald-600">
                            Resolution
                          </p>

                          <p className="mt-1 text-sm">
                            {issue.resolution_notes}
                          </p>
                        </div>
                      )}
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No issues are currently available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              DECISIONS
          ===================================================== */}

          {showDecisions && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-indigo-500/10 px-3 py-2 text-indigo-600 dark:text-indigo-400">
                  ?
                </div>

                <h2 className="text-2xl font-bold">Decisions</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Review project decisions and submit your response.
                </p>
              </div>

              <div className="space-y-6">
                {decisions.length > 0 ? (
                  decisions.map((decision) => (
                    <article
                      key={decision.id}
                      className="rounded-2xl border p-5 transition-all duration-300 hover:shadow-lg"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="text-lg font-bold">
                            {decision.title}
                          </h3>

                          {decision.description && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {decision.description}
                            </p>
                          )}
                        </div>

                        <span className="w-fit rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {decision.status}
                        </span>
                      </div>

                      {decision.due_date && (
                        <p className="mt-4 text-xs text-muted-foreground">
                          Due: {decision.due_date}
                        </p>
                      )}

                      {decision.options.length > 0 && (
                        <div className="mt-5 space-y-3">
                          {decision.options.map((option) => (
                            <div
                              key={option.id}
                              className={`rounded-2xl border p-4 transition-all ${
                                decision.response?.selected_option_id ===
                                option.id
                                  ? "border-indigo-500 bg-indigo-500/10 shadow-sm"
                                  : "hover:bg-muted/50"
                              }`}
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <p className="font-semibold">
                                    {option.label}
                                  </p>

                                  {option.description && (
                                    <p className="mt-1 text-sm text-muted-foreground">
                                      {option.description}
                                    </p>
                                  )}
                                </div>

                                {decision.response?.selected_option_id ===
                                  option.id && (
                                  <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                                    Selected
                                  </span>
                                )}
                              </div>

                              {(option.price_impact !== null ||
                                option.schedule_impact_days !== null) && (
                                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                  {option.price_impact !== null && (
                                    <span className="rounded-full border px-2.5 py-1">
                                      Price: {option.price_impact}
                                    </span>
                                  )}

                                  {option.schedule_impact_days !== null && (
                                    <span className="rounded-full border px-2.5 py-1">
                                      Schedule: {option.schedule_impact_days}{" "}
                                      days
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {decision.response && (
                        <div className="mt-5 rounded-2xl bg-emerald-500/10 p-5">
                          <h4 className="font-bold text-emerald-700 dark:text-emerald-400">
                            Your Response
                          </h4>

                          {decision.response.selected_option_id && (
                            <p className="mt-2 text-sm">
                              An option has been selected.
                            </p>
                          )}

                          {decision.response.response_notes && (
                            <div className="mt-3">
                              <p className="text-sm font-semibold">Notes</p>

                              <p className="mt-1 text-sm text-muted-foreground">
                                {decision.response.response_notes}
                              </p>
                            </div>
                          )}

                          <p className="mt-3 text-xs text-muted-foreground">
                            Responded:{" "}
                            {new Date(
                              decision.response.responded_at,
                            ).toLocaleString()}
                          </p>
                        </div>
                      )}

                      {!decision.response &&
                        decision.status === "sent_to_client" && (
                          <div className="mt-5">
                            <DecisionResponseForm
                              decisionId={decision.id}
                              options={decision.options}
                            />
                          </div>
                        )}
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No decisions are currently available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              CHANGE ORDERS
          ===================================================== */}

          {showChangeOrders && (
            <section
              data-animate
              className="portal-card rounded-3xl border bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-8 dark:bg-zinc-950/80"
            >
              <div className="mb-7">
                <div className="mb-3 inline-flex rounded-xl bg-orange-500/10 px-3 py-2 text-orange-600 dark:text-orange-400">
                  ◈
                </div>

                <h2 className="text-2xl font-bold">Change Orders</h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Review requested changes and submit your response.
                </p>
              </div>

              <div className="space-y-6">
                {changeOrders.length > 0 ? (
                  changeOrders.map((changeOrder) => {
                    const actionable = changeOrder.status === "pending_client";
                    const responded = !!changeOrder.client_response;

                    return (
                      <article
                        key={changeOrder.id}
                        className="rounded-2xl border p-5 transition-all duration-300 hover:shadow-lg"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <h3 className="text-lg font-bold">
                              {changeOrder.title}
                            </h3>

                            {changeOrder.description && (
                              <p className="mt-2 text-sm text-muted-foreground">
                                {changeOrder.description}
                              </p>
                            )}
                          </div>

                          <span
                            className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
                              changeOrder.status === "approved"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : changeOrder.status === "rejected"
                                  ? "bg-red-500/10 text-red-600 dark:text-red-400"
                                  : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                            }`}
                          >
                            {changeOrder.status}
                          </span>
                        </div>

                        {(changeOrder.cost_impact !== null ||
                          changeOrder.schedule_impact_days !== null) && (
                          <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            {changeOrder.cost_impact !== null && (
                              <span className="rounded-full border px-2.5 py-1">
                                Cost impact:{" "}
                                {new Intl.NumberFormat("en-US", {
                                  style: "currency",
                                  currency: "USD",
                                  maximumFractionDigits: 0,
                                }).format(changeOrder.cost_impact)}
                              </span>
                            )}

                            {changeOrder.schedule_impact_days !== null && (
                              <span className="rounded-full border px-2.5 py-1">
                                Schedule:{" "}
                                {changeOrder.schedule_impact_days} day
                                {Math.abs(changeOrder.schedule_impact_days) !== 1
                                  ? "s"
                                  : ""}
                              </span>
                            )}
                          </div>
                        )}

                        {responded && (
                          <div className="mt-5 rounded-2xl bg-emerald-500/10 p-5">
                            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">
                              Your Response
                            </h4>

                            <p className="mt-2 text-sm">
                              You {changeOrder.client_response} this change
                              order.
                            </p>

                            {changeOrder.response_notes && (
                              <div className="mt-3">
                                <p className="text-sm font-semibold">Notes</p>

                                <p className="mt-1 text-sm text-muted-foreground">
                                  {changeOrder.response_notes}
                                </p>
                              </div>
                            )}

                            {changeOrder.responded_at && (
                              <p className="mt-3 text-xs text-muted-foreground">
                                Responded:{" "}
                                {new Date(
                                  changeOrder.responded_at,
                                ).toLocaleString()}
                              </p>
                            )}
                          </div>
                        )}

                        {actionable && !responded && (
                          <div className="mt-5">
                            <ChangeOrderResponseForm
                              changeOrderId={changeOrder.id}
                            />
                          </div>
                        )}
                      </article>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No change orders are currently available.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ====================================================
              FOOTER
          ===================================================== */}

          <div
            data-animate
            className="pb-4 text-center text-xs text-muted-foreground"
          >
            Secure Client Portal
          </div>
        </div>
      </main>
    </ClientPortalAnimations>
  );
}
