"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createBatchExtraPayments } from "@/app/actions/payments"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

type Student = {
  id: string;
  full_name: string;
}

export function BatchExtraPaymentModal({ students }: { students: Student[] }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const router = useRouter()

  const toggleStudent = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(studentId => studentId !== id) : [...prev, id]
    )
  }

  const toggleAll = () => {
    if (selectedIds.length === students.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(students.map(s => s.id))
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    
    if (selectedIds.length === 0) {
      toast.error("Selecione pelo menos um aluno!")
      return
    }

    setLoading(true)
    const formData = new FormData(e.currentTarget)
    const title = formData.get("title") as string
    const amount = parseFloat(formData.get("amount") as string)
    const dueDate = formData.get("due_date") as string

    try {
      const result = await createBatchExtraPayments(selectedIds, title, amount, dueDate)
      
      if (result.success) {
        toast.success(`Taxa lançada para ${result.count} aluno(s)!`)
        setOpen(false)
        setSelectedIds([])
        router.refresh()
      }
    } catch (error) {
      console.error(error)
      toast.error("Erro ao lançar as cobranças.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <div className="bg-white text-black border-2 border-black px-4 py-2 h-10 text-sm font-black uppercase tracking-widest hover:bg-slate-100 transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center">
          Taxa em Lote
        </div>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[800px] w-[95vw] rounded-x1 border-t-4 border-t-black p-6 md:p-8">
        <DialogHeader className="border-b border-slate-200 pb-4 mb-2">
          <DialogTitle className="text-2xl font-black uppercase tracking-tighter">Cobrança em Lote</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={onSubmit} className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-xs font-black text-black uppercase tracking-widest ml-1">Descrição</Label>
                <Input id="title" name="title" placeholder="Ex: Figurino Festival Vivus..." className="rounded-x1 border-slate-300 focus-visible:ring-black h-12 text-sm px-4 font-semibold w-full" required />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="amount" className="text-xs font-black text-black uppercase tracking-widest ml-1">Valor (R$)</Label>
                  <Input id="amount" name="amount" type="number" step="0.01" placeholder="150.00" className="rounded-x1 border-slate-300 focus-visible:ring-black h-12 text-sm px-4 font-semibold w-full" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="due_date" className="text-xs font-black text-black uppercase tracking-widest ml-1">Vencimento</Label>
                  <Input id="due_date" name="due_date" type="date" className="rounded-x1 border-slate-300 focus-visible:ring-black h-12 text-sm px-4 font-semibold w-full" required />
                </div>
              </div>
            </div>

            <div className="space-y-2 flex flex-col h-full md:border-l md:border-slate-200 md:pl-8">
              <div className="flex justify-between items-end mb-2">
                <Label className="text-xs font-black text-black uppercase tracking-widest ml-1">
                  Alunos ({selectedIds.length}/{students.length})
                </Label>
                <button type="button" onClick={toggleAll} className="text-[10px] font-black text-black uppercase hover:underline">
                  {selectedIds.length === students.length ? "Desmarcar Todos" : "Selecionar Todos"}
                </button>
              </div>
              
              <div className="border border-slate-300 bg-slate-50 p-3 h-56 overflow-y-auto space-y-1 shadow-inner">
                {students.map(student => (
                  <label key={student.id} className="flex items-center gap-3 p-2 hover:bg-slate-200 cursor-pointer transition-colors border-b border-slate-200 last:border-b-0">
                    <input 
                      type="checkbox" 
                      checked={selectedIds.includes(student.id)}
                      onChange={() => toggleStudent(student.id)}
                      className="accent-black w-4 h-4 cursor-pointer flex-shrink-0"
                    />
                    <span className="text-sm font-semibold text-slate-800">{student.full_name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full bg-black text-white hover:bg-slate-800 rounded-x1 font-bold uppercase tracking-widest h-14 mt-4" disabled={loading}>
            {loading ? "Processando Lote..." : `Lançar para ${selectedIds.length} Aluno(s)`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}