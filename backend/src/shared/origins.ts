/** Allowed browser origins: `CORS_ORIGINS` plus the origin of the frontend URL. */
export function allowedOrigins(corsOrigins: string[], frontendUrl: string): string[] {
  return [...new Set([...corsOrigins, new URL(frontendUrl).origin])];
}
