"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updatePaymentStatus } from "@/app/actions/payments"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

export function PaymentAction({ payment }: { payment: any }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    
    const formData = new FormData(e.currentTarget)
    formData.append("paymentId", payment.id)
    formData.append("status", "paid")

    try {
      const result = await updatePaymentStatus(formData)
      if (result?.success) {
        toast.success("Baixa realizada e comprovante salvo no Drive!")
        setOpen(false)
        router.refresh()
      } else {
        toast.error("Erro ao registrar o pagamento.")
      }
    } catch (error) {
      console.error(error)
      toast.error("Erro ao comunicar com o Google Drive.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <div className="inline-flex items-center justify-center rounded border border-emerald-600 bg-emerald-50 text-emerald-700 px-3 py-1 text-[10px] font-black hover:bg-emerald-600 hover:text-white transition-colors uppercase tracking-wider cursor-pointer">
          Dar Baixa
        </div>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[450px] rounded-x1 border-t-4 border-t-emerald-600 p-8">
        <DialogHeader className="border-b border-slate-200 pb-4 mb-2">
          <DialogTitle className="text-xl font-black uppercase tracking-tighter">Confirmar Recebimento</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={onSubmit} className="space-y-6 mt-4">
          <div className="bg-slate-50 p-4 border border-slate-200">
            <p className="text-sm font-bold text-slate-800 uppercase tracking-tight">{payment.students?.full_name}</p>
            <p className="text-xs text-slate-500 font-medium mt-1">
  {payment.title} • Valor Original: R$ {Number(payment.amount).toFixed(2).replace('.', ',')}
</p>
          </div>

          <div className="space-y-2">
            <Label className="text-[11px] font-black text-black uppercase tracking-widest">Valor Recebido (R$)</Label>
            <Input 
              name="amountPaid" 
              type="number" 
              step="0.01"
              defaultValue={payment.amount} 
              className="rounded-x1 border-slate-300 focus-visible:ring-emerald-600 font-medium h-12 text-lg"
              required
            />
            <p className="text-[10px] text-slate-500 font-medium leading-tight">
              Se o valor for menor que o total, a diferença será lançada automaticamente para o próximo mês.
            </p>
          </div>

          {payment.type === 'extra' && (
            <div className="space-y-2">
              <Label className="text-[11px] font-black text-black uppercase tracking-widest">Pasta no Google Drive</Label>
              <Input 
                name="folderName" 
                defaultValue={payment.title} 
                className="rounded-x1 border-slate-300 focus-visible:ring-emerald-600 font-medium h-12"
                required
              />
              <p className="text-[10px] text-slate-500 font-medium leading-tight">
                Se a pasta já existir, o comprovante será adicionado a ela. Se não, será criada agora.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-[11px] font-black text-black uppercase tracking-widest">Anexar Comprovante</Label>
            <Input 
              name="receipt" 
              type="file" 
              accept="image/*,.pdf"
              className="rounded-x1 border-slate-300 file:bg-slate-200 file:border-0 file:mr-4 file:px-4 file:py-2 file:text-[10px] file:font-black file:uppercase file:text-slate-800 hover:file:bg-slate-300 cursor-pointer h-auto py-2"
              required
            />
          </div>

          <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-x1 font-black uppercase tracking-widest h-14 mt-2" disabled={loading}>
            {loading ? "Processando Drive..." : "Confirmar e Salvar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}