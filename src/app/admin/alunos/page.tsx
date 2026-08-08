import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { AlunosTableClient } from "@/components/alunos-table-client";
import { getTableSettings } from "@/app/actions/table-settings";

export default async function AlunosPage() {
  const supabase = await createClient();
  const { data: students } = await supabase.from("students").select("*").order("full_name", { ascending: true });
  const columnsConfig = await getTableSettings("alunos");

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 border-l-4 border-foreground pl-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Base de Alunos</h1>
          <p className="text-muted-foreground font-medium">Consulte e gerencie os dados cadastrais da crew.</p>
        </div>
        <Link 
          href="/admin/cadastro"
          className="bg-foreground text-background px-6 py-2 text-sm font-bold uppercase tracking-widest hover:bg-foreground transition-colors shrink-0"
        >
          + Novo Aluno
        </Link>
      </div>

      <section>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-foreground uppercase tracking-tight">Planilha Geral</h2>
          <Badge variant="outline" className="font-mono text-xs border-border">
            {students?.length || 0} Registros
          </Badge>
        </div>

        <AlunosTableClient initialStudents={students || []} initialColumnsConfig={columnsConfig} />
        
      </section>
    </div>
  );
}