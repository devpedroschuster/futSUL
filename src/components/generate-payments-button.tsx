"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { generateMonthlyPayments } from "@/app/actions/payments"
import { toast } from "sonner"

export function GeneratePaymentsButton() {
  const [loading, setLoading] = useState(false)

  const handleGenerate = async () => {
    setLoading(true)
    try {
      const now = new Date()
      const result = await generateMonthlyPayments(
        now.getMonth() + 1, 
        now.getFullYear()
      )
      
      if (result.success) {
        if (result.count > 0) {
          toast.success(`${result.count} mensalidade(s) gerada(s) com sucesso!`)
        } else {
          toast.info("Nenhuma mensalidade nova para gerar neste mês.")
        }
      }
    } catch (error) {
      console.error(error)
      toast.error("Falha ao gerar mensalidades.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button 
      onClick={handleGenerate} 
      disabled={loading}
      variant="outline"
      className="border-emerald-600 text-emerald-600 hover:bg-emerald-50"
    >
      {loading ? "Processando..." : "Gerar Mensalidades do Mês"}
    </Button>
  )
}