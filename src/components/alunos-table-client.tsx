"use client"

import { useState, useMemo } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import Link from "next/link"

interface TableColumnRow {
  id: string
  table_key: string
  column_key: string
  label: string
  is_visible: boolean
  display_order: number
  // Enriquecidos por getTableSettings a partir do catálogo dinâmico
  // (form_settings), não persistidos em table_settings.
  field_type?: "text" | "boolean" | "file"
  sortable?: boolean
}

function renderSimNao(value: any) {
  const hasValue = !!value && value !== "false" && value !== false;
  return hasValue ? (
    <span className="text-emerald-600 font-bold text-xs bg-emerald-50 px-2 py-1 rounded">Sim</span>
  ) : (
    <span className="text-rose-500 font-bold text-xs bg-rose-50 px-2 py-1 rounded">Não</span>
  );
}

function formatDate(dateString: string) {
  if (!dateString) return "-";
  const parts = dateString.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateString;
}

function formatCPF(cpf: string) {
  if (!cpf) return "-";
  const cleaned = cpf.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }
  return cpf;
}

function formatPhone(phone: string) {
  if (!phone) return "-";
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{2})(\d{1})(\d{4})(\d{4})/, "($1) $2.$3-$4");
  } else if (cleaned.length === 10) {
    return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, "($1)$2-$3");
  }
  return phone;
}

// Renderers especiais por column_key — usados quando a coluna precisa de
// mais do que o genérico-por-field_type dá conta (badges, formatação
// específica). Toda coluna que NÃO estiver aqui cai no renderer genérico
// (resolveGenericRenderer), escolhido pelo field_type vindo de form_settings.
const SPECIAL_RENDERERS: Record<string, (student: any) => React.ReactNode> = {
  full_name: (student) => (
    <div className="flex items-center gap-2">
      <span className="font-bold">{student.full_name}</span>
      {student.status === 'inactive' && (
        <span className="inline-flex items-center rounded-sm bg-rose-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-rose-700 border border-rose-200">
          Inativo
        </span>
      )}
      {student.metadata?.cadastro_incompleto === true && (
        <span className="inline-flex items-center rounded-sm bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-700 border border-amber-200" title="Existem dados ou documentos faltando na ficha deste aluno.">
          Incompleto
        </span>
      )}
    </div>
  ),
  birth_date: (student) => formatDate(student.metadata?.birth_date),
  cpf: (student) => formatCPF(student.metadata?.cpf),
  phone: (student) => formatPhone(student.metadata?.phone),
}

// Renderer genérico por tipo de campo (form_settings.field_type), para
// qualquer coluna dinâmica que não tenha um SPECIAL_RENDERERS dedicado.
function renderGenericCell(column: TableColumnRow, student: any) {
  const value = student.metadata?.[column.column_key]
  if (column.field_type === "boolean" || column.field_type === "file") {
    return renderSimNao(value)
  }
  return value || "-"
}

function renderCell(column: TableColumnRow, student: any): React.ReactNode {
  const special = SPECIAL_RENDERERS[column.column_key]
  if (special) return special(student)
  return renderGenericCell(column, student)
}

// Classe de cor/alinhamento por coluna, aplicada por cima do base
// "border-r border-border px-3 py-1.5". Chaves ausentes usam o default
// (text-muted-foreground) definido em DEFAULT_CELL_CLASS.
const DEFAULT_CELL_CLASS = "text-muted-foreground"
const CELL_CLASSNAMES: Record<string, string> = {
  full_name: "text-foreground",
}
function cellClassName(column: TableColumnRow) {
  if (CELL_CLASSNAMES[column.column_key]) return CELL_CLASSNAMES[column.column_key]
  if (column.field_type === "boolean" || column.field_type === "file") return `${DEFAULT_CELL_CLASS} text-center`
  return DEFAULT_CELL_CLASS
}

export function AlunosTableClient({
  initialStudents,
  initialColumnsConfig,
}: {
  initialStudents: any[]
  initialColumnsConfig: TableColumnRow[]
}) {
  const [filterNome, setFilterNome] = useState("")
  const [filterStatus, setFilterStatus] = useState("active")

  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({
    key: 'full_name',
    direction: 'asc'
  })

  // Só colunas visíveis, na ordem definida pelo admin.
  const visibleColumns = useMemo(() => {
    return [...initialColumnsConfig]
      .filter((c) => c.is_visible)
      .sort((a, b) => a.display_order - b.display_order)
  }, [initialColumnsConfig])

  // Quais colunas aceitam clique-para-ordenar — vem de cada linha
  // (sortable, enriquecido pelo servidor a partir do catálogo dinâmico),
  // não de um registro estático importado no cliente.
  const sortableKeys = useMemo(
    () => new Set(initialColumnsConfig.filter((c) => c.sortable).map((c) => c.column_key)),
    [initialColumnsConfig]
  )

  const sortedAndFilteredStudents = useMemo(() => {
    let filtered = (initialStudents || []).filter((student) => {
      const nomeCompleto = student.full_name?.toLowerCase() || "";
      const nomeArtistico = student.metadata?.artistic_name?.toLowerCase() || "";
      const busca = filterNome.toLowerCase();
      const matchNome = nomeCompleto.includes(busca) || nomeArtistico.includes(busca);

      let matchStatus = false;
      if (filterStatus === "all") {
        matchStatus = true;
      } else if (filterStatus === "incomplete") {
        matchStatus = student.metadata?.cadastro_incompleto === true;
      } else {
        matchStatus = student.status === filterStatus;
      }

      return matchNome && matchStatus;
    });

    filtered.sort((a, b) => {
      let valA: any = "";
      let valB: any = "";

      // full_name e birth_date precisam de tratamento especial (coluna de
      // sistema / parsing de data). Qualquer outra chave ordenável é lida
      // genericamente de metadata[key] — cobre automaticamente campos
      // dinâmicos novos, sem precisar tocar neste componente.
      switch (sortConfig.key) {
        case 'full_name':
          valA = a.full_name || "";
          valB = b.full_name || "";
          break;
        case 'birth_date':
          valA = a.metadata?.birth_date ? new Date(a.metadata.birth_date).getTime() : 0;
          valB = b.metadata?.birth_date ? new Date(b.metadata.birth_date).getTime() : 0;
          break;
        default:
          valA = a.metadata?.[sortConfig.key] || "";
          valB = b.metadata?.[sortConfig.key] || "";
          break;
      }

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;

      const nameA = a.full_name || "";
      const nameB = b.full_name || "";
      return nameA.localeCompare(nameB, 'pt-BR');
    });

    return filtered;
  }, [initialStudents, sortConfig, filterNome, filterStatus]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key: string) => {
    if (sortConfig.key !== key) return <span className="text-muted-foreground ml-1 opacity-50">↕</span>;
    return sortConfig.direction === 'asc'
      ? <span className="text-emerald-600 ml-1 font-black">▲</span>
      : <span className="text-emerald-600 ml-1 font-black">▼</span>;
  };

  return (
    <div className="space-y-4">
      {/* BARRA DE FILTROS */}
      <div className="bg-card p-4 border border-border shadow-sm flex flex-col sm:flex-row gap-4 rounded-lg">
        <div className="space-y-1 flex-1">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Buscar Aluno</label>
          <Input
            placeholder="Digite o nome ou nome artístico..."
            value={filterNome}
            onChange={(e) => setFilterNome(e.target.value)}
            className="bg-muted border-border rounded-xl h-10 text-sm focus-visible:ring-foreground"
          />
        </div>

        <div className="space-y-1 w-full sm:w-48">
          <label htmlFor="status-filter" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Situação</label>
          <select
            id="status-filter"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="flex h-10 w-full border border-border bg-muted px-3 py-1 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-foreground"
          >
            <option value="active">🟢 Ativos</option>
            <option value="inactive">🔴 Inativos</option>
            <option value="all">⚪ Todos</option>
            <option value="incomplete"> 🟡 Incompletos</option>
          </select>
        </div>
      </div>

      {/* TABELA DE ALUNOS */}
      <div className="border border-border bg-card overflow-x-auto shadow-sm rounded-lg">
        <Table className="whitespace-nowrap text-sm">
          <TableHeader className="bg-muted border-b border-border">
            <TableRow className="hover:bg-muted">
              <TableHead className="w-12 border-r border-border px-3 py-2 font-bold text-foreground h-9 text-center">Nº</TableHead>
              {visibleColumns.map((column) => {
                const sortable = sortableKeys.has(column.column_key)
                return (
                  <TableHead
                    key={column.id}
                    className={`border-r border-border px-3 py-2 font-bold text-foreground h-9 ${
                      sortable ? "cursor-pointer hover:bg-muted transition-colors select-none" : ""
                    }`}
                    onClick={sortable ? () => requestSort(column.column_key) : undefined}
                  >
                    {column.label} {sortable && getSortIcon(column.column_key)}
                  </TableHead>
                )
              })}
              <TableHead className="px-3 py-2 font-bold text-foreground h-9 text-center bg-muted sticky right-0 z-10">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedAndFilteredStudents?.length === 0 && (
              <TableRow>
                <TableCell colSpan={visibleColumns.length + 2} className="text-center py-8 text-muted-foreground font-medium">
                  Nenhum aluno encontrado com estes filtros.
                </TableCell>
              </TableRow>
            )}
            {sortedAndFilteredStudents?.map((student, index) => (
              <TableRow key={student.id} className="hover:bg-muted transition-colors border-b border-border group/row">

                <TableCell className="border-r border-border px-3 py-1.5 font-bold text-xs text-muted-foreground text-center">
                  {index + 1}
                </TableCell>

                {visibleColumns.map((column) => (
                  <TableCell
                    key={column.id}
                    className={`border-r border-border px-3 py-1.5 ${cellClassName(column)} ${
                      column.column_key === "observations" ? "max-w-[200px] truncate" : ""
                    }`}
                    title={column.column_key === "observations" ? student.metadata?.observations : undefined}
                  >
                    {renderCell(column, student)}
                  </TableCell>
                ))}

                <TableCell className="px-3 py-1.5 text-center bg-card sticky right-0 shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)] border-l border-border group-hover/row:bg-muted transition-colors">
                  <Link
                    href={`/admin/alunos/${student.id}`}
                    className="inline-flex items-center justify-center rounded border border-border bg-muted text-foreground px-3 py-1 text-[10px] font-bold hover:bg-muted transition-colors uppercase tracking-wider"
                  >
                    Abrir Ficha
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}