"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createExtraPayment } from "@/app/actions/payments"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

export function CreateExtraPaymentModal({ studentId, studentName }: { studentId: string, studentName: string }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const title = formData.get("title") as string
    const amount = parseFloat(formData.get("amount") as string)
    const dueDate = formData.get("due_date") as string

    try {
      const result = await createExtraPayment(studentId, title, amount, dueDate)
      
      if (result.success) {
        toast.success("Taxa extra lançada com sucesso!")
        setOpen(false)
        router.refresh()
      }
    } catch (error) {
      console.error(error)
      toast.error("Erro ao lançar a cobrança.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <div className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-md text-sm font-medium cursor-pointer transition-colors inline-flex items-center justify-center">
          + Lançar Taxa Extra
        </div>
      </DialogTrigger>
      
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova Cobrança Extra - {studentName}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="title">Descrição da Cobrança</Label>
            <Input 
              id="title" 
              name="title" 
              placeholder="Ex: Figurino Festival, Workshop..." 
              required 
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Valor (R$)</Label>
              <Input 
                id="amount" 
                name="amount" 
                type="number" 
                step="0.01" 
                placeholder="Ex: 150.00" 
                required 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="due_date">Data de Vencimento</Label>
              <Input 
                id="due_date" 
                name="due_date" 
                type="date" 
                required 
              />
            </div>
          </div>

          <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={loading}>
            {loading ? "Processando..." : "Confirmar Lançamento"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}