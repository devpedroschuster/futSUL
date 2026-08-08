/**
 * Catálogo de colunas disponíveis nas tabelas configuráveis (Alunos e
 * Financeiro).
 *
 * Isso NÃO é o que decide o que é exibido — quem decide é `table_settings`
 * no banco (visibilidade + ordem, editável pelo admin). Este arquivo é o
 * "catálogo" de colunas que existem de fato, usado para:
 *   - popular a tela de configuração com labels padrão / seed
 *   - validar que column_key salvo no banco corresponde a algo real
 *   - manter num só lugar as chaves que os componentes de tabela conhecem
 *
 * Colunas "Nº" e "Ações" não entram aqui: são fixas, não configuráveis.
 *
 * IMPORTANTE — Alunos x Financeiro têm origens diferentes:
 *   - `financeiro`: catálogo ESTÁTICO (abaixo), colunas de sistema/pagamento.
 *   - `alunos`: catálogo DINÂMICO, construído a partir de `form_settings`
 *     (mesma fonte que a Ficha de Cadastro usa). Exceto `full_name`, que é
 *     coluna real de `students` e sempre está presente e protegida
 *     (ver SYSTEM_FIELD_NAMES em `system-fields.ts`). Toda outra coluna de
 *     Alunos nasce/morre junto com o campo correspondente na Ficha:
 *     excluiu o campo -> a coluna some; criou um campo -> a coluna fica
 *     disponível (como pendente) para o admin ligar em
 *     /admin/configuracoes/tabela-alunos.
 */

export type TableKey = "alunos" | "financeiro";

export type FormFieldType = "text" | "boolean" | "file";

export interface ColumnDefinition {
  key: string;
  defaultLabel: string;
  /** true se a coluna aceita ordenação por clique no header (requestSort) */
  sortable?: boolean;
  /**
   * Apenas para colunas de origem dinâmica (Alunos): tipo do campo em
   * `form_settings`, usado pelo componente de tabela para escolher o
   * renderer genérico da célula (Sim/Não para boolean/file, texto puro
   * para text) quando não há um renderer especial para a chave.
   */
  fieldType?: FormFieldType;
}

/** Linha mínima de `form_settings` necessária para montar o registro de Alunos. */
export interface FormFieldRow {
  field_name: string;
  label: string;
  field_type: string;
  is_active: boolean;
}

// Financeiro não vem de form_settings — catálogo fixo em código.
export const TABLE_COLUMNS: Record<"financeiro", ColumnDefinition[]> = {
  financeiro: [
    { key: "nome", defaultLabel: "Aluno", sortable: true },
    { key: "descricao", defaultLabel: "Descrição" },
    { key: "amount", defaultLabel: "Valor", sortable: true },
    { key: "due_date", defaultLabel: "Vencimento", sortable: true },
    { key: "payment_date", defaultLabel: "Data pag.", sortable: true },
    { key: "status", defaultLabel: "Status" },
  ],
};

export const TABLE_LABELS: Record<TableKey, string> = {
  alunos: "Tabela de Alunos",
  financeiro: "Tabela Financeiro",
};

/**
 * Constrói o catálogo de colunas de Alunos a partir das linhas de
 * `form_settings`. `full_name` é sempre incluída primeiro, independente
 * do que vier do banco (é protegida via SYSTEM_FIELD_NAMES e não pode ser
 * excluída pela Ficha). Campos inativos (`is_active: false`) não viram
 * coluna — o mesmo efeito de "sumir da tabela" que a exclusão tem.
 */
export function buildAlunosColumnRegistry(formFields: FormFieldRow[]): ColumnDefinition[] {
  const registry: ColumnDefinition[] = [
    { key: "full_name", defaultLabel: "Nome", sortable: true, fieldType: "text" },
  ];

  for (const f of formFields) {
    if (f.field_name === "full_name") continue; // já incluída acima
    if (!f.is_active) continue; // inativo na ficha = não vira coluna

    const fieldType = (["text", "boolean", "file"].includes(f.field_type)
      ? f.field_type
      : "text") as FormFieldType;

    registry.push({
      key: f.field_name,
      defaultLabel: f.label,
      sortable: fieldType === "text",
      fieldType,
    });
  }

  return registry;
}

export function isValidColumnKey(registry: ColumnDefinition[], columnKey: string): boolean {
  return registry.some((c) => c.key === columnKey);
}