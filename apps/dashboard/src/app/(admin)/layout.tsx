"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api, useApi } from "@/lib/api";

const LINKS = [
  { href: "/contatos", label: "Contatos" },
  { href: "/periodos", label: "Períodos" },
  { href: "/configuracoes", label: "Configurações" },
  { href: "/whatsapp", label: "WhatsApp" },
];

export default function AdminLayout({ children }: LayoutProps<"/">) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useApi<{ email: string }>("/auth/me");

  async function logout() {
    await api("/auth/logout", "POST");
    router.replace("/login");
  }

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">Notifica Whats</span>
          <nav className="flex gap-4 text-sm">
            {LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
                className="text-muted-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{user?.email}</span>
            <Button variant="outline" size="sm" onClick={logout}>
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6">
        {children}
      </main>
    </>
  );
}
