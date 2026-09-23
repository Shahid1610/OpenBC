/**
 * Translates database/storage error objects into human-friendly messages so
 * clients never see raw Postgres or Supabase strings (e.g. constraint names,
 * RLS policy dumps) when an action returns `{ success: false, error }`.
 */

const DB_ERROR_MESSAGES: Record<string, string> = {
  "23000": "The operation conflicts with existing data.",
  "23505": "This record already exists. Try a different name or value.",
  "23503": "This item is still used by other records and can't be changed.",
  "23514": "The value doesn't satisfy the rules for this field.",
  "22P02": "Invalid value format was provided.",
  "42501": "You don't have permission to perform this action.",
  PGRST205: "You don't have permission to perform this action.",
  PGRST116: "The requested record was not found.",
  PGRST204: "The requested record was not found.",
  "40001": "The record changed while saving. Please try again.",
  "40P01": "Another operation is in progress. Please try again.",
  "42703": "A field referenced by the request is missing (schema out of date).",
  "42P01": "A table referenced by the request is missing (schema out of date).",
  "42601": "A database query failed to parse.",
  "57014": "The database query timed out. Please try again.",
}

/**
 * Converts a Postgrest/database error into a friendly message. Known Postgres
 * error codes are mapped; everything else falls back to `fallback`.
 */
export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  fallback = "Something went wrong. Please try again."
): string {
  if (error && typeof error.code === "string" && DB_ERROR_MESSAGES[error.code]) {
    return DB_ERROR_MESSAGES[error.code]
  }
  return fallback
}

/**
 * Converts a Supabase Storage error (which usually has no error code) into a
 * friendly message by inspecting the message text.
 */
export function friendlyStorageError(
  error: { message?: string } | null | undefined,
  fallback = "The file operation failed. Please try again."
): string {
  const msg = error?.message ?? ""
  if (/row-level security|violates.*policy|forbidden/i.test(msg)) {
    return "You don't have permission to access this file."
  }
  if (/too large|exceeded|size limit/i.test(msg)) {
    return "The file is larger than the storage limit allows."
  }
  if (/not found/i.test(msg)) {
    return "The file could not be found."
  }
  return fallback
}
