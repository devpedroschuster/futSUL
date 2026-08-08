'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';

export async function saveStudentNotes(studentId: string, notes: string) {
  const supabase = await createClient();

  const { data: currentStudent } = await supabase
    .from('students')
    .select('metadata')
    .eq('id', studentId)
    .single();

  const metadata = { ...(currentStudent?.metadata || {}), notes };

  const { error } = await supabase
    .from('students')
    .update({ metadata })
    .eq('id', studentId);

  if (error) return { success: false, error };

  revalidatePath(`/admin/alunos/${studentId}`);
  return { success: true };
}