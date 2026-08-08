import { createClient } from "@/utils/supabase/server";
import { DashboardCharts } from "@/components/dashboard-charts";

export default async function DashboardPage() {
  const supabase = await createClient();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const today = now.toISOString().split('T')[0];

  const firstDayOfYear = `${currentYear}-01-01`;
  const lastDayOfYear = `${currentYear}-12-31`;
  const firstDayOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;

  // ── Queries paralelas ────────────────────────────────────────────────────
  const [
    { data: payments },
    { count: alunosAtivos },
    { count: novosMes },
    { data: inadimplentesMesData },
    { data: inadimplenciaAcumuladaData },
    { data: paymentsAnoPago },
  ] = await Promise.all([
    // 1. Todos os pagamentos do ano (para os gráficos e KPIs)
    supabase
      .from('payments')
      .select('*')
      .gte('due_date', firstDayOfYear)
      .lte('due_date', lastDayOfYear),

    // 2. Total de alunos ativos
    supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active'),

    // 3. Novos alunos no mês corrente
    supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', `${firstDayOfMonth}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`),

    // 4. Pagamentos pendentes vencidos no mês atual (para inadimplência do mês)
    supabase
      .from('payments')
      .select('student_id')
      .eq('status', 'pending')
      .gte('due_date', firstDayOfMonth)
      .lte('due_date', today),

    // 5. Inadimplência acumulada no ano: pendentes vencidos até HOJE (desde jan)
    //    Não inclui futuros — só o que já venceu e não foi pago
    supabase
      .from('payments')
      .select('student_id, amount, due_date')
      .eq('status', 'pending')
      .gte('due_date', firstDayOfYear)
      .lte('due_date', today),

    // 6. Pagamentos pagos no ano (para calcular receita acumulada e dados de "recebido" por dia)
    supabase
      .from('payments')
      .select('*')
      .eq('status', 'paid')
      .gte('due_date', firstDayOfYear)
      .lte('due_date', lastDayOfYear),
  ]);

  const allPayments = payments ?? [];
  const allPaidThisYear = paymentsAnoPago ?? [];

  // ── KPIs calculados ──────────────────────────────────────────────────────

  // Recebido NESTE mês: payment_date dentro do mês atual
  const recebidoMes = allPayments
    .filter((p) => {
      if (p.status !== 'paid' || !p.payment_date) return false;
      const pd = p.payment_date.split('T')[0];
      return pd >= firstDayOfMonth && pd <= today;
    })
    .reduce((acc, p) => acc + Number(p.amount), 0);

  // Inadimplência do mês: pendentes vencidos neste mês até hoje
  const paymentsVencidosMes = allPayments.filter(
    (p) => p.status === 'pending' && p.due_date >= firstDayOfMonth && p.due_date <= today
  );
  const inadimplenciaMesValor = paymentsVencidosMes.reduce(
    (acc, p) => acc + Number(p.amount),
    0
  );

  // Alunos únicos inadimplentes no mês
  const inadimplentesMesCount = new Set(
    (inadimplentesMesData ?? []).map((r) => r.student_id)
  ).size;

  // Receita total acumulada no ano (todos pagamentos paid do ano)
  const receitaAno = allPayments
    .filter((p) => p.status === 'paid')
    .reduce((acc, p) => acc + Number(p.amount), 0);

  // Inadimplência acumulada no ano: soma de todos pendentes vencidos até hoje
  const inadimplenciaAcumuladaValor = (inadimplenciaAcumuladaData ?? []).reduce(
    (acc, p) => acc + Number(p.amount),
    0
  );
  const inadimplenciaAcumuladaAlunos = new Set(
    (inadimplenciaAcumuladaData ?? []).map((r) => r.student_id)
  ).size;

  // ── Distribuição de entradas por dia de vencimento ────────────────────────
  // Para cada dia do mês: valor esperado (pending) e valor já recebido (paid)
  // O escopo (mês atual vs ano) é controlado no cliente via filtro
  // Aqui enviamos TODOS os pagamentos do ano para o cliente filtrar

  // Agrupa por dia do mês para o mês atual por padrão (pendentes + pagos)
  const entradaPorDia: Record<number, { esperado: number; recebido: number }> = {};

  allPayments.forEach((p) => {
    const day = parseInt(p.due_date.split('-')[2], 10);
    const ym = p.due_date.substring(0, 7);
    const currentYM = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

    // Para o mapa inicial (mês atual), filtramos só o mês atual
    if (ym === currentYM) {
      if (!entradaPorDia[day]) entradaPorDia[day] = { esperado: 0, recebido: 0 };
      if (p.status === 'pending') {
        entradaPorDia[day].esperado += Number(p.amount);
      } else if (p.status === 'paid') {
        entradaPorDia[day].recebido += Number(p.amount);
      }
    }
  });

  const kpis = {
    alunosAtivos: alunosAtivos ?? 0,
    novosMes: novosMes ?? 0,
    recebidoMes,
    inadimplenciaMesValor,
    inadimplentesMesCount,
    receitaAno,
    inadimplenciaAcumuladaValor,
    inadimplenciaAcumuladaAlunos,
    nomeMes: now.toLocaleDateString('pt-BR', { month: 'long' }),
    entradaPorDia,
    inadimplenciaAnualData: inadimplenciaAcumuladaData ?? [],
  };

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      <div className="border-l-4 border-foreground pl-4 mb-8">
        <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">
          Painel de Controle
        </h1>
        <p className="text-muted-foreground font-medium">
          Visão geral do faturamento, inadimplência e fluxo de caixa.
        </p>
      </div>

      <DashboardCharts payments={allPayments} kpis={kpis} />
    </div>
  );
}