"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { updatePaymentDetails } from "@/app/actions/payments"
import { toast } from "sonner"

// Formata "YYYY-MM-DDTHH:mm:ss..." ou "YYYY-MM-DD" para o formato aceito
// pelo input type="date" (YYYY-MM-DD), sem deslocar o dia por timezone.
function toDateInputValue(dateStr: string | null | undefined): string {
  if (!dateStr) return ""
  return dateStr.split("T")[0]
}

export function EditPaymentModal({ payment }: { payment: any }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    formData.append('paymentId', payment.id)

    const result = await updatePaymentDetails(formData)
    if (result.success) {
      toast.success("Cobrança atualizada com sucesso!")
      setOpen(false)
    } else {
      toast.error(typeof result.error === "string" ? result.error : "Erro ao atualizar cobrança.")
    }
    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-transparent hover:bg-slate-100 h-6 px-2 text-[9px] font-black uppercase tracking-widest text-slate-500 transition-colors">
        Editar
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar Cobrança</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Descrição</Label>
            <Input name="title" type="text" defaultValue={payment.title} required />
          </div>

          <div className="space-y-2">
            <Label>Valor (R$)</Label>
            <Input name="amount" type="number" step="0.01" defaultValue={payment.amount} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Vencimento</Label>
              <Input name="dueDate" type="date" defaultValue={toDateInputValue(payment.due_date)} required />
            </div>

            <div className="space-y-2">
              <Label>Data de pagamento</Label>
              <Input name="paymentDate" type="date" defaultValue={toDateInputValue(payment.payment_date)} />
            </div>
          </div>

          <Button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-700">
            {loading ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}