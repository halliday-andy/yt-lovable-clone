import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes that don't require admin password
  const publicRoutes = ['/', '/gate', '/api/admin/verify', '/api/waitlist'];
  const isPublicRoute = publicRoutes.some(route => pathname === route || pathname.startsWith('/auth/'));

  if (!isPublicRoute) {
    // Check for admin token in cookie or header
    const adminToken = request.cookies.get('admin_token')?.value ||
                      request.headers.get('x-admin-token');

    if (!adminToken) {
      // Redirect to gate if no token
      return NextResponse.redirect(new URL('/gate', request.url));
    }
  }

  // Continue with Supabase session handling
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
