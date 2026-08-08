"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const NAV_LINKS = [
  { href: "/admin/dashboard",   label: "Dashboard" },
  { href: "/admin/cadastro",    label: "Cadastro" },
  { href: "/admin/alunos",      label: "Alunos" },
  { href: "/admin/financeiro",  label: "Financeiro" },
  { href: "/admin/tarefas",     label: "Tarefas" },
  { href: "/aniversariantes",   label: "Aniversariantes" },
  { href: "/admin/configuracoes", label: "Configurações" },
]

export function NavBar() {
  const pathname = usePathname()

  // Um link é "ativo" se o pathname começa com o href dele.
  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + "/")
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-sidebar-border bg-sidebar text-sidebar-foreground shadow-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">

        {/* Lado Esquerdo: Logo + Links */}
        <div className="flex items-center gap-10">

          <Link
            href="/admin/alunos"
            className="flex shrink-0 items-center gap-2 rounded-md transition-opacity hover:opacity-85 active:opacity-70"
          >
            <span className="flex size-9 items-center justify-center rounded-full border-2 border-primary bg-black text-primary">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor">
                <path d="M12 2 2 8.5 5 20h14l3-11.5L12 2Zm0 2.4 6.7 4.6-1.9 7.5H7.2L5.3 9l6.7-4.6Z" />
              </svg>
            </span>
            <span className="font-black text-xl uppercase tracking-tight">
              Escola <span className="text-primary">Futsul</span>
            </span>
          </Link>

          <div className="hidden gap-1 sm:flex">
            {NAV_LINKS.map(({ href, label }) => {
              const active = isActive(href)
              return (
                <Link
                  key={href}
                  href={href}
                  className={[
                    "relative rounded-md px-3 py-1.5 text-sm font-bold uppercase tracking-widest transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground active:bg-sidebar-accent",
                  ].join(" ")}
                >
                  {label}
                  {/* Barra inferior verde-limão no link ativo */}
                  {active && (
                    <span className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-primary" />
                  )}
                </Link>
              )
            })}
          </div>
        </div>

        {/* Lado Direito: Usuário (hardcoded por ora — ver TODO no layout) */}
        <div className="hidden sm:block">
          <span className="rounded-full bg-sidebar-accent px-3 py-1 font-mono text-xs font-bold tracking-wider text-sidebar-foreground/70 uppercase">
            Admin
          </span>
        </div>

      </div>
    </nav>
  )
}