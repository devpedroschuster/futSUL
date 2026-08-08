"use client"

import { useState, useMemo } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import Link from "next/link"

export function AlunosTableClient({ initialStudents }: { initialStudents: any[] }) {
  const [filterNome, setFilterNome] = useState("")
  const [filterStatus, setFilterStatus] = useState("active")

  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ 
    key: 'full_name', 
    direction: 'asc' 
  })

  const renderSimNao = (value: any) => {
    const hasValue = !!value && value !== "false" && value !== false;
    return hasValue ? (
      <span className="text-emerald-600 font-bold text-xs bg-emerald-50 px-2 py-1 rounded">Sim</span>
    ) : (
      <span className="text-rose-500 font-bold text-xs bg-rose-50 px-2 py-1 rounded">Não</span>
    );
  };

  const formatCPF = (cpf: string) => {
    if (!cpf) return "-";
    const cleaned = cpf.replace(/\D/g, '');
    if (cleaned.length === 11) {
      return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
    return cpf;
  };

  const formatPhone = (phone: string) => {
    if (!phone) return "-";
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 11) {
      return cleaned.replace(/(\d{2})(\d{1})(\d{4})(\d{4})/, "($1) $2.$3-$4");
    } else if (cleaned.length === 10) {
      return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, "($1)$2-$3");
    }
    return phone;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    const parts = dateString.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateString;
  };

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

      switch (sortConfig.key) {
        case 'full_name':
          valA = a.full_name || "";
          valB = b.full_name || "";
          break;
        case 'artistic_name':
          valA = a.metadata?.artistic_name || "";
          valB = b.metadata?.artistic_name || "";
          break;
        case 'birth_date':
          valA = a.metadata?.birth_date ? new Date(a.metadata.birth_date).getTime() : 0;
          valB = b.metadata?.birth_date ? new Date(b.metadata.birth_date).getTime() : 0;
          break;
        case 'classes':
          valA = a.metadata?.classes || "";
          valB = b.metadata?.classes || "";
          break;
        case 'valor':
          valA = Number(a.metadata?.valor || a.metadata?.monthly_fee || 0);
          valB = Number(b.metadata?.valor || b.metadata?.monthly_fee || 0);
          break;
        default:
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
    if (sortConfig.key !== key) return <span className="text-slate-300 ml-1 opacity-50">↕</span>;
    return sortConfig.direction === 'asc' 
      ? <span className="text-emerald-600 ml-1 font-black">▲</span> 
      : <span className="text-emerald-600 ml-1 font-black">▼</span>;
  };

  return (
    <div className="space-y-4">
      {/* BARRA DE FILTROS */}
      <div className="bg-white p-4 border border-slate-300 shadow-sm flex flex-col sm:flex-row gap-4 rounded-lg">
        <div className="space-y-1 flex-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Buscar Aluno</label>
          <Input 
            placeholder="Digite o nome ou nome artístico..." 
            value={filterNome}
            onChange={(e) => setFilterNome(e.target.value)}
            className="bg-slate-50 border-slate-300 rounded-xl h-10 text-sm focus-visible:ring-black"
          />
        </div>

        <div className="space-y-1 w-full sm:w-48">
          <label htmlFor="status-filter" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Situação</label>
          <select 
            id="status-filter"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="flex h-10 w-full border border-slate-300 bg-slate-50 px-3 py-1 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
          >
            <option value="active">🟢 Ativos</option>
            <option value="inactive">🔴 Inativos</option>
            <option value="all">⚪ Todos</option>
            <option value="incomplete"> 🟡 Incompletos</option>
          </select>
        </div>
      </div>

      {/* TABELA DE ALUNOS */}
      <div className="border border-slate-300 bg-white overflow-x-auto shadow-sm rounded-lg">
        <Table className="whitespace-nowrap text-sm">
          <TableHeader className="bg-slate-100 border-b border-slate-300">
            <TableRow className="hover:bg-slate-100">
              <TableHead className="w-12 border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Nº</TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 cursor-pointer hover:bg-slate-200 transition-colors select-none" onClick={() => requestSort('full_name')}>
                Nome {getSortIcon('full_name')}
              </TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 cursor-pointer hover:bg-slate-200 transition-colors select-none" onClick={() => requestSort('artistic_name')}>
                Nome Artístico {getSortIcon('artistic_name')}
              </TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 cursor-pointer hover:bg-slate-200 transition-colors select-none" onClick={() => requestSort('birth_date')}>
                Data Nasc. {getSortIcon('birth_date')}
              </TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Foto Doc.</TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Foto Crachá</TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 text-center">Registro</TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 cursor-pointer hover:bg-slate-200 transition-colors select-none" onClick={() => requestSort('classes')}>
                Aulas {getSortIcon('classes')}
              </TableHead>
              <TableHead className="border-r border-slate-300 px-3 py-2 font-bold text-slate-700 h-9 max-w-[200px] truncate">Obs</TableHead>
              <TableHead className="px-3 py-2 font-bold text-slate-700 h-9 text-center bg-slate-200 sticky right-0 z-10">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedAndFilteredStudents?.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="text-center py-8 text-slate-500 font-medium">
                  Nenhum aluno encontrado com estes filtros.
                </TableCell>
              </TableRow>
            )}
            {sortedAndFilteredStudents?.map((student, index) => (
              <TableRow key={student.id} className="hover:bg-slate-200 transition-colors border-b border-slate-200 group/row">
                
                <TableCell className="border-r border-slate-200 px-3 py-1.5 font-bold text-xs text-slate-400 text-center">
                  {index + 1}
                </TableCell>

                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-900">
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
                </TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-600 font-medium">{student.metadata?.artistic_name || "-"}</TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-600">{formatDate(student.metadata?.birth_date || "-")}</TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-center">
                  {renderSimNao(student.metadata?.foto_documento || student.metadata?.documento || student.metadata?.doc_photo)}
                </TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-center">
                  {renderSimNao(student.metadata?.foto_cracha || student.metadata?.badge_photo)}
                </TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-center">
                  {renderSimNao(student.metadata?.registro)}
                </TableCell>

                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-600">{student.metadata?.classes || "-"}</TableCell>
                <TableCell className="border-r border-slate-200 px-3 py-1.5 text-slate-500 max-w-[200px] truncate" title={student.metadata?.observations}>
                  {student.metadata?.observations || "-"}
                </TableCell>
                
                <TableCell className="px-3 py-1.5 text-center bg-white sticky right-0 shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)] border-l border-slate-200 group-hover/row:bg-slate-200 transition-colors">
                  <Link 
                    href={`/admin/alunos/${student.id}`}
                    className="inline-flex items-center justify-center rounded border border-slate-300 bg-slate-50 text-slate-800 px-3 py-1 text-[10px] font-bold hover:bg-slate-300 transition-colors uppercase tracking-wider"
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
//force deploy