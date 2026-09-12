"use server";

import { assignWorkerToProject as assignWorkerAction } from "./actions";

export async function assignWorkerToProject(
  projectId: string,
  workerId: string,
) {
  try {
    const result = await assignWorkerAction(projectId, workerId);
    return {
      success: true,
      message: result.message,
    };
  } catch (err: unknown) {
    console.error("Worker assignment error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to assign worker.",
    };
  }
}
