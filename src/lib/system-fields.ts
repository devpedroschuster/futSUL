// Campos com lógica especial hardcoded em students.ts (geração de mensalidades)
// ou usados como coluna fixa/protegida em outras partes do sistema.
// Bloqueados por enquanto: não podem ser excluídos nem ter o field_name alterado.
export const SYSTEM_FIELD_NAMES = [
  'full_name', // coluna real de `students`; base da coluna "Nome" na tabela de Alunos
  'monthly_fee',
  'valor',
  'taxa_matricula',
  'dia_vencimento',
  'data_matricula',
];