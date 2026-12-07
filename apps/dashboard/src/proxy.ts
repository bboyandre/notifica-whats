import { NextResponse, type NextRequest } from "next/server";

// Só evita abrir páginas sem sessão. Quem valida o token é a API.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("token")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|login|_next/static|_next/image|favicon.ico).*)"],
};
