/**
 * Production configuration check. Problems that would make the app insecure
 * or broken stop the server; missing optional features only log a warning.
 */
export function envProblems(env: Record<string, string | undefined>): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32)
    errors.push("BETTER_AUTH_SECRET must be a random string of at least 32 characters (openssl rand -base64 32).");
  if (!env.DATABASE_URL && !env.ALLOW_EMBEDDED_DB) errors.push("DATABASE_URL is required (any PostgreSQL connection string).");
  if (!env.APP_URL) errors.push("APP_URL is required, e.g. https://app.example.com (used in emails, sign-in and share links).");
  else if (!URL.canParse(env.APP_URL) || !/^https?:$/.test(new URL(env.APP_URL).protocol))
    errors.push("APP_URL must be a full URL such as https://app.example.com.");
  else if (env.APP_URL.startsWith("http://") && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.APP_URL))
    errors.push("APP_URL must use https:// in production.");

  if (!env.GEMINI_API_KEY && !env.GOOGLE_API_KEY && !env.GROQ_API_KEY && !env.OPENAI_COMPAT_BASE_URL && !env.ANTHROPIC_API_KEY)
    warnings.push("No AI key is set: the app runs in preview mode and can't generate posts. Set GEMINI_API_KEY and/or GROQ_API_KEY.");
  if (!env.GEMINI_API_KEY && !env.GOOGLE_API_KEY && !env.TRANSCRIPT_PROVIDER_URL)
    warnings.push("YouTube links won't be transcribed automatically without GEMINI_API_KEY.");
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM)
    warnings.push("Email is off (RESEND_API_KEY, EMAIL_FROM): people can't reset a forgotten password, and admins can't verify their address.");
  if (!env.ANALYTICS_SALT) warnings.push("ANALYTICS_SALT is not set: signed-out views aren't counted, so Explore can't show trending.");
  if (!env.ADMIN_EMAILS) warnings.push("ADMIN_EMAILS is not set: nobody can review reports.");
  return { errors, warnings };
}

export function checkProductionEnv() {
  const { errors, warnings } = envProblems(process.env);
  for (const w of warnings) console.warn(`[config] ${w}`);
  if (errors.length) throw new Error(`Sagely can't start:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
}
