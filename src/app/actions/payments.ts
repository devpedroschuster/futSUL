'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { uploadToGoogleDrive, getOrCreateFolder } from '@/utils/google-drive';

export async function updatePaymentStatus(formData: FormData) {
  const supabase = await createClient();
  
  const paymentId = formData.get('paymentId') as string;
  const status = formData.get('status') as string;
  const file = formData.get('receipt') as File;
  const customFolderName = formData.get('folderName') as string | null; 
  
  const amountPaidStr = formData.get('amountPaid') as string;
  const amountPaid = amountPaidStr ? parseFloat(amountPaidStr) : null;
  
  let receiptUrl = null;

  const { data: paymentInfo } = await supabase
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .single();

  if (!paymentInfo) throw new Error("Cobrança não encontrada");

  if (file && file.size > 0) {
    let targetFolderName = "";
    let parentDriveFolder = "";

    if (paymentInfo.type === 'monthly') {
      const now = new Date();
      const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const mesNum = String(now.getMonth() + 1).padStart(2, '0');
      const mesNome = meses[now.getMonth()];
      const ano = now.getFullYear();
      targetFolderName = `${mesNum} ${mesNome} ${ano}`;
      parentDriveFolder = process.env.GOOGLE_DRIVE_FOLDER_MENSALIDADES as string;
    } 
    else {
      const rawName = customFolderName ? customFolderName : paymentInfo.title;
      targetFolderName = rawName.trim(); 
      parentDriveFolder = process.env.GOOGLE_DRIVE_FOLDER_EXTRAS as string;
    }

    const subfolderId = await getOrCreateFolder(targetFolderName, parentDriveFolder);
    if (subfolderId) {
      receiptUrl = await uploadToGoogleDrive(file, subfolderId);
    }
  }

  const originalAmount = parseFloat(paymentInfo.amount);
  const isPartialPayment = amountPaid !== null && amountPaid < originalAmount && status === 'paid';

  const { error: updateError } = await supabase
    .from('payments')
    .update({ 
      status, 
      amount: isPartialPayment ? amountPaid : originalAmount,
      payment_date: status === 'paid' ? new Date().toISOString() : null,
      receipt_url: receiptUrl ? receiptUrl : undefined
    })
    .eq('id', paymentId);

  if (updateError) return { success: false, error: updateError };

  if (isPartialPayment) {
    const difference = originalAmount - amountPaid;

    const { data: futurePayment } = await supabase
      .from('payments')
      .select('id, amount, title')
      .eq('student_id', paymentInfo.student_id)
      .eq('type', 'monthly')
      .eq('status', 'pending')
      .gt('due_date', paymentInfo.due_date)
      .order('due_date', { ascending: true })
      .limit(1)
      .single();

    if (futurePayment) {
      const newFutureAmount = parseFloat(futurePayment.amount) + difference;
      const newTitle = futurePayment.title.includes('Restante') 
        ? futurePayment.title 
        : `${futurePayment.title} (+ Restante Anterior)`;

      await supabase
        .from('payments')
        .update({ amount: newFutureAmount, title: newTitle })
        .eq('id', futurePayment.id);
    } else {
      const { data: studentData } = await supabase
        .from('students')
        .select('metadata')
        .eq('id', paymentInfo.student_id)
        .single();

      if (studentData) {
        const currentMetadata = studentData.metadata || {};
        const currentDebt = parseFloat(currentMetadata.saldo_devedor || 0);
        currentMetadata.saldo_devedor = currentDebt + difference;

        await supabase
          .from('students')
          .update({ metadata: currentMetadata })
          .eq('id', paymentInfo.student_id);
      }
    }
  }

  revalidatePath('/admin/financeiro');
  return { success: true };
}

export async function generateMonthlyPayments(month: number, year: number) {
  const supabase = await createClient();

  const { data: students, error: studentError } = await supabase
    .from('students')
    .select('*')
    .eq('status', 'active');

  if (studentError) throw new Error("Erro ao buscar alunos");

  const newPayments = [];
  const monthStr = month.toString().padStart(2, '0');
  const baseTitle = `Mensalidade - ${monthStr}/${year}`;
  
  const studentsToUpdate = [];

  for (const student of students) {
    const metadata = student.metadata || {};
    const valorBase = parseFloat(metadata.monthly_fee || metadata.valor || 0);
    const saldoDevedor = parseFloat(metadata.saldo_devedor || 0); 
    const diaVencimento = parseInt(metadata.dia_vencimento || 10);

    if (valorBase <= 0 && saldoDevedor <= 0) continue;

    const { data: existing } = await supabase
      .from('payments')
      .select('id')
      .eq('student_id', student.id)
      .ilike('title', `${baseTitle}%`)
      .maybeSingle();

    if (!existing) {
      const dayStr = diaVencimento.toString().padStart(2, '0');
      const dueDate = `${year}-${monthStr}-${dayStr}`;
      
      const finalAmount = valorBase + saldoDevedor;
      const finalTitle = saldoDevedor > 0 ? `${baseTitle} (+ Restante Anterior)` : baseTitle;

      newPayments.push({
        student_id: student.id,
        title: finalTitle,
        amount: finalAmount,
        due_date: dueDate,
        type: 'monthly',
        status: 'pending'
      });

      if (saldoDevedor > 0) {
        metadata.saldo_devedor = 0;
        studentsToUpdate.push({ id: student.id, metadata: metadata });
      }
    }
  }

  if (newPayments.length > 0) {
    const { error: insertError } = await supabase.from('payments').insert(newPayments);
    if (insertError) throw insertError;

    for (const stu of studentsToUpdate) {
      await supabase.from('students').update({ metadata: stu.metadata }).eq('id', stu.id);
    }
  }

  revalidatePath('/admin/financeiro');
  return { success: true, count: newPayments.length };
}

export async function createExtraPayment(studentId: string, title: string, amount: number, dueDate: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from('payments')
    .insert([{ 
      student_id: studentId, 
      title, 
      amount, 
      due_date: dueDate, 
      type: 'extra', 
      status: 'pending' 
    }]);

  if (error) throw new Error("Erro ao criar cobrança extra");

  revalidatePath('/admin/financeiro');
  return { success: true };
}

export async function createBatchExtraPayments(
  studentIds: string[], 
  title: string, 
  amount: number, 
  dueDate: string
) {
  const supabase = await createClient();

  const paymentsToInsert = studentIds.map(id => ({
    student_id: id,
    title: title,
    amount: amount,
    due_date: dueDate,
    type: 'extra',
    status: 'pending'
  }));

  if (paymentsToInsert.length === 0) return { success: false, error: "Nenhum aluno selecionado" };

  const { error } = await supabase
    .from('payments')
    .insert(paymentsToInsert);

  if (error) {
    console.error("Erro no batch insert:", error);
    throw new Error("Erro ao criar cobranças em lote");
  }

  revalidatePath('/admin/financeiro');
  return { success: true, count: paymentsToInsert.length };
}

export async function deletePayment(paymentId: string) {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', paymentId);

  if (error) return { success: false, error };

  revalidatePath('/admin/financeiro');
  revalidatePath('/admin/alunos'); 
  return { success: true };
}

// Mantida por compatibilidade — atualiza apenas o valor.
export async function updatePaymentValue(formData: FormData) {
  const supabase = await createClient();
  const paymentId = formData.get('paymentId') as string;
  const newValue = parseFloat(formData.get('value') as string);

  const { error } = await supabase
    .from('payments')
    .update({ amount: newValue })
    .eq('id', paymentId);

  if (error) return { success: false, error };
  
  revalidatePath('/admin/financeiro');
  revalidatePath('/admin/alunos');
  return { success: true };
}

// Edição completa da cobrança: Descrição, Valor, Vencimento e Data de pagamento.
// Nome do aluno e status são propositalmente deixados de fora — o status tem
// fluxo próprio (confirmar pagamento / reverter) e o aluno não pode ser
// transferido para outra cobrança por aqui.
export async function updatePaymentDetails(formData: FormData) {
  const supabase = await createClient();

  const paymentId = formData.get('paymentId') as string;
  const title = (formData.get('title') as string)?.trim();
  const amountStr = formData.get('amount') as string;
  const dueDate = formData.get('dueDate') as string;
  const paymentDateRaw = formData.get('paymentDate') as string;

  const amount = parseFloat(amountStr);

  if (!title) return { success: false, error: "Descrição é obrigatória" };
  if (isNaN(amount) || amount <= 0) return { success: false, error: "Valor inválido" };
  if (!dueDate) return { success: false, error: "Vencimento é obrigatório" };

  const { error } = await supabase
    .from('payments')
    .update({
      title,
      amount,
      due_date: dueDate,
      payment_date: paymentDateRaw ? paymentDateRaw : null,
    })
    .eq('id', paymentId);

  if (error) return { success: false, error };

  revalidatePath('/admin/financeiro');
  revalidatePath('/admin/alunos');
  return { success: true };
}

export async function confirmPayment(formData: FormData) {
  const supabase = await createClient();
  const paymentId = formData.get('paymentId') as string;
  const paymentDate = formData.get('paymentDate') as string;
  const customFolderName = formData.get('folderName') as string;
  const file = formData.get('receipt') as File;

  let receiptUrl = null;

  const { data: paymentInfo } = await supabase
    .from('payments')
    .select('type, title') 
    .eq('id', paymentId)
    .single();

  if (file && file.size > 0) {
    let finalFolderName = "";
    let parentFolderId = "";

    if (customFolderName && customFolderName.trim() !== "") {
      finalFolderName = customFolderName.trim();
    } 
    else if (paymentInfo?.type === 'monthly') {
      const [year, month] = paymentDate.split('-');
      const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const mesNome = meses[parseInt(month, 10) - 1];
      finalFolderName = `${month} ${mesNome} ${year}`;
    } 
    else {
      finalFolderName = paymentInfo?.title || "Taxas Diversas";
    }

    parentFolderId = paymentInfo?.type === 'monthly' 
      ? (process.env.GOOGLE_DRIVE_FOLDER_MENSALIDADES as string)
      : (process.env.GOOGLE_DRIVE_FOLDER_EXTRAS as string);

    try {
      const subfolderId = await getOrCreateFolder(finalFolderName, parentFolderId);
      receiptUrl = await uploadToGoogleDrive(file, subfolderId || parentFolderId);
    } catch (err) {
      console.error("Erro ao fazer upload do comprovante para o Drive:", err); 
    }
  }

  const { error } = await supabase
    .from('payments')
    .update({ 
      status: 'paid', 
      payment_date: paymentDate,
      receipt_url: receiptUrl ? receiptUrl : undefined
    })
    .eq('id', paymentId);

  if (error) {
    return { success: false, error };
  }

  revalidatePath('/admin/financeiro');
  revalidatePath('/admin/alunos');
  return { success: true };
}