import { NextResponse, type NextRequest } from "next/server";

import { isDevPreviewEnabled } from "@/config/routes";

/**
 * Blocks development-only preview routes (/dev/*) at the HTTP edge in production
 * so an actual 404 status code is returned before App Router streaming begins.
 */
export function middleware(_request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dev/:path*"],
};
