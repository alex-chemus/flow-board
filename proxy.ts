import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// The Next.js 16 file convention that replaced `middleware.ts` (same capability,
// renamed — see node_modules/next/dist/docs/.../file-conventions/proxy.md).

const SESSION_COOKIE_NAME = "session";
const PUBLIC_PATHS = ["/login", "/register"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Optimistic-only check: presence of the session cookie, NOT signature verification.
 * This is cheap UX (redirect obviously-unauthenticated visitors before they even load a
 * protected page) and is explicitly NOT the security boundary — see design.md Decision 3
 * and the FORBIDDEN_CHANGES note on the `sessionCheck` anchor in lib/session.ts. Every
 * Server Action/page/route that actually reads or writes user- or board-scoped data must
 * still call lib/dal.ts#getCurrentUser (which performs real jose verification).
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);

  if (!hasSessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
