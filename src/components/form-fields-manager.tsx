"use client"

import { useState } from "react"
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd"
import { GripVertical, Plus, Pencil, Trash2, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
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
import { toast } from "sonner"
import {
  createFormField,
  updateFormField,
  toggleFormFieldActive,
  deleteFormField,
  reorderFormFields,
} from "@/app/actions/form-settings"
import { SYSTEM_FIELD_NAMES } from "@/lib/system-fields"

interface FormField {
  id: string
  label: string
  field_name: string
  field_type: string
  is_required: boolean
  is_active: boolean
  display_order: number
}

const FIELD_TYPES = [
  { value: "text", label: "Texto" },
  { value: "boolean", label: "Sim/Não (checkbox)" },
  { value: "file", label: "Arquivo/Imagem" },
]

function isSystemField(field_name: string) {
  return SYSTEM_FIELD_NAMES.includes(field_name)
}

export function FormFieldsManager({ initialFields }: { initialFields: FormField[] }) {
  const [fields, setFields] = useState<FormField[]>(
    [...initialFields].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
  )
  const [savingOrder, setSavingOrder] = useState(false)

  async function handleDragEnd(result: DropResult) {
    if (!result.destination) return

    const reordered = Array.from(fields)
    const [moved] = reordered.splice(result.source.index, 1)
    reordered.splice(result.destination.index, 0, moved)

    setFields(reordered) // feedback visual imediato
    setSavingOrder(true)

    const res = await reorderFormFields(reordered.map((f) => f.id))
    setSavingOrder(false)

    if (!res.success) {
      toast.error("Erro ao salvar a nova ordem.")
      setFields(initialFields) // reverte em caso de falha
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <NewFieldDialog onCreated={(field) => setFields((prev) => [...prev, field])} />
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="form-fields">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
              {fields.map((field, index) => (
                <Draggable key={field.id} draggableId={field.id} index={index}>
                  {(dragProvided, dragSnapshot) => (
                    <div
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      className={`flex items-center gap-3 rounded-lg border bg-card p-3 ${
                        dragSnapshot.isDragging ? "shadow-lg ring-2 ring-primary" : ""
                      } ${!field.is_active ? "opacity-50" : ""}`}
                    >
                      <span
                        {...dragProvided.dragHandleProps}
                        className="cursor-grab text-muted-foreground active:cursor-grabbing shrink-0"
                        title="Arrastar para reordenar"
                      >
                        <GripVertical className="size-4" />
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{field.label}</span>
                          {isSystemField(field.field_name) && (
  <span title="Campo de sistema">
    <Lock className="size-3 text-muted-foreground shrink-0" />
  </span>
)}
                          {field.is_required && (
                            <span className="text-[9px] font-black uppercase tracking-widest text-rose-600">
                              obrigatório
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground font-mono">
                          {field.field_name} · {FIELD_TYPES.find((t) => t.value === field.field_type)?.label ?? field.field_type}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSystemField(field.field_name) ? (
                          <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground px-2">
                            Bloqueado
                          </span>
                        ) : (
                          <>
                            <ToggleActiveButton field={field} onToggled={(active) =>
                              setFields((prev) => prev.map((f) => f.id === field.id ? { ...f, is_active: active } : f))
                            } />
                            <EditFieldDialog field={field} onUpdated={(updated) =>
                              setFields((prev) => prev.map((f) => f.id === field.id ? { ...f, ...updated } : f))
                            } />
                            <DeleteFieldButton field={field} onDeleted={() =>
                              setFields((prev) => prev.filter((f) => f.id !== field.id))
                            } />
                          </>
                        )}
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

      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          Nenhum campo cadastrado ainda. Clique em "Novo Campo" para começar.
        </p>
      )}
    </div>
  )
}

function NewFieldDialog({ onCreated }: { onCreated: (field: FormField) => void }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [label, setLabel] = useState("")
  const [fieldType, setFieldType] = useState("text")
  const [isRequired, setIsRequired] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    setLoading(true)

    const result = await createFormField({ label, field_type: fieldType, is_required: isRequired })

    setLoading(false)

    if (result.success) {
      toast.success("Campo criado com sucesso!")
      setOpen(false)
      setLabel("")
      setFieldType("text")
      setIsRequired(false)
      // A lista real recarrega via revalidatePath no próximo fetch do server component;
      // aqui só fechamos o modal — o Next vai re-renderizar a página com o dado novo.
      window.location.reload()
    } else {
      toast.error(result.error || "Erro ao criar campo.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <div className="bg-primary text-primary-foreground hover:opacity-90 px-4 py-2 rounded-md text-sm font-bold uppercase tracking-wide cursor-pointer transition-opacity inline-flex items-center gap-2">
          <Plus className="size-4" />
          Novo Campo
        </div>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo Campo da Ficha</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="new-label">Nome do Campo</Label>
            <Input
              id="new-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex: Nome do Responsável"
              required
            />
            {label.trim() && (
              <p className="text-[10px] text-muted-foreground font-mono">
                chave interna: {label.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-type">Tipo de Campo</Label>
            <select
              id="new-type"
              value={fieldType}
              onChange={(e) => setFieldType(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              {FIELD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="new-required"
              checked={isRequired}
              onCheckedChange={(checked: boolean) => setIsRequired(checked)}
            />
            <Label htmlFor="new-required">Campo obrigatório</Label>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Criando..." : "Criar Campo"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditFieldDialog({ field, onUpdated }: { field: FormField; onUpdated: (f: Partial<FormField>) => void }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [label, setLabel] = useState(field.label)
  const [isRequired, setIsRequired] = useState(field.is_required)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    const result = await updateFormField(field.id, { label, is_required: isRequired })

    setLoading(false)

    if (result.success) {
      toast.success("Campo atualizado!")
      onUpdated({ label, is_required: isRequired })
      setOpen(false)
    } else {
      toast.error(result.error || "Erro ao atualizar campo.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <div className="size-8 flex items-center justify-center rounded-md border hover:bg-muted transition-colors cursor-pointer" title="Editar">
          <Pencil className="size-3.5" />
        </div>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar Campo</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="edit-label">Nome do Campo</Label>
            <Input id="edit-label" value={label} onChange={(e) => setLabel(e.target.value)} required />
            <p className="text-[10px] text-muted-foreground font-mono">
              chave interna (fixa): {field.field_name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="edit-required"
              checked={isRequired}
              onCheckedChange={(checked: boolean) => setIsRequired(checked)}
            />
            <Label htmlFor="edit-required">Campo obrigatório</Label>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ToggleActiveButton({ field, onToggled }: { field: FormField; onToggled: (active: boolean) => void }) {
  const [loading, setLoading] = useState(false)

  async function handleClick() {
    setLoading(true)
    const result = await toggleFormFieldActive(field.id, field.is_active)
    setLoading(false)

    if (result.success) {
      toast.success(result.newActive ? "Campo ativado." : "Campo desativado.")
      onToggled(result.newActive!)
    } else {
      toast.error(result.error || "Erro ao atualizar campo.")
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`text-[9px] font-black uppercase tracking-widest rounded px-2 h-8 transition-colors disabled:opacity-50 ${
        field.is_active
          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          : "bg-muted text-muted-foreground hover:bg-muted/70"
      }`}
      title={field.is_active ? "Desativar campo" : "Ativar campo"}
    >
      {field.is_active ? "Ativo" : "Inativo"}
    </button>
  )
}

function DeleteFieldButton({ field, onDeleted }: { field: FormField; onDeleted: () => void }) {
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    setLoading(true)
    const result = await deleteFormField(field.id)
    setLoading(false)

    if (result.success) {
      toast.success("Campo excluído.")
      onDeleted()
    } else {
      toast.error(result.error || "Erro ao excluir campo.")
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={loading}
        className="size-8 flex items-center justify-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
        title="Excluir campo"
      >
        <Trash2 className="size-3.5" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-rose-700">Excluir campo "{field.label}"?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação é <strong>permanente</strong>. O campo some do formulário de cadastro.
            Alunos que já preencheram esse dado mantêm o valor salvo no cadastro deles,
            mas ele não terá mais onde ser exibido/editado.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} className="bg-rose-600 text-white hover:bg-rose-700">
            Sim, excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}