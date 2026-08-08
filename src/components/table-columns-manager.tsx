"use client"

import { useEffect, useState } from "react"
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd"
import { GripVertical, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { toast } from "sonner"
import {
  updateTableColumnLabel,
  toggleTableColumnVisible,
  reorderTableColumns,
  ensureTableColumnsSeeded,
} from "@/app/actions/table-settings"
import { TableKey } from "@/lib/table-columns"

interface TableColumnRow {
  id: string
  table_key: string
  column_key: string
  label: string
  is_visible: boolean
  display_order: number
}

export function TableColumnsManager({
  tableKey,
  initialColumns,
}: {
  tableKey: TableKey
  initialColumns: TableColumnRow[]
}) {
  const [columns, setColumns] = useState<TableColumnRow[]>(
    [...initialColumns].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
  )
  const [savingOrder, setSavingOrder] = useState(false)
  const [seeding, setSeeding] = useState(false)

  // Colunas novas no registro em código ainda não têm linha real no banco
  // (vêm com id "pending-<key>" do fallback em getTableSettings). Antes de
  // permitir qualquer toggle/reorder/edit, precisamos persisti-las — senão
  // as actions rejeitam a ação (ver ensureTableColumnsSeeded no passo 3).
  useEffect(() => {
    const hasPending = columns.some((c) => c.id.startsWith("pending-"))
    if (!hasPending) return

    let cancelled = false
    setSeeding(true)

    ensureTableColumnsSeeded(tableKey).then((res) => {
      if (cancelled) return
      setSeeding(false)
      if (res.success) {
        // A página é um server component: recarregar busca as linhas
        // reais (com ids definitivos) já persistidas no banco.
        window.location.reload()
      } else {
        toast.error(res.error || "Erro ao inicializar colunas.")
      }
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleDragEnd(result: DropResult) {
    if (!result.destination) return

    const reordered = Array.from(columns)
    const [moved] = reordered.splice(result.source.index, 1)
    reordered.splice(result.destination.index, 0, moved)

    setColumns(reordered) // feedback visual imediato
    setSavingOrder(true)

    const res = await reorderTableColumns(tableKey, reordered.map((c) => c.id))
    setSavingOrder(false)

    if (!res.success) {
      toast.error(res.error || "Erro ao salvar a nova ordem.")
      setColumns(initialColumns) // reverte em caso de falha
    }
  }

  if (seeding) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        Inicializando colunas...
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId={`table-columns-${tableKey}`}>
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
              {columns.map((column, index) => (
                <Draggable key={column.id} draggableId={column.id} index={index}>
                  {(dragProvided, dragSnapshot) => (
                    <div
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      className={`flex items-center gap-3 rounded-lg border bg-card p-3 ${
                        dragSnapshot.isDragging ? "shadow-lg ring-2 ring-primary" : ""
                      } ${!column.is_visible ? "opacity-50" : ""}`}
                    >
                      <span
                        {...dragProvided.dragHandleProps}
                        className="cursor-grab text-muted-foreground active:cursor-grabbing shrink-0"
                        title="Arrastar para reordenar"
                      >
                        <GripVertical className="size-4" />
                      </span>

                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-sm truncate block">{column.label}</span>
                        <span className="text-xs text-muted-foreground font-mono">
                          {column.column_key}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <ToggleVisibleButton
                          tableKey={tableKey}
                          column={column}
                          onToggled={(visible) =>
                            setColumns((prev) =>
                              prev.map((c) => (c.id === column.id ? { ...c, is_visible: visible } : c))
                            )
                          }
                        />
                        <EditLabelDialog
                          tableKey={tableKey}
                          column={column}
                          onUpdated={(label) =>
                            setColumns((prev) =>
                              prev.map((c) => (c.id === column.id ? { ...c, label } : c))
                            )
                          }
                        />
                      </div>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {savingOrder && (
        <p className="text-xs text-muted-foreground font-medium">Salvando nova ordem...</p>
      )}

      {columns.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          Nenhuma coluna disponível para esta tabela.
        </p>
      )}
    </div>
  )
}

function ToggleVisibleButton({
  tableKey,
  column,
  onToggled,
}: {
  tableKey: TableKey
  column: TableColumnRow
  onToggled: (visible: boolean) => void
}) {
  const [loading, setLoading] = useState(false)

  async function handleClick() {
    setLoading(true)
    const result = await toggleTableColumnVisible(column.id, tableKey, column.is_visible)
    setLoading(false)

    if (result.success) {
      toast.success(result.newVisible ? "Coluna exibida." : "Coluna ocultada.")
      onToggled(result.newVisible!)
    } else {
      toast.error(result.error || "Erro ao atualizar coluna.")
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`text-[9px] font-black uppercase tracking-widest rounded px-2 h-8 transition-colors disabled:opacity-50 ${
        column.is_visible
          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          : "bg-muted text-muted-foreground hover:bg-muted/70"
      }`}
      title={column.is_visible ? "Ocultar coluna" : "Exibir coluna"}
    >
      {column.is_visible ? "Visível" : "Oculta"}
    </button>
  )
}

function EditLabelDialog({
  tableKey,
  column,
  onUpdated,
}: {
  tableKey: TableKey
  column: TableColumnRow
  onUpdated: (label: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [label, setLabel] = useState(column.label)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    setLoading(true)

    const result = await updateTableColumnLabel(column.id, tableKey, { label })

    setLoading(false)

    if (result.success) {
      toast.success("Coluna atualizada!")
      onUpdated(label.trim())
      setOpen(false)
    } else {
      toast.error(result.error || "Erro ao atualizar coluna.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) setLabel(column.label) }}>
      <DialogTrigger>
        <div
          className="size-8 flex items-center justify-center rounded-md border hover:bg-muted transition-colors cursor-pointer"
          title="Editar rótulo"
        >
          <Pencil className="size-3.5" />
        </div>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar Rótulo da Coluna</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="edit-column-label">Rótulo exibido no cabeçalho</Label>
            <Input
              id="edit-column-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
            />
            <p className="text-[10px] text-muted-foreground font-mono">
              chave interna (fixa): {column.column_key}
            </p>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}