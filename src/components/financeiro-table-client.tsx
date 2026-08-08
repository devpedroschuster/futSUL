"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback, useTransition, useState, useEffect, useRef } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ConfirmPaymentModal } from "@/components/confirm-payment-modal"
import { EditPaymentModal } from "@/components/edit-payment-modal"
import { DeletePaymentButton } from "@/components/delete-payment-button"
import { ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react"

// ──────────────────────────────────────────────────────────────────────────────
// Tipos
// ──────────────────────────────────────────────────────────────────────────────

type OrderBy = "due_date" | "payment_date" | "amount" | "nome"
type OrderDir = "asc" | "desc"

interface Filters {
  nome:      string
  mes:       string
  status:    string
  tipo:      string
  orderBy:   OrderBy
  orderDir:  OrderDir
}

interface Props {
  initialPayments: any[]
  totalCount:      number
  totalPages:      number
  currentPage:     number
  pageSize:        number
  initialFilters:  Filters
}

// ──────────────────────────────────────────────────────────────────────────────
// Helper: formata data "YYYY-MM-DD" → "DD/MM/YYYY" sem criar um Date object
// (evita o problema de timezone que deslocava o dia em -1).
// ──────────────────────────────────────────────────────────────────────────────
function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-"
  const raw = dateStr.split("T")[0]           // remove parte de hora se existir
  const [year, month, day] = raw.split("-")
  return `${day}/${month}/${year}`
}

function formatBRL(value: number | string): string {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
}

// ──────────────────────────────────────────────────────────────────────────────
// Componente
// ──────────────────────────────────────────────────────────────────────────────

export function FinanceiroTableClient({
  initialPayments,
  totalCount,
  totalPages,
  currentPage,
  pageSize,
  initialFilters,
}: Props) {
  const router      = useRouter()
  const pathname    = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  // Estado local para o campo de nome — desacopla o input da URL
  // para evitar perda de caracteres ao digitar (re-render por navegação).
  const [localNome, setLocalNome] = useState(initialFilters.nome)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sincroniza quando a URL muda externamente (ex: botão "Limpar filtros")
  useEffect(() => {
    setLocalNome(initialFilters.nome)
  }, [initialFilters.nome])

  // ── Atualiza a URL com novos parâmetros ────────────────────────────────────
  const updateParams = useCallback(
    (updates: Partial<Filters & { page: string }>) => {
      const current = new URLSearchParams(Array.from(searchParams.entries()))

      // "status", "mes", "orderBy" e "orderDir" devem SEMPRE estar presentes
      // na URL (inclusive vazios/"status"=""), para que o servidor distinga
      // "Todos" de "não informado" (que cairia no default). Os demais
      // parâmetros podem ser removidos quando vazios.
      Object.entries(updates).forEach(([key, value]) => {
        if (value || key === "status" || key === "mes" || key === "orderBy" || key === "orderDir") {
          current.set(key, value)
        } else {
          current.delete(key)
        }
      })

      // Qualquer mudança de filtro volta para página 1 (exceto navegação de página
      // e mudança de ordenação, que mantém a página atual não fazem sentido re-setar,
      // mas por simplicidade e consistência com o restante dos filtros, resetamos também).
      if (!("page" in updates)) current.set("page", "1")

      startTransition(() => {
        router.push(`${pathname}?${current.toString()}`)
      })
    },
    [pathname, router, searchParams]
  )

  const handleFilterChange = (key: keyof Filters, value: string) => {
    if (key === "nome") {
      setLocalNome(value)
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        updateParams({ nome: value })
      }, 400)
    } else {
      updateParams({ [key]: value } as Partial<Filters>)
    }
  }

  const goToPage = (p: number) =>
    updateParams({ page: String(p) })

  // ── Ordenação por coluna ─────────────────────────────────────────────────
  // Clicar numa coluna já ordenada inverte a direção; clicar em outra coluna
  // ordena por ela em ordem ascendente.
  const toggleSort = (column: OrderBy) => {
    if (initialFilters.orderBy === column) {
      updateParams({ orderBy: column, orderDir: initialFilters.orderDir === "asc" ? "desc" : "asc" })
    } else {
      updateParams({ orderBy: column, orderDir: "asc" })
    }
  }

  function SortIcon({ column }: { column: OrderBy }) {
    if (initialFilters.orderBy !== column) {
      return <ArrowUpDown className="h-3 w-3 text-slate-400" />
    }
    return initialFilters.orderDir === "asc"
      ? <ArrowUp className="h-3 w-3 text-black" />
      : <ArrowDown className="h-3 w-3 text-black" />
  }

  function SortableHead({ column, children, className }: { column: OrderBy; children: React.ReactNode; className?: string }) {
    return (
      <TableHead className={className}>
        <button
          type="button"
          onClick={() => toggleSort(column)}
          className="flex items-center gap-1 font-bold text-slate-700 hover:text-black transition-colors"
          title="Ordenar"
        >
          {children}
          <SortIcon column={column} />
        </button>
      </TableHead>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* ── Barra de Filtros ── */}
      <div className="bg-white p-4 border border-slate-300 shadow-sm flex flex-col md:flex-row gap-4 flex-wrap">

        <div className="space-y-1 flex-1 min-w-[200px]">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Aluno</label>
          <Input
            placeholder="Buscar por nome..."
            value={localNome}
            onChange={(e) => handleFilterChange("nome", e.target.value)}
            className="bg-slate-50 border-slate-300 h-9 text-sm focus-visible:ring-black"
          />
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Mês ref.</label>
          <div className="relative flex items-center">
            <Input
              type="month"
              value={initialFilters.mes}
              onChange={(e) => handleFilterChange("mes", e.target.value)}
              className="bg-slate-50 border-slate-300 h-9 text-sm focus-visible:ring-black pr-7"
            />
            {initialFilters.mes && (
              <button
                type="button"
                onClick={() => handleFilterChange("mes", "")}
                className="absolute right-2 text-slate-400 hover:text-slate-700 transition-colors leading-none"
                title="Limpar filtro de mês"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label htmlFor="tipo-filter" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Tipo</label>
          <select
            id="tipo-filter"
            value={initialFilters.tipo}
            onChange={(e) => handleFilterChange("tipo", e.target.value)}
            className="flex h-9 w-full border border-slate-300 bg-slate-50 px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
          >
            <option value="">Todos</option>
            <option value="monthly">Mensalidade</option>
            <option value="extra">Taxa Extra</option>
          </select>
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label htmlFor="status-filter" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Situação</label>
          <select
            id="status-filter"
            value={initialFilters.status}
            onChange={(e) => handleFilterChange("status", e.target.value)}
            className="flex h-9 w-full border border-slate-300 bg-slate-50 px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
          >
            <option value="">Todos</option>
            <option value="pending">Pendente</option>
            <option value="paid">Pago</option>
          </select>
        </div>

        <div className="space-y-1 w-full sm:w-48">
          <label htmlFor="orderby-filter" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Ordenar por</label>
          <div className="flex gap-1">
            <select
              id="orderby-filter"
              value={initialFilters.orderBy}
              onChange={(e) => updateParams({ orderBy: e.target.value as OrderBy, orderDir: initialFilters.orderDir })}
              className="flex h-9 w-full border border-slate-300 bg-slate-50 px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
            >
              <option value="due_date">Vencimento</option>
              <option value="payment_date">Data de pagamento</option>
              <option value="amount">Valor</option>
              <option value="nome">Aluno</option>
            </select>
            <button
              type="button"
              onClick={() => updateParams({ orderBy: initialFilters.orderBy, orderDir: initialFilters.orderDir === "asc" ? "desc" : "asc" })}
              className="flex items-center justify-center h-9 w-9 shrink-0 border border-slate-300 bg-slate-50 hover:bg-slate-200 transition-colors"
              title={initialFilters.orderDir === "asc" ? "Ordem crescente" : "Ordem decrescente"}
            >
              {initialFilters.orderDir === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Indicador de carregamento */}
        {isPending && (
          <div className="self-end pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">
            Carregando...
          </div>
        )}
      </div>

      {/* ── Sumário ── */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
        <span>
          {totalCount === 0
            ? "Nenhum registro encontrado"
            : `${totalCount} registro${totalCount !== 1 ? "s" : ""} encontrado${totalCount !== 1 ? "s" : ""}`}
          {totalPages > 1 && ` — página ${currentPage} de ${totalPages}`}
        </span>
        {totalCount === 0 && initialFilters.status === "pending" && (
          <span className="text-emerald-600 font-bold">
            Tudo em dia neste período! 🎉
          </span>
        )}
      </div>

      {/* ── Tabela ── */}
      <div className="border border-slate-300 bg-white overflow-x-auto shadow-sm">
        <Table className="whitespace-nowrap text-sm">
          <TableHeader className="bg-slate-100 border-b border-slate-300">
            <TableRow className="hover:bg-slate-100">
              <TableHead className="w-12 border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Nº</TableHead>
              <SortableHead column="nome" className="border-r border-slate-300 px-3 py-2 h-9">Aluno</SortableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9">Descrição</TableHead>
              <SortableHead column="amount" className="border-r border-slate-300 px-3 py-2 h-9">Valor</SortableHead>
              <SortableHead column="due_date" className="border-r border-slate-300 px-3 py-2 h-9">Vencimento</SortableHead>
              <SortableHead column="payment_date" className="border-r border-slate-300 px-3 py-2 h-9">Data pag.</SortableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Status</TableHead>
              <TableHead className="px-3 py-2 font-bold text-slate-700 h-9 text-center bg-slate-200 sticky right-0 z-10">Ações</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {initialPayments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-slate-400 font-medium">
                  <div className="space-y-3">
                    <p>Nenhum registro encontrado com estes filtros.</p>
                    <button
                      onClick={() => updateParams({ nome: "", status: "", tipo: "", page: "1" })}
                      className="text-xs font-bold text-black underline underline-offset-2 hover:no-underline"
                    >
                      Limpar filtros
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              initialPayments.map((payment, index) => {
                // Número sequencial real considerando a página atual
                const sequentialNumber = (currentPage - 1) * pageSize + index + 1

                return (
                  <TableRow
                    key={payment.id}
                    className="hover:bg-slate-200 transition-colors border-b border-slate-200 group/row"
                  >
                    <TableCell className="border-r border-slate-200 px-3 py-1.5 font-bold text-xs text-slate-400 text-center">
                      {sequentialNumber}
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5 font-medium text-slate-900">
                      {payment.students?.full_name ?? "Aluno removido"}
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-700">{payment.title}</span>
                        {payment.type === "extra" && (
                          <span className="text-[9px] font-black uppercase tracking-wider text-black bg-slate-200 px-1.5 py-0.5 rounded-sm">
                            Extra
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5 font-bold text-slate-800">
                      {formatBRL(payment.amount)}
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-600">
                      {formatDate(payment.due_date)}
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5 text-center text-slate-600">
                      {formatDate(payment.payment_date)}
                    </TableCell>

                    <TableCell className="border-r border-slate-200 px-3 py-1.5 text-center">
                      {payment.status === "paid" ? (
                        <span className="inline-block bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">
                          Pago
                        </span>
                      ) : (
                        <span className="inline-block bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">
                          Pendente
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-3 py-1.5 text-center bg-white sticky right-0 shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)] border-l border-slate-200 group-hover/row:bg-slate-200 transition-colors">
                      <div className="flex items-center justify-center gap-2">
                        {payment.status === "pending" ? (
                          <>
                            <ConfirmPaymentModal payment={payment} />
                            <EditPaymentModal payment={payment} />
                            <DeletePaymentButton
                              paymentId={payment.id}
                              paymentTitle={payment.title}
                            />
                          </>
                        ) : (
                          <>
                            <EditPaymentModal payment={payment} />
                            {payment.receipt_url ? (
                              <a
                                href={payment.receipt_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center rounded border border-slate-300 bg-slate-50 text-slate-700 px-3 py-1 text-[10px] font-bold hover:bg-slate-200 transition-colors uppercase tracking-wider"
                              >
                                Comprovante
                              </a>
                            ) : (
                              <span className="text-xs text-slate-400 font-mono">—</span>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* ── Paginação ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-500 font-medium">
            Mostrando {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, totalCount)} de {totalCount}
          </p>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || isPending}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {/* Páginas numeradas — mostra no máx. 5 ao redor da atual */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .reduce<(number | "…")[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("…")
                acc.push(p)
                return acc
              }, [])
              .map((item, idx) =>
                item === "…" ? (
                  <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 text-sm">…</span>
                ) : (
                  <Button
                    key={item}
                    variant={item === currentPage ? "default" : "outline"}
                    size="sm"
                    onClick={() => goToPage(item as number)}
                    disabled={isPending}
                    className={[
                      "h-8 w-8 p-0 text-xs font-bold",
                      item === currentPage ? "bg-black text-white hover:bg-slate-800" : "",
                    ].join(" ")}
                  >
                    {item}
                  </Button>
                )
              )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages || isPending}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}