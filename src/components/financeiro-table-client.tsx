"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback, useTransition, useState, useEffect, useRef, useMemo } from "react"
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

interface TableColumnRow {
  id: string
  table_key: string
  column_key: string
  label: string
  is_visible: boolean
  display_order: number
  // Enriquecidos por getTableSettings a partir do catálogo estático
  // (TABLE_COLUMNS.financeiro em lib/table-columns.ts).
  field_type?: "text" | "boolean" | "file"
  sortable?: boolean
}

interface Props {
  initialPayments: any[]
  totalCount:      number
  totalPages:      number
  currentPage:     number
  pageSize:        number
  initialFilters:  Filters
  initialColumnsConfig: TableColumnRow[]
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
// Registro de colunas — cada column_key sabe renderizar sua própria célula.
// Não precisa de sortKey separado: column.sortable já vem certo do catálogo
// estático (TABLE_COLUMNS.financeiro), e as únicas 4 chaves marcadas como
// sortable ali (nome, amount, due_date, payment_date) já batem 1:1 com o
// tipo OrderBy usado pela ordenação server-side.
// ──────────────────────────────────────────────────────────────────────────────
const COLUMN_REGISTRY: Record<string, (payment: any) => React.ReactNode> = {
  nome: (payment) => payment.students?.full_name ?? "Aluno removido",
  descricao: (payment) => (
    <div className="flex items-center gap-2">
      <span className="text-foreground">{payment.title}</span>
      {payment.type === "extra" && (
        <span className="text-[9px] font-black uppercase tracking-wider text-foreground bg-muted px-1.5 py-0.5 rounded-sm">
          Extra
        </span>
      )}
    </div>
  ),
  amount: (payment) => formatBRL(payment.amount),
  due_date: (payment) => formatDate(payment.due_date),
  payment_date: (payment) => formatDate(payment.payment_date),
  status: (payment) =>
    payment.status === "paid" ? (
      <span className="inline-block bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">
        Pago
      </span>
    ) : (
      <span className="inline-block bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">
        Pendente
      </span>
    ),
}

// Classe de célula por coluna — mesmo espírito do CELL_CLASSNAMES em
// alunos-table-client.tsx. Chaves fora daqui usam o default.
const DEFAULT_CELL_CLASS = "text-muted-foreground"
const CELL_CLASSNAMES: Record<string, string> = {
  nome: "font-medium text-foreground",
  amount: "font-bold text-foreground",
  status: "text-center",
}
function cellClassName(columnKey: string) {
  if (CELL_CLASSNAMES[columnKey]) return CELL_CLASSNAMES[columnKey]
  if (columnKey === "payment_date") return `${DEFAULT_CELL_CLASS} text-center`
  return DEFAULT_CELL_CLASS
}

function renderCell(columnKey: string, payment: any): React.ReactNode {
  const renderer = COLUMN_REGISTRY[columnKey]
  return renderer ? renderer(payment) : "-"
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
  initialColumnsConfig,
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

  // Só colunas visíveis, na ordem definida pelo admin em
  // /admin/configuracoes/tabela-financeiro.
  const visibleColumns = useMemo(() => {
    return [...initialColumnsConfig]
      .filter((c) => c.is_visible)
      .sort((a, b) => a.display_order - b.display_order)
  }, [initialColumnsConfig])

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
      return <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
    }
    return initialFilters.orderDir === "asc"
      ? <ArrowUp className="h-3 w-3 text-foreground" />
      : <ArrowDown className="h-3 w-3 text-foreground" />
  }

  function SortableHead({ column, children, className }: { column: OrderBy; children: React.ReactNode; className?: string }) {
    return (
      <TableHead className={className}>
        <button
          type="button"
          onClick={() => toggleSort(column)}
          className="flex items-center gap-1 font-bold text-foreground hover:text-foreground transition-colors"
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
      <div className="bg-card p-4 border border-border shadow-sm flex flex-col md:flex-row gap-4 flex-wrap">

        <div className="space-y-1 flex-1 min-w-[200px]">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Aluno</label>
          <Input
            placeholder="Buscar por nome..."
            value={localNome}
            onChange={(e) => handleFilterChange("nome", e.target.value)}
            className="bg-muted border-border h-9 text-sm focus-visible:ring-foreground"
          />
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Mês ref.</label>
          <div className="relative flex items-center">
            <Input
              type="month"
              value={initialFilters.mes}
              onChange={(e) => handleFilterChange("mes", e.target.value)}
              className="bg-muted border-border h-9 text-sm focus-visible:ring-foreground pr-7"
            />
            {initialFilters.mes && (
              <button
                type="button"
                onClick={() => handleFilterChange("mes", "")}
                className="absolute right-2 text-muted-foreground hover:text-foreground transition-colors leading-none"
                title="Limpar filtro de mês"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label htmlFor="tipo-filter" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Tipo</label>
          <select
            id="tipo-filter"
            value={initialFilters.tipo}
            onChange={(e) => handleFilterChange("tipo", e.target.value)}
            className="flex h-9 w-full border border-border bg-muted px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-foreground"
          >
            <option value="">Todos</option>
            <option value="monthly">Mensalidade</option>
            <option value="extra">Taxa Extra</option>
          </select>
        </div>

        <div className="space-y-1 w-full sm:w-40">
          <label htmlFor="status-filter" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Situação</label>
          <select
            id="status-filter"
            value={initialFilters.status}
            onChange={(e) => handleFilterChange("status", e.target.value)}
            className="flex h-9 w-full border border-border bg-muted px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-foreground"
          >
            <option value="">Todos</option>
            <option value="pending">Pendente</option>
            <option value="paid">Pago</option>
          </select>
        </div>

        <div className="space-y-1 w-full sm:w-48">
          <label htmlFor="orderby-filter" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Ordenar por</label>
          <div className="flex gap-1">
            <select
              id="orderby-filter"
              value={initialFilters.orderBy}
              onChange={(e) => updateParams({ orderBy: e.target.value as OrderBy, orderDir: initialFilters.orderDir })}
              className="flex h-9 w-full border border-border bg-muted px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-foreground"
            >
              <option value="due_date">Vencimento</option>
              <option value="payment_date">Data de pagamento</option>
              <option value="amount">Valor</option>
              <option value="nome">Aluno</option>
            </select>
            <button
              type="button"
              onClick={() => updateParams({ orderBy: initialFilters.orderBy, orderDir: initialFilters.orderDir === "asc" ? "desc" : "asc" })}
              className="flex items-center justify-center h-9 w-9 shrink-0 border border-border bg-muted hover:bg-muted transition-colors"
              title={initialFilters.orderDir === "asc" ? "Ordem crescente" : "Ordem decrescente"}
            >
              {initialFilters.orderDir === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Indicador de carregamento */}
        {isPending && (
          <div className="self-end pb-1 text-[10px] font-bold text-muted-foreground uppercase tracking-widest animate-pulse">
            Carregando...
          </div>
        )}
      </div>

      {/* ── Sumário ── */}
      <div className="flex items-center justify-between text-xs text-muted-foreground font-medium px-1">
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
      <div className="border border-border bg-card overflow-x-auto shadow-sm">
        <Table className="whitespace-nowrap text-sm">
          <TableHeader className="bg-muted border-b border-border">
            <TableRow className="hover:bg-muted">
              <TableHead className="w-12 border-r border-border px-3 py-2 font-bold text-foreground h-9 text-center">Nº</TableHead>

              {visibleColumns.map((column) =>
                column.sortable ? (
                  <SortableHead
                    key={column.id}
                    column={column.column_key as OrderBy}
                    className="border-r border-border px-3 py-2 h-9"
                  >
                    {column.label}
                  </SortableHead>
                ) : (
                  <TableHead
                    key={column.id}
                    className="border-r border-border px-3 py-2 font-bold text-foreground h-9"
                  >
                    {column.label}
                  </TableHead>
                )
              )}

              <TableHead className="px-3 py-2 font-bold text-foreground h-9 text-center bg-muted sticky right-0 z-10">Ações</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {initialPayments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={visibleColumns.length + 2} className="text-center py-12 text-muted-foreground font-medium">
                  <div className="space-y-3">
                    <p>Nenhum registro encontrado com estes filtros.</p>
                    <button
                      onClick={() => updateParams({ nome: "", status: "", tipo: "", page: "1" })}
                      className="text-xs font-bold text-foreground underline underline-offset-2 hover:no-underline"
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
                    className="hover:bg-muted transition-colors border-b border-border group/row"
                  >
                    <TableCell className="border-r border-border px-3 py-1.5 font-bold text-xs text-muted-foreground text-center">
                      {sequentialNumber}
                    </TableCell>

                    {visibleColumns.map((column) => (
                      <TableCell
                        key={column.id}
                        className={`border-r border-border px-3 py-1.5 ${cellClassName(column.column_key)}`}
                      >
                        {renderCell(column.column_key, payment)}
                      </TableCell>
                    ))}

                    <TableCell className="px-3 py-1.5 text-center bg-card sticky right-0 shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)] border-l border-border group-hover/row:bg-muted transition-colors">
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
                                className="inline-flex items-center justify-center rounded border border-border bg-muted text-foreground px-3 py-1 text-[10px] font-bold hover:bg-muted transition-colors uppercase tracking-wider"
                              >
                                Comprovante
                              </a>
                            ) : (
                              <span className="text-xs text-muted-foreground font-mono">—</span>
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
          <p className="text-xs text-muted-foreground font-medium">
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
                  <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground text-sm">…</span>
                ) : (
                  <Button
                    key={item}
                    variant={item === currentPage ? "default" : "outline"}
                    size="sm"
                    onClick={() => goToPage(item as number)}
                    disabled={isPending}
                    className={[
                      "h-8 w-8 p-0 text-xs font-bold",
                      item === currentPage ? "bg-foreground text-background hover:bg-foreground" : "",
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