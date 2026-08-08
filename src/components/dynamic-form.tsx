"use client"

import { useForm, Controller } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { createStudent } from "@/app/actions/students"
import { toast } from "sonner"
import imageCompression from 'browser-image-compression'

interface Field {
  id: string
  label: string
  field_name: string
  field_type: string
  is_required: boolean
}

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

// Formulário

export function DynamicStudentForm({ fields }: { fields: Field[] }) {
  const { register, handleSubmit, setValue, control, reset } = useForm()

  const onSubmit = async (data: any) => {
    const formData = new FormData()
    
    for (const [key, value] of Object.entries(data)) {
      if (value instanceof FileList) {
        if (value.length > 0) {
          const file = value[0]
          
          if (file.type.startsWith('image/')) {
            try {
              const compressedFile = await imageCompression(file, {
                maxSizeMB: 3.5,
                maxWidthOrHeight: 1920,
                useWebWorker: true
              });
              const finalFile = new File([compressedFile], file.name, { type: file.type });

              formData.append(key, finalFile);
              
            } catch (err) {
              console.error("Erro ao comprimir imagem:", err);
              formData.append(key, file);
            }
          } else {
            formData.append(key, file);
          }
        }
      } else if (value !== undefined && value !== null) {
        formData.append(key, value as string)
      }
    }

    const result = await createStudent(formData)
    
    if (result.success) {
      toast.success("Aluno cadastrado com sucesso!")
      reset()
    } else {
      toast.error("Erro ao cadastrar aluno.")
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-4 border rounded-lg bg-white">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fields.map((field) => (
          <div key={field.id} className="flex flex-col gap-2">
            <Label htmlFor={field.field_name}>{field.label}</Label>
            
            {field.field_type === 'boolean' ? (
              <Checkbox 
                id={field.field_name}
                onCheckedChange={(checked: boolean) => setValue(field.field_name, checked)}
              />
            ) : field.field_type === 'file' ? (
              <Input 
                id={field.field_name} 
                type="file" 
                {...register(field.field_name, { required: field.is_required })}
              />
            ) : isCPFField(field.field_name) ? (
              <Controller
                name={field.field_name}
                control={control}
                defaultValue=""
                rules={{ required: field.is_required }}
                render={({ field: ctrl }) => (
                  <Input
                    id={field.field_name}
                    placeholder="000.000.000-00"
                    value={ctrl.value}
                    onChange={(e) => ctrl.onChange(maskCPF(e.target.value))}
                  />
                )}
              />
            ) : isPhoneField(field.field_name) ? (
              <Controller
                name={field.field_name}
                control={control}
                defaultValue=""
                rules={{ required: field.is_required }}
                render={({ field: ctrl }) => (
                  <Input
                    id={field.field_name}
                    placeholder="(00) 00000-0000"
                    value={ctrl.value}
                    onChange={(e) => ctrl.onChange(maskPhone(e.target.value))}
                  />
                )}
              />

              ) : isInstagramField(field.field_name) ? (
              <Controller
                name={field.field_name}
                control={control}
                defaultValue=""
                rules={{ required: field.is_required }}
                render={({ field: ctrl }) => (
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold pointer-events-none">@</span>
                    <Input
                      id={field.field_name}
                      placeholder="usuario.do.instagram"
                      className="pl-7"
                      value={ctrl.value}
                      onChange={(e) => ctrl.onChange(cleanInstagramHandle(e.target.value))}
                    />
                  </div>
                )}
              />

            ) : (
              <Input 
                id={field.field_name}
                type={field.field_type} 
                placeholder={`Digite o ${field.label.toLowerCase()}`}
                {...register(field.field_name, { required: field.is_required })}
              />
            )}
          </div>
        ))}
      </div>
      <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold uppercase tracking-widest h-12">Cadastrar Aluno</Button>
    </form>
  )
}