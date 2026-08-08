"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { toggleCadastroIncompleto } from "@/app/actions/students"
import { toast } from "sonner"

export function ToggleCadastroButton({ studentId, isCadastroIncompleto }: { studentId: string, isCadastroIncompleto: boolean }) {
  const [loading, setLoading] = useState(false)

  const handleToggle = async () => {
    setLoading(true)
    try {
      const result = await toggleCadastroIncompleto(studentId, isCadastroIncompleto)
      if (result.success) {
        toast.success(result.novoStatus ? "Marcado como Pendente/Incompleto!" : "Marcado como Completo!")
      } else {
        toast.error("Erro ao alterar o status do cadastro.")
      }
    } catch (error) {
      console.error(error)
      toast.error("Erro de comunicação com o servidor.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button 
      onClick={handleToggle} 
      disabled={loading}
      variant="outline"
      className={`rounded-xl border-2 font-bold uppercase tracking-widest text-[10px] h-10 px-4 transition-colors shrink-0 ${
        isCadastroIncompleto 
          ? "border-amber-500 text-amber-600 hover:bg-amber-600 hover:text-white" 
          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {loading ? "Atualizando..." : isCadastroIncompleto ? "⚠️ Ficha Incompleta" : "✅ Ficha Completa"}
    </Button>
  )
}