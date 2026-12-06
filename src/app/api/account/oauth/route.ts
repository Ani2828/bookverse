export async function GET(request: Request) {
  const configUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!configUrl) return Response.redirect(new URL("/dashboard?account_error=Account%20sign-in%20is%20not%20configured.", request.url));
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL
    || (process.env.VERCEL_ENV === "production" ? "https://bookverse-alpha-henna.vercel.app" : "")
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  const origin = configuredOrigin ? new URL(configuredOrigin).origin : new URL(request.url).origin;
  const callback = new URL("/auth/callback", origin).toString();
  const authorize = new URL(`${configUrl.replace(/\/$/, "")}/auth/v1/authorize`);
  authorize.searchParams.set("provider", "google");
  authorize.searchParams.set("redirect_to", callback);
  authorize.searchParams.set("flow_type", "implicit");
  return Response.redirect(authorize);
}
