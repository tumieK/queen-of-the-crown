import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = ["__Host-qotc_session", "qotc_session"];

function buildCsp(nonce: string): string {
  const dev = process.env.NODE_ENV !== "production";
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? " https://www.googletagmanager.com https://www.google-analytics.com" : "";
  const meta = process.env.NEXT_PUBLIC_META_PIXEL_ID ? " https://connect.facebook.net https://www.facebook.com" : "";
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://res.cloudinary.com${ga}${meta}`,
    `font-src 'self' data:`,
    `connect-src 'self'${ga}${meta}${dev ? " ws:" : ""}`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  // CSRF defence for JSON/REST endpoints (Server Actions have Next's built-in Origin check).
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!origin || !host || new URL(origin).host !== host) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }

  // Optimistic gate: no session cookie => straight to login. Real checks happen server-side.
  const hasSession = SESSION_COOKIES.some((c) => req.cookies.has(c));
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login") && !hasSession) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  if (pathname.startsWith("/account") && !hasSession) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  if (pathname.startsWith("/admin") || pathname.startsWith("/account")) {
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: [
    // Skip static assets & image optimiser; run on pages, API and media.
    { source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|media/).*)" },
  ],
};
