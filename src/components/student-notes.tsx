"use client"

import { useState, useRef } from "react"
import { saveStudentNotes } from "@/app/actions/student-notes"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import dynamic from "next/dynamic"
import 'react-quill-new/dist/quill.snow.css'

// @ts-ignore
const ReactQuill = dynamic(() => import('react-quill-new'), {
  ssr: false,
  loading: () => (
    <div className="h-[160px] rounded-xl border border-border bg-muted flex items-center justify-center">
      <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Carregando editor...</span>
    </div>
  ),
}) as any

const QUILL_MODULES = {
  toolbar: [
    [{ font: [] }],
    [{ size: ['small', false, 'large', 'huge'] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ color: [] }, { background: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['clean'],
  ],
}

const QUILL_FORMATS = [
  'font', 'size',
  'bold', 'italic', 'underline', 'strike',
  'color', 'background',
  'list',
]

interface StudentNotesProps {
  studentId: string
  initialNotes?: string
}

export function StudentNotes({ studentId, initialNotes = "" }: StudentNotesProps) {
  const [notes, setNotes] = useState(initialNotes)
  const [isSaving, setIsSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleChange = (value: string) => {
    setNotes(value)
    setIsDirty(true)

    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      handleSave(value)
    }, 1500)
  }

  const handleSave = async (value?: string) => {
    const textToSave = value ?? notes
    setIsSaving(true)
    try {
      const result = await saveStudentNotes(studentId, textToSave)
      if (result.success) {
        setIsDirty(false)
        toast.success("Anotações salvas!")
      } else {
        toast.error("Erro ao salvar anotações.")
      }
    } catch {
      toast.error("Erro ao salvar anotações.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="pt-4 border-t border-border space-y-2">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
          Anotações
        </p>
        {isDirty && (
          <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">
            {isSaving ? "Salvando..." : "Não salvo"}
          </span>
        )}
        {!isDirty && notes && notes !== "<p><br></p>" && (
          <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider">
            Salvo ✓
          </span>
        )}
      </div>

      <div className="student-notes-editor rounded-xl overflow-hidden border border-border">
        <ReactQuill
          theme="snow"
          value={notes}
          onChange={handleChange}
          modules={QUILL_MODULES}
          formats={QUILL_FORMATS}
          placeholder="Escreva observações sobre este aluno..."
        />
      </div>

      <Button
        type="button"
        size="sm"
        disabled={isSaving || !isDirty}
        onClick={() => handleSave()}
        className="w-full bg-foreground hover:bg-foreground text-background rounded-xl text-xs font-bold uppercase tracking-widest h-9 disabled:opacity-40 transition-all"
      >
        {isSaving ? "Salvando..." : "Salvar Anotações"}
      </Button>

      <style jsx global>{`
        .student-notes-editor .ql-toolbar {
          border: none !important;
          border-bottom: 1px solid #e2e8f0 !important;
          background: #f8fafc;
          padding: 6px 8px !important;
          flex-wrap: wrap;
        }
        .student-notes-editor .ql-toolbar .ql-formats {
          margin-right: 8px !important;
        }
        .student-notes-editor .ql-container {
          border: none !important;
          font-family: inherit !important;
          background: #f8fafc;
        }
        .student-notes-editor .ql-editor {
          font-size: 14px;
          color: #1e293b;
          min-height: 120px;
          padding: 10px 14px;
        }
        .student-notes-editor .ql-editor.ql-blank::before {
          color: #94a3b8;
          font-style: normal;
          font-size: 13px;
        }
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-label::before,
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-item::before {
          content: 'Normal';
        }
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-label[data-value=small]::before,
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-item[data-value=small]::before {
          content: 'Pequeno';
        }
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-label[data-value=large]::before,
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-item[data-value=large]::before {
          content: 'Grande';
        }
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-label[data-value=huge]::before,
        .student-notes-editor .ql-snow .ql-picker.ql-size .ql-picker-item[data-value=huge]::before {
          content: 'Enorme';
        }
        .student-notes-editor .ql-snow.ql-toolbar button:hover,
        .student-notes-editor .ql-snow .ql-toolbar button:hover {
          color: #059669 !important;
        }
        .student-notes-editor .ql-snow.ql-toolbar button.ql-active,
        .student-notes-editor .ql-snow .ql-toolbar button.ql-active {
          color: #059669 !important;
        }
        .student-notes-editor .ql-snow .ql-stroke {
          stroke: #64748b;
        }
        .student-notes-editor .ql-snow button:hover .ql-stroke,
        .student-notes-editor .ql-snow button.ql-active .ql-stroke {
          stroke: #059669 !important;
        }
        .student-notes-editor .ql-snow .ql-fill {
          fill: #64748b;
        }
        .student-notes-editor .ql-snow button:hover .ql-fill,
        .student-notes-editor .ql-snow button.ql-active .ql-fill {
          fill: #059669 !important;
        }
      `}</style>
    </div>
  )
}