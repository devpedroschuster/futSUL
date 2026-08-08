"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { deletePayment } from "@/app/actions/payments"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface Props {
  paymentId: string
  /** Descrição da cobrança exibida no modal para dar contexto ao operador. */
  paymentTitle?: string
}

export function DeletePaymentButton({ paymentId, paymentTitle }: Props) {
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  async function handleConfirm() {
    setIsDeleting(true)
    try {
      const result = await deletePayment(paymentId)
      if (result.success) {
        toast.success("Cobrança excluída com sucesso.")
        router.refresh()
      } else {
        toast.error("Não foi possível excluir a cobrança. Tente novamente.")
      }
    } catch {
      toast.error("Erro de servidor. Tente novamente.")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={isDeleting}
        title="Excluir esta cobrança"
        className="h-6 px-2 text-[9px] font-black uppercase tracking-widest rounded bg-rose-100 text-rose-700 hover:bg-rose-200 transition-colors disabled:opacity-50"
      >
        {isDeleting ? "..." : "Excluir"}
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-rose-700">
            Excluir cobrança?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            {paymentTitle && (
              <span className="block font-semibold text-foreground">
                "{paymentTitle}"
              </span>
            )}
            <span className="block">
              Esta ação é <strong>permanente e irreversível</strong>. O registro
              será removido do histórico financeiro e não poderá ser recuperado.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            className="bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-600"
          >
            Sim, excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}