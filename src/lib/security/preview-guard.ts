/**
 * Centralized server-side guard to enforce Read-Only mode on Vercel Preview deployments.
 * Prevents any database mutation against the Main Database from Preview environments
 * without altering Production or Development behavior.
 */
export const PREVIEW_READ_ONLY_ERROR_MESSAGE =
  "Mutations are disabled in Preview deployments (read-only mode).";

export function isPreviewReadOnlyEnvironment(): boolean {
  return process.env.VERCEL_ENV === "preview";
}
