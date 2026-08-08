'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import {
  TABLE_COLUMNS,
  TableKey,
  ColumnDefinition,
  buildAlunosColumnRegistry,
  isValidColumnKey,
} from '@/lib/table-columns';

// Cada table_key configurável precisa saber quais paths revalidar
// (a própria página de configuração + a página onde a tabela é usada).
const REVALIDATE_PATHS: Record<TableKey, string[]> = {
  alunos: ['/admin/configuracoes/tabela-alunos', '/admin/alunos'],
  financeiro: ['/admin/configuracoes/tabela-financeiro', '/admin/financeiro'],
};

function revalidateFor(tableKey: TableKey) {
  for (const path of REVALIDATE_PATHS[tableKey]) {
    revalidatePath(path);
  }
}

/**
 * Monta o catálogo de colunas válido para a tabela: estático para
 * `financeiro`, dinâmico (a partir de `form_settings`) para `alunos`.
 * Ver `buildAlunosColumnRegistry` em lib/table-columns.ts para o porquê.
 */
async function getColumnRegistry(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tableKey: TableKey
): Promise<ColumnDefinition[]> {
  if (tableKey === 'financeiro') {
    return TABLE_COLUMNS.financeiro;
  }

  const { data: fields, error } = await supabase
    .from('form_settings')
    .select('field_name, label, field_type, is_active')
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Erro ao buscar form_settings para montar colunas de alunos:', error);
    // Mesmo em erro, full_name continua disponível (protegida, não depende do form).
    return buildAlunosColumnRegistry([]);
  }

  return buildAlunosColumnRegistry(fields ?? []);
}

/**
 * Busca a configuração de colunas de uma tabela, já com fallback:
 * se alguma coluna do catálogo (form_settings, no caso de alunos; ou
 * TABLE_COLUMNS, no caso de financeiro) ainda não tem linha no banco,
 * ela aparece aqui como visível, no final da ordem — assim nada quebra
 * silenciosamente quando o catálogo evolui.
 *
 * Linhas de `table_settings` cujo column_key NÃO existe mais no catálogo
 * (campo excluído ou desativado na Ficha, no caso de alunos) são
 * descartadas do retorno — é assim que a coluna "some" da tabela e da
 * tela de configuração automaticamente, sem precisar de migration.
 */
export async function getTableSettings(tableKey: TableKey) {
  const supabase = await createClient();
  const registry = await getColumnRegistry(supabase, tableKey);
  const registryByKey = new Map(registry.map((c) => [c.key, c]));

  const { data, error } = await supabase
    .from('table_settings')
    .select('*')
    .eq('table_key', tableKey)
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Erro ao buscar table_settings:', error);
    return [];
  }

  // Descarta linhas órfãs (column_key que não existe mais no catálogo) e
  // enriquece as válidas com field_type/sortable vindos do catálogo atual
  // (não persistidos em table_settings — computados a cada request).
  const validRows = (data ?? [])
    .filter((row) => registryByKey.has(row.column_key))
    .map((row) => {
      const def = registryByKey.get(row.column_key)!;
      return { ...row, field_type: def.fieldType, sortable: def.sortable };
    });

  const known = new Set(validRows.map((row) => row.column_key));
  const missing = registry.filter((c) => !known.has(c.key));

  const maxOrder = validRows.reduce((max, row) => Math.max(max, row.display_order), 0);

  const missingRows = missing.map((c, i) => ({
    id: `pending-${c.key}`,
    table_key: tableKey,
    column_key: c.key,
    label: c.defaultLabel,
    is_visible: true,
    display_order: maxOrder + i + 1,
    field_type: c.fieldType,
    sortable: c.sortable,
  }));

  return [...validRows, ...missingRows];
}

export async function updateTableColumnLabel(
  id: string,
  tableKey: TableKey,
  input: { label: string }
) {
  const supabase = await createClient();

  if (!input.label?.trim()) {
    return { success: false, error: 'Label inválido.' };
  }

  if (id.startsWith('pending-')) {
    return { success: false, error: 'Coluna ainda não inicializada. Recarregue a página.' };
  }

  const { error } = await supabase
    .from('table_settings')
    .update({ label: input.label.trim() })
    .eq('id', id);

  if (error) {
    console.error('Erro ao atualizar coluna:', error);
    return { success: false, error: 'Erro ao atualizar coluna.' };
  }

  revalidateFor(tableKey);
  return { success: true };
}

export async function toggleTableColumnVisible(
  id: string,
  tableKey: TableKey,
  currentVisible: boolean
) {
  const supabase = await createClient();

  if (id.startsWith('pending-')) {
    return { success: false, error: 'Coluna ainda não inicializada. Recarregue a página.' };
  }

  const { error } = await supabase
    .from('table_settings')
    .update({ is_visible: !currentVisible })
    .eq('id', id);

  if (error) {
    console.error('Erro ao atualizar visibilidade da coluna:', error);
    return { success: false, error: 'Erro ao atualizar coluna.' };
  }

  revalidateFor(tableKey);
  return { success: true, newVisible: !currentVisible };
}

export async function reorderTableColumns(tableKey: TableKey, orderedIds: string[]) {
  const supabase = await createClient();

  if (orderedIds.some((id) => id.startsWith('pending-'))) {
    return { success: false, error: 'Existem colunas ainda não inicializadas. Recarregue a página.' };
  }

  const updates = orderedIds.map((id, index) =>
    supabase.from('table_settings').update({ display_order: index + 1 }).eq('id', id)
  );

  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);

  if (failed) {
    console.error('Erro ao reordenar colunas:', failed.error);
    return { success: false, error: 'Erro ao salvar nova ordem.' };
  }

  revalidateFor(tableKey);
  return { success: true };
}

/**
 * Cria no banco as linhas de colunas que ainda não existem para essa
 * tabela (ex.: primeira visita após um campo novo ser criado na Ficha,
 * no caso de alunos). Chamado quando a tela de config detecta linhas
 * "pending-*" vindas de getTableSettings.
 */
export async function ensureTableColumnsSeeded(tableKey: TableKey) {
  const supabase = await createClient();
  const registry = await getColumnRegistry(supabase, tableKey);

  const { data: existing } = await supabase
    .from('table_settings')
    .select('column_key, display_order')
    .eq('table_key', tableKey);

  const known = new Set((existing ?? []).map((r) => r.column_key));
  const maxOrder = (existing ?? []).reduce((max, r) => Math.max(max, r.display_order), 0);

  const toInsert = registry
    .filter((c) => !known.has(c.key) && isValidColumnKey(registry, c.key))
    .map((c, i) => ({
      table_key: tableKey,
      column_key: c.key,
      label: c.defaultLabel,
      is_visible: true,
      display_order: maxOrder + i + 1,
    }));

  if (toInsert.length === 0) return { success: true };

  const { error } = await supabase.from('table_settings').insert(toInsert);
  if (error) {
    console.error('Erro ao semear colunas novas:', error);
    return { success: false, error: 'Erro ao inicializar colunas.' };
  }

  revalidateFor(tableKey);
  return { success: true };
}