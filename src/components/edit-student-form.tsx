"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updateStudent } from "@/app/actions/students"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import imageCompression from 'browser-image-compression';

function maskCPF(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function maskPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, '($1)$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  return digits.replace(/(\d{2})(\d{1})(\d{4})(\d{4})/, '($1) $2.$3-$4');
}

function isCPFField(fieldName: string) {
  const n = fieldName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return n.includes('cpf');
}

function isPhoneField(fieldName: string) {
  const n = fieldName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return n.includes('telefone') || n.includes('celular') || n.includes('whatsapp') || n.includes('phone') || n.includes('tel');
}

function isInstagramField(fieldName: string) {
  const n = fieldName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return n.includes('instagram') || n.includes('insta');
}

function cleanInstagramHandle(value: string) {
  return value
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/$/, '')
    .split('?')[0];
}

function InstagramInput({ fieldName, defaultValue, disabled, className }: {
  fieldName: string;
  defaultValue: string;
  disabled: boolean;
  className: string;
}) {
  const [value, setValue] = useState(defaultValue || '');

  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold pointer-events-none">@</span>
      <Input
        name={fieldName}
        value={value}
        onChange={(e) => setValue(cleanInstagramHandle(e.target.value))}
        disabled={disabled}
        placeholder="usuario.do.instagram"
        className={`pl-7 ${className}`}
      />
    </div>
  );
}

function MaskedInput({ fieldName, defaultValue, disabled, className }: {
  fieldName: string;
  defaultValue: string;
  disabled: boolean;
  className: string;
}) {
  const [value, setValue] = useState(defaultValue || '');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (isCPFField(fieldName)) {
      setValue(maskCPF(raw));
    } else if (isPhoneField(fieldName)) {
      setValue(maskPhone(raw));
    } else {
      setValue(raw);
    }
  };

  return (
    <Input
      name={fieldName}
      value={value}
      onChange={handleChange}
      disabled={disabled}
      className={className}
      placeholder={
        isCPFField(fieldName)
          ? '000.000.000-00'
          : isPhoneField(fieldName)
          ? '(00) 00000-0000'
          : undefined
      }
    />
  );
}

export function EditStudentForm({ student, fields }: { student: any, fields: any[] }) {
  const [loading, setLoading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const router = useRouter()

async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    
    const formData = new FormData(e.currentTarget)
    formData.append('id', student.id)
    
    const entries = Array.from(formData.entries());
    for (const [key, value] of entries) {
      if (value instanceof File && value.type.startsWith('image/')) {
        try {
          const compressedFile = await imageCompression(value, {
            maxSizeMB: 3.5, 
            maxWidthOrHeight: 1920,
            useWebWorker: true
          });
          const finalFile = new File([compressedFile], value.name, { type: value.type });
          formData.set(key, finalFile);
        } catch (err) {
          console.error("Erro ao comprimir imagem:", err);
        }
      }
    }
    
    try {
      const result = await updateStudent(formData)
      if (result.success) {
        toast.success("Dados e documentos atualizados com sucesso!")
        setIsEditing(false)
        router.refresh()
      } else {
        toast.error("Erro ao atualizar dados.")
      }
    } catch (error) {
      toast.error("Erro no servidor.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form key={JSON.stringify(student)} onSubmit={onSubmit} className="space-y-6" encType="multipart/form-data">
      
      <fieldset disabled={!isEditing} className="grid grid-cols-1 md:grid-cols-2 gap-6 disabled:opacity-70 transition-opacity">
        
        <div className="space-y-2">
          <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nome Completo</Label>
          <Input 
            key={`name-${student.full_name}`} 
            name="full_name" 
            defaultValue={student.full_name || ""} 
            required 
            className="rounded-xl border-slate-300 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-50" 
          />
        </div>
        
        {fields.map((field) => {
          const fieldName = field.field_name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
          
          if (fieldName === 'full_name' || fieldName === 'nome' || fieldName === 'email') {
            return null;
          }
          
          const isFile = fieldName.includes('foto') || fieldName.includes('badge') || fieldName.includes('doc') || fieldName === 'registro';
          
          if (isFile) {
            const currentFileUrl = student.metadata?.[field.field_name]
            return (
              <div key={field.id} className="space-y-2">
                <div className="flex justify-between items-center mb-2">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{field.label}</Label>
                  
                  {currentFileUrl && (
                    <a href={currentFileUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 underline font-bold uppercase tracking-wider hover:text-blue-800">
                      Ver Anexo Atual
                    </a>
                  )}
                </div>
                
                <Input 
                  type="file" 
                  name={field.field_name} 
                  accept="image/*,.pdf"
                  className="rounded-xl border-slate-300 focus-visible:ring-emerald-600 cursor-pointer text-xs text-slate-500 file:mr-4 file:bg-slate-200 file:text-slate-700 file:border-0 file:rounded-md file:px-3 file:py-1 file:text-[10px] file:font-black file:uppercase hover:file:bg-slate-300 transition-colors disabled:cursor-not-allowed disabled:opacity-50" 
                />
              </div>
            )
          }

          // Campo de Instagram (apenas @handle, sem link)
          if (isInstagramField(field.field_name)) {
            const currentHandle = student.metadata?.[field.field_name];
            return (
              <div key={field.id} className="space-y-2">
                <div className="flex justify-between items-center mb-2">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{field.label}</Label>
                  {currentHandle && (
                    <span
                      className="text-xs font-bold text-pink-600 select-all cursor-text"
                      title="Clique e copie para marcar nos posts"
                    >
                      @{currentHandle}
                    </span>
                  )}
                </div>
                <InstagramInput
                  fieldName={field.field_name}
                  defaultValue={currentHandle || ''}
                  disabled={!isEditing}
                  className="rounded-xl border-slate-300 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-50"
                />
              </div>
            )
          }

          // Campos com máscara (CPF ou telefone)
          if (isCPFField(field.field_name) || isPhoneField(field.field_name)) {
            return (
              <div key={field.id} className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{field.label}</Label>
                <MaskedInput
                  fieldName={field.field_name}
                  defaultValue={student.metadata?.[field.field_name] || ''}
                  disabled={!isEditing}
                  className="rounded-xl border-slate-300 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-50"
                />
              </div>
            )
          }

          return (
            <div key={field.id} className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{field.label}</Label>
              <Input 
                key={`${field.field_name}-${student.metadata?.[field.field_name] || 'empty'}`}
                name={field.field_name} 
                type={field.field_type === 'date' ? 'date' : field.field_type === 'number' ? 'number' : 'text'}
                defaultValue={student.metadata?.[field.field_name] || ''} 
                step={field.field_type === 'number' ? '0.01' : undefined}
                className="rounded-xl border-slate-300 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-50" 
              />
            </div>
          )
        })}
      </fieldset>
      
      {!isEditing ? (
        <Button 
          type="button" 
          onClick={(e) => { e.preventDefault(); setIsEditing(true); }} 
          className="w-full h-14 bg-black hover:bg-slate-800 text-white rounded-xl font-bold uppercase tracking-widest transition-colors mt-6"
        >
          Editar Ficha do Aluno
        </Button>
      ) : (
        <div className="flex gap-4 mt-6">
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => setIsEditing(false)} 
            className="w-1/3 h-14 rounded-xl font-bold uppercase tracking-widest border-2 border-slate-300 text-slate-500 hover:bg-slate-100"
          >
            Cancelar
          </Button>
          <Button 
            type="submit" 
            disabled={loading} 
            className="w-2/3 h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold uppercase tracking-widest transition-colors"
          >
            {loading ? "Salvando Alterações..." : "Salvar e Fechar"}
          </Button>
        </div>
      )}
    </form>
  )
}