'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';

export async function createTask() {
  const supabase = await createClient();
  
  const { data } = await supabase
    .from('task')
    .select('z_index')
    .order('z_index', { ascending: false })
    .limit(1)
    .single();

  const nextZ = (data?.z_index || 100) + 1;

  const { error } = await supabase
    .from('task')
    .insert([{ 
      title: '', 
      description: '', 
      x_pos: Math.floor(Math.random() * 400) + 50,
      y_pos: Math.floor(Math.random() * 200) + 50,
      color: 'bg-amber-100',
      z_index: nextZ
    }]);

  if (error) {
    console.error("Erro ao criar adesivo:", error);
    return;
  }
  
  revalidatePath('/admin/tarefas');
}

export async function updateStickyNote(id: string, updates: any) {
  const supabase = await createClient();
  const { error } = await supabase.from('task').update(updates).eq('id', id);
  if (error) console.error("Erro ao atualizar adesivo:", error);
}

export async function deleteStickyNote(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from('task').delete().eq('id', id);
  if (error) console.error("Erro ao deletar adesivo:", error);
  revalidatePath('/admin/tarefas');
}