"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { toggleStudentStatus } from "@/app/actions/students"
import { toast } from "sonner"

export function ToggleStudentStatusButton({ studentId, currentStatus }: { studentId: string, currentStatus: string }) {
  const [loading, setLoading] = useState(false)
  const isActive = currentStatus === 'active'

  const handleToggle = async () => {
    if (isActive) {
      const confirm = window.confirm(
        "ATENÇÃO: Desativar este aluno apagará definitivamente todas as cobranças de mensalidades futuras que ainda estão pendentes. Deseja continuar?"
      )
      if (!confirm) return
    }

    setLoading(true)
    try {
      const result = await toggleStudentStatus(studentId, currentStatus)
      if (result.success) {
        toast.success(isActive ? "Aluno desativado e mensalidades futuras canceladas!" : "Aluno reativado com sucesso!")
      } else {
        toast.error("Erro ao alterar o status do aluno.")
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
      className={`rounded-x1 border-2 font-black uppercase tracking-widest text-[11px] h-10 px-6 transition-colors shrink-0 ${
        isActive 
          ? "border-rose-600 text-rose-600 hover:bg-rose-600 hover:text-white" 
          : "border-emerald-600 text-emerald-600 hover:bg-emerald-600 hover:text-white"
      }`}
    >
      {loading ? "Processando..." : isActive ? "Desativar Aluno" : "Reativar Aluno"}
    </Button>
  )
}