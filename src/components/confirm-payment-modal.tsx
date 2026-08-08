"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { confirmPayment } from "@/app/actions/payments"
import { toast } from "sonner"
import imageCompression from 'browser-image-compression'

export function ConfirmPaymentModal({ payment }: { payment: any }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  
  const today = new Date().toISOString().split('T')[0]

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    formData.append('paymentId', payment.id)

    const file = formData.get('receipt') as File
    if (file && file.size > 0 && file.type.startsWith('image/')) {
      try {
        const compressed = await imageCompression(file, { maxSizeMB: 1, useWebWorker: true })
        formData.set('receipt', new File([compressed], file.name, { type: file.type }))
      } catch (err) {
        console.error("Erro ao comprimir", err)
      }
    }

    const result = await confirmPayment(formData)
    if (result.success) {
      toast.success("Pagamento confirmado com sucesso!")
      setOpen(false)
    } else {
      toast.error("Erro ao processar pagamento.")
    }
    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center justify-center rounded-md h-6 px-3 text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors">
        Dar Baixa
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar Pagamento</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Data do Pagamento</Label>
            <Input name="paymentDate" type="date" defaultValue={today} required />
            <p className="text-[10px] text-muted-foreground">A pasta do comprovante será organizada por esta data.</p>
          </div>

          <div className="space-y-2">
            <Label>Nome da Pasta (Opcional)</Label>
            <Input name="folderName" placeholder="Ex: Uniforme, Matrícula..." />
            <p className="text-[10px] text-muted-foreground">Se deixar vazio, usaremos o padrão (Mês/Ano ou Título da Taxa).</p>
          </div>

          <div className="space-y-2">
            <Label>Anexar Comprovante (Opcional)</Label>
            <Input name="receipt" type="file" accept="image/*,.pdf" />
          </div>
          <Button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-700">
            {loading ? "Processando..." : "Confirmar e Enviar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}