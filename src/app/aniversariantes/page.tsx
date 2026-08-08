import { createClient } from "@/utils/supabase/server";
import { Gift, CalendarHeart, PartyPopper, Instagram } from "lucide-react";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export default async function AniversariantesPublicPage() {
  const supabase = await createClient();
  
  const { data: students } = await supabase
    .from("students")
    .select("id, full_name, metadata, status");

  const aniversariantesPorMes: Array<Array<{ nome: string, dia: number, id: string, instagram?: string }>> = Array.from({ length: 12 }, () => []);

  students?.filter(s => s.status === 'active').forEach(student => {
    const dataNascimento = student.metadata?.birth_date;
    
    if (dataNascimento) {
      const partes = dataNascimento.split('-');
      if (partes.length === 3) {
        const mesIndex = parseInt(partes[1], 10) - 1;
        const dia = parseInt(partes[2], 10);
        
        const nomeParaExibir = student.metadata?.nickname || student.metadata?.artistic_name || student.full_name;

        aniversariantesPorMes[mesIndex].push({
          id: student.id,
          nome: nomeParaExibir,
          dia: dia,
          instagram: student.metadata?.instagram || undefined
        });
      }
    }
  });

  aniversariantesPorMes.forEach(mes => mes.sort((a, b) => a.dia - b.dia));

  const mesAtualIndex = new Date().getMonth();
  const nomeMesAtual = MESES[mesAtualIndex];
  const aniversariantesMesAtual = aniversariantesPorMes[mesAtualIndex];

  return (
    <div className="min-h-screen bg-muted py-12 px-4 font-sans">
      <div className="max-w-5xl mx-auto space-y-12">
        
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center p-4 bg-emerald-100 rounded-full text-emerald-600 mb-4 shadow-sm">
            <CalendarHeart size={48} strokeWidth={1.5} />
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-foreground tracking-tighter uppercase">
            Mural de Aniversários
          </h1>
          <p className="text-lg text-muted-foreground font-medium max-w-2xl mx-auto">
            Acompanhe as datas especiais da nossa crew e não deixe de celebrar com a família FutSUL!
          </p>
        </div>

        <div className="rounded-2xl border-2 border-emerald-500 ring-4 ring-emerald-50 flex flex-col overflow-hidden bg-card shadow-xl transform transition-all hover:scale-[1.01]">
          <div className="p-6 md:p-8 border-b-2 bg-emerald-500 border-emerald-600 text-white flex flex-col sm:flex-row gap-4 justify-between items-center text-center sm:text-left">
            <div className="flex items-center gap-3">
              <PartyPopper size={32} className="text-emerald-200" />
              <h2 className="text-3xl md:text-4xl font-black uppercase tracking-widest">{nomeMesAtual}</h2>
            </div>
            <span className="text-sm font-black uppercase tracking-widest bg-card text-emerald-700 px-4 py-2 rounded-md shadow-sm">
              Mês Atual
            </span>
          </div>

          <div className="p-6 md:p-8 bg-gradient-to-b from-emerald-50/50 to-white">
            {aniversariantesMesAtual.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground font-bold text-lg uppercase tracking-widest">Poxa, nenhum aniversariante este mês.</p>
              </div>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {aniversariantesMesAtual.map((aluno) => (
                  <li key={aluno.id} className="flex items-center gap-4 p-4 rounded-xl bg-card shadow-sm border border-emerald-100 hover:shadow-md hover:border-emerald-300 transition-all">
                    <div className="flex flex-col items-center justify-center w-16 h-16 rounded-xl shrink-0 bg-emerald-100 text-emerald-700">
                      <span className="text-[10px] font-bold uppercase leading-none">Dia</span>
                      <span className="text-3xl font-black leading-none">{aluno.dia}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-lg text-foreground truncate">{aluno.nome}</p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                          <Gift size={14} /> Parabéns!
                        </p>
                        {aluno.instagram && (
                          <span
                            className="text-xs font-bold text-pink-600 flex items-center gap-1 select-all cursor-text"
                            title="Clique e copie para marcar nos posts"
                          >
                            <Instagram size={14} /> @{aluno.instagram}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6 pt-8 pb-4">
          <div className="h-0.5 bg-muted flex-1"></div>
          <h3 className="text-sm font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
            Calendário Completo
          </h3>
          <div className="h-0.5 bg-muted flex-1"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MESES.map((nomeDoMes, index) => {
            if (index === mesAtualIndex) return null;

            const aniversariantes = aniversariantesPorMes[index];

            if (aniversariantes.length === 0) return null;

            return (
              <div 
                key={nomeDoMes} 
                className="rounded-2xl border-2 border-border flex flex-col overflow-hidden bg-card shadow-sm transition-all hover:shadow-md"
              >
                <div className="p-4 border-b-2 bg-muted border-border text-foreground">
                  <h2 className="text-xl font-black uppercase tracking-widest text-center">{nomeDoMes}</h2>
                </div>

                <div className="p-4 flex-1">
                  <ul className="space-y-3">
                    {aniversariantes.map((aluno) => (
                      <li key={aluno.id} className="flex items-center gap-4 p-2 rounded-lg hover:bg-muted border border-transparent hover:border-border transition-colors">
                        <div className="flex flex-col items-center justify-center w-12 h-12 rounded-xl shrink-0 bg-muted text-muted-foreground">
                          <span className="text-[10px] font-bold uppercase leading-none">Dia</span>
                          <span className="text-xl font-black leading-none">{aluno.dia}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-foreground truncate">{aluno.nome}</p>
                          {aluno.instagram && (
                            <span className="text-[11px] font-bold text-pink-600 flex items-center gap-1 mt-0.5 select-all cursor-text">
                              <Instagram size={11} /> @{aluno.instagram}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}