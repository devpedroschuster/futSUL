"use client"

import { useState } from "react"
import { login } from "@/app/actions/auth"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function LoginPage() {
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const result = await login(formData)

    if (result?.error) {
      toast.error(result.error)
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sidebar p-4">
      <div className="w-full max-w-md rounded-2xl border border-sidebar-border bg-card p-8 shadow-2xl shadow-black/40">

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full border-2 border-primary bg-black text-primary">
            <svg viewBox="0 0 24 24" className="size-8" fill="currentColor">
              <path d="M12 2 2 8.5 5 20h14l3-11.5L12 2Zm0 2.4 6.7 4.6-1.9 7.5H7.2L5.3 9l6.7-4.6Z" />
            </svg>
          </div>
          <h1 className="mb-1 text-3xl font-black tracking-tighter text-card-foreground uppercase">
            Escola <span className="text-primary">Futsul</span>
          </h1>
          <p className="font-medium text-muted-foreground">Acesso restrito à direção</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label className="ml-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              E-mail
            </Label>
            <Input
              name="email"
              type="email"
              placeholder="secretaria@escolafutsul.com"
              required
              className="h-12 rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label className="ml-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              Senha
            </Label>
            <Input
              name="password"
              type="password"
              placeholder="••••••••"
              required
              className="h-12 rounded-xl"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="h-12 w-full rounded-xl text-base font-black tracking-widest uppercase"
          >
            {loading ? "Autenticando..." : "Entrar no Sistema"}
          </Button>
        </form>

      </div>
      <p className="mt-8 text-xs font-medium text-sidebar-foreground/40">
        © {new Date().getFullYear()} Escola Futsul
      </p>
    </div>
  )
}