'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { SYSTEM_FIELD_NAMES } from '@/lib/system-fields'

function slugify(label: string) {
  return label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export async function createFormField(input: {
  label: string;
  field_type: string;
  is_required: boolean;
}) {
  const supabase = await createClient();

  const field_name = slugify(input.label);
  if (!field_name) {
    return { success: false, error: 'Label inválido.' };
  }
  if (SYSTEM_FIELD_NAMES.includes(field_name)) {
    return { success: false, error: 'Esse nome é reservado pelo sistema.' };
  }

  // field_name precisa ser único — checa colisão (inclusive com campos desativados)
  const { data: existing } = await supabase
    .from('form_settings')
    .select('id')
    .eq('field_name', field_name)
    .maybeSingle();

  if (existing) {
    return { success: false, error: 'Já existe um campo com esse nome.' };
  }

  const { data: maxOrderRow } = await supabase
    .from('form_settings')
    .select('display_order')
    .order('display_order', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxOrderRow?.display_order ?? 0) + 1;

  const { error } = await supabase.from('form_settings').insert([
    {
      label: input.label,
      field_name,
      field_type: input.field_type,
      is_required: input.is_required,
      is_active: true,
      display_order: nextOrder,
    },
  ]);

  if (error) {
    console.error('Erro ao criar campo:', error);
    return { success: false, error: 'Erro ao criar campo.' };
  }

  revalidatePath('/admin/configuracoes/ficha');
  revalidatePath('/admin/cadastro');
  return { success: true };
}

export async function updateFormField(
  id: string,
  input: { label: string; is_required: boolean }
) {
  const supabase = await createClient();

  // field_name e field_type de campos de sistema não mudam por aqui;
  // a checagem de "é sistema" é feita client-side pra travar o form,
  // mas repetimos aqui como segunda camada de defesa.
  const { data: current } = await supabase
    .from('form_settings')
    .select('field_name')
    .eq('id', id)
    .maybeSingle();

  if (current && SYSTEM_FIELD_NAMES.includes(current.field_name)) {
    return { success: false, error: 'Campo de sistema não pode ser editado.' };
  }

  const { error } = await supabase
    .from('form_settings')
    .update({
      label: input.label,
      is_required: input.is_required,
    })
    .eq('id', id);

  if (error) {
    console.error('Erro ao atualizar campo:', error);
    return { success: false, error: 'Erro ao atualizar campo.' };
  }

  revalidatePath('/admin/configuracoes/ficha');
  revalidatePath('/admin/cadastro');
  return { success: true };
}

export async function toggleFormFieldActive(id: string, currentActive: boolean) {
  const supabase = await createClient();

  const { data: current } = await supabase
    .from('form_settings')
    .select('field_name')
    .eq('id', id)
    .maybeSingle();

  if (current && SYSTEM_FIELD_NAMES.includes(current.field_name)) {
    return { success: false, error: 'Campo de sistema não pode ser desativado.' };
  }

  const { error } = await supabase
    .from('form_settings')
    .update({ is_active: !currentActive })
    .eq('id', id);

  if (error) return { success: false, error: 'Erro ao atualizar campo.' };

  revalidatePath('/admin/configuracoes/ficha');
  revalidatePath('/admin/cadastro');
  revalidatePath('/admin/configuracoes/tabela-alunos');
  revalidatePath('/admin/alunos');
  return { success: true, newActive: !currentActive };
}

export async function deleteFormField(id: string) {
  const supabase = await createClient();

  const { data: current } = await supabase
    .from('form_settings')
    .select('field_name')
    .eq('id', id)
    .maybeSingle();

  if (current && SYSTEM_FIELD_NAMES.includes(current.field_name)) {
    return { success: false, error: 'Campo de sistema não pode ser excluído.' };
  }

  const { data: deleted, error } = await supabase
    .from('form_settings')
    .delete()
    .eq('id', id)
    .select(); // <-- retorna as linhas deletadas

  if (error) return { success: false, error: 'Erro ao excluir campo.' };

  if (!deleted || deleted.length === 0) {
    // Nenhuma linha foi realmente deletada — provavelmente bloqueado por RLS
    return { success: false, error: 'Sem permissão para excluir este campo (RLS).' };
  }

  // Cascade: a coluna correspondente na Tabela de Alunos (se o admin já
  // tiver ligado/desligado ela em algum momento) não faz mais sentido sem
  // o campo de origem. getTableSettings já filtra essas linhas do retorno
  // (column_key fora do catálogo atual), mas apagamos aqui também para não
  // deixar lixo acumulando em table_settings indefinidamente.
  const deletedFieldName = deleted[0]?.field_name;
  if (deletedFieldName) {
    await supabase
      .from('table_settings')
      .delete()
      .eq('table_key', 'alunos')
      .eq('column_key', deletedFieldName);
  }

  revalidatePath('/admin/configuracoes/ficha');
  revalidatePath('/admin/cadastro');
  revalidatePath('/admin/configuracoes/tabela-alunos');
  revalidatePath('/admin/alunos');
  return { success: true };
}

export async function reorderFormFields(orderedIds: string[]) {
  const supabase = await createClient();

  // Atualiza display_order em lote conforme a nova ordem recebida do drag-and-drop
  const updates = orderedIds.map((id, index) =>
    supabase.from('form_settings').update({ display_order: index + 1 }).eq('id', id)
  );

  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);

  if (failed) {
    console.error('Erro ao reordenar campos:', failed.error);
    return { success: false, error: 'Erro ao salvar nova ordem.' };
  }

  revalidatePath('/admin/configuracoes/ficha');
  revalidatePath('/admin/cadastro');
  return { success: true };
}