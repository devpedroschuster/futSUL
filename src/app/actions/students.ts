'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { uploadToGoogleDrive } from '@/utils/google-drive';

function getFolderIdForField(fieldName: string): string | undefined {
  const normalized = fieldName.toLowerCase();
  
  if (normalized.includes('documento') || normalized.includes('doc')) {
    return process.env.GOOGLE_DRIVE_FOLDER_DOCUMENTOS;
  }
  if (normalized.includes('cracha') || normalized.includes('badge')) {
    return process.env.GOOGLE_DRIVE_FOLDER_CRACHAS;
  }
  if (normalized.includes('registro')) {
    return process.env.GOOGLE_DRIVE_FOLDER_REGISTROS;
  }
  
  return process.env.GOOGLE_DRIVE_FOLDER_DOCUMENTOS;
}

export async function createStudent(formData: FormData) {
  const supabase = await createClient();
  const rawData = Object.fromEntries(formData.entries());
  
  const { full_name, email, ...rest } = rawData;
  const metadata: any = {};

  for (const [key, value] of formData.entries()) {
    if (key === 'full_name' || key === 'email') continue;

    if (typeof value === 'object' && 'size' in value && value.size > 0) {
      const file = value as File;
      const folderId = getFolderIdForField(key);
      if (folderId) {
        const fileUrl = await uploadToGoogleDrive(file, folderId);
        if (fileUrl) metadata[key] = fileUrl; 
      }
    } 
    else if (typeof value === 'string' && value.trim() !== '') {
      metadata[key] = key.toLowerCase().includes('instagram')
        ? value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/$/, '').split('?')[0]
        : value;
    }
  }

  if (!metadata.data_matricula) {
    metadata.data_matricula = new Date().toISOString().split('T')[0];
  }

  const { data: student, error } = await supabase
    .from('students')
    .insert([{ 
      full_name: full_name as string, 
      email: email ? (email as string) : null,
      metadata: metadata,
      status: 'active'
    }])
    .select()
    .single();

  if (error) {
    console.error("Erro ao criar aluno:", error);
    return { success: false, error };
  }

  const valor = parseFloat(metadata.monthly_fee || metadata.valor || 0);
  const taxaMatricula = parseFloat(metadata.taxa_matricula || 0);
  const diaVencimento = parseInt(metadata.dia_vencimento || 10);
  const newPayments = [];

  if (taxaMatricula > 0) {
    newPayments.push({
      student_id: student.id,
      title: 'Taxa de Matrícula',
      amount: taxaMatricula,
      due_date: metadata.data_matricula,
      type: 'extra',
      status: 'pending'
    });
  }

  if (valor > 0) {
    const parts = metadata.data_matricula.split('-');
    const matriculaYear = parseInt(parts[0]);
    const matriculaMonth = parseInt(parts[1]); 
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    for (let currentMonth = matriculaMonth; currentMonth <= 12; currentMonth++) {
      const monthStr = currentMonth.toString().padStart(2, '0');
      const dayStr = diaVencimento.toString().padStart(2, '0');
      
      const dueDate = `${matriculaYear}-${monthStr}-${dayStr}`;
      const title = `Mensalidade - ${monthStr}/${matriculaYear}`;

      newPayments.push({
        student_id: student.id,
        title: title,
        amount: valor,
        due_date: dueDate,
        type: 'monthly',
        status: 'pending'
      });
    }
  }

  if (newPayments.length > 0) {
    const { error: insertError } = await supabase.from('payments').insert(newPayments);
    if (insertError) {
      console.error("Erro ao gerar pagamentos:", insertError);
    }
  }

  revalidatePath('/admin/alunos');
  return { success: true, id: student.id };
}

export async function updateStudent(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get('id') as string;
  
  const { data: currentStudent } = await supabase
    .from('students')
    .select('metadata, full_name')
    .eq('id', id)
    .single();

  const metadata = { ...(currentStudent?.metadata || {}) };
  const full_name = formData.get('full_name') as string || currentStudent?.full_name;
  const email = formData.get('email') as string | null;

  const fileFieldNames = new Set<string>();
  for (const [key] of formData.entries()) {
    const value = formData.get(key);
    if (value instanceof File) {
      fileFieldNames.add(key);
    }
  }

  for (const [key, value] of formData.entries()) {
    if (key === 'full_name' || key === 'email' || key === 'id') continue;

    if (value instanceof File && value.size > 0) {
      const folderId = getFolderIdForField(key);
      if (folderId) {
        const fileUrl = await uploadToGoogleDrive(value, folderId);
        if (fileUrl) {
          metadata[key] = fileUrl;
        }
      }
    } 
    else if (typeof value === 'string') {
      const isFileField = fileFieldNames.has(key) ||
        key.includes('foto') || key.includes('registro') || key.includes('doc');
      
      metadata[key] = key.toLowerCase().includes('instagram')
          ? value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/$/, '').split('?')[0]
          : value;
      }
  }

  const { error } = await supabase
    .from('students')
    .update({
      full_name: full_name,
      email: email ? email : null,
      metadata: metadata 
    })
    .eq('id', id);

  if (error) return { success: false, error };

  revalidatePath(`/admin/alunos/${id}`);
  revalidatePath('/admin/alunos');
  return { success: true };
}

export async function toggleStudentStatus(studentId: string, currentStatus: string) {
  const supabase = await createClient();
  const newStatus = currentStatus === 'active' ? 'inactive' : 'active';

  const { error } = await supabase
    .from('students')
    .update({ status: newStatus })
    .eq('id', studentId);

  if (error) return { success: false, error };

  if (newStatus === 'inactive') {
    const today = new Date().toISOString().split('T')[0];

    await supabase
      .from('payments')
      .delete()
      .eq('student_id', studentId)
      .eq('type', 'monthly')
      .eq('status', 'pending')
      .gt('due_date', today);
  } 
  else if (newStatus === 'active') {
    const { data: student } = await supabase
      .from('students')
      .select('metadata')
      .eq('id', studentId)
      .single();

    if (student && student.metadata) {
      const valor = parseFloat(student.metadata.monthly_fee || student.metadata.valor || 0);
      const diaVencimento = parseInt(student.metadata.dia_vencimento || 10);

      if (valor > 0) {
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();
        const newPayments = [];

        for (let m = currentMonth; m <= 12; m++) {
          const monthStr = m.toString().padStart(2, '0');
          const dayStr = diaVencimento.toString().padStart(2, '0');
          const dueDate = `${currentYear}-${monthStr}-${dayStr}`;
          const title = `Mensalidade - ${monthStr}/${currentYear}`;

          const { data: existing } = await supabase
            .from('payments')
            .select('id')
            .eq('student_id', studentId)
            .ilike('title', `${title}%`)
            .maybeSingle();

          if (!existing) {
            newPayments.push({
              student_id: studentId,
              title: title,
              amount: valor,
              due_date: dueDate,
              type: 'monthly',
              status: 'pending'
            });
          }
        }

        if (newPayments.length > 0) {
          await supabase.from('payments').insert(newPayments);
        }
      }
    }
  }

  revalidatePath(`/admin/alunos/${studentId}`);
  revalidatePath('/admin/alunos');
  revalidatePath('/admin/financeiro'); 
  return { success: true, newStatus };
}

export async function toggleCadastroIncompleto(studentId: string, currentStatus: boolean) {
  const supabase = await createClient();
  
  const { data: student } = await supabase
    .from('students')
    .select('metadata')
    .eq('id', studentId)
    .single();

  if (student) {
    const currentMetadata = student.metadata || {};
    currentMetadata.cadastro_incompleto = !currentStatus;

    const { error } = await supabase
      .from('students')
      .update({ metadata: currentMetadata })
      .eq('id', studentId);

    if (error) return { success: false, error };

    revalidatePath(`/admin/alunos/${studentId}`);
    revalidatePath('/admin/alunos');
    return { success: true, novoStatus: !currentStatus };
  }
  return { success: false, error: "Aluno não encontrado" };
}