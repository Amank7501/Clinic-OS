import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = ['/login', '/clinic-select', '/invite', '/_next', '/favicon', '/api'];

// Which roles can access which path prefixes
const ROLE_ALLOWED_PATHS: Record<string, string[]> = {
  '/super-admin': ['SUPER_ADMIN'],
  '/owner': ['SUPER_ADMIN', 'CLINIC_OWNER'],
  '/receptionist': ['SUPER_ADMIN', 'CLINIC_OWNER', 'RECEPTIONIST'],
  '/doctor': ['SUPER_ADMIN', 'CLINIC_OWNER', 'DOCTOR'],
  '/patient': ['SUPER_ADMIN', 'PATIENT'],
};

// Default home by role (for misdirected navigation)
const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: '/super-admin',
  CLINIC_OWNER: '/owner/dashboard',
  RECEPTIONIST: '/receptionist/dashboard',
  DOCTOR: '/doctor/dashboard',
  PATIENT: '/patient/dashboard',
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths (login, clinic-select, _next assets, etc.)
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Gate 1: Session presence
  const hasAuthSession = request.cookies.has('auth-session');
  if (!hasAuthSession) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Gate 2: Role-based path gating (UX protection — real auth is backend @Roles guard)
  const userRole = request.cookies.get('user-role')?.value;
  if (userRole) {
    // Find the most specific matching path prefix
    const matchedPrefix = Object.keys(ROLE_ALLOWED_PATHS).find((prefix) =>
      pathname.startsWith(prefix)
    );
    if (matchedPrefix) {
      const allowedRoles = ROLE_ALLOWED_PATHS[matchedPrefix];
      if (!allowedRoles.includes(userRole)) {
        // Redirect to the user's correct home rather than showing a blank 403
        const home = ROLE_HOME[userRole] || '/login';
        return NextResponse.redirect(new URL(home, request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|login|clinic-select|invite|api).*)',
  ],
};
