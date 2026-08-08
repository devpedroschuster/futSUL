"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, Cell,
} from 'recharts'
import {
  Users, TrendingUp, AlertCircle,
  TrendingDown, CalendarCheck, CalendarDays,
} from 'lucide-react'

// ── Tipos ─────────────────────────────────────────────────────────────────

export interface KPIData {
  alunosAtivos: number
  novosMes: number
  recebidoMes: number
  inadimplenciaMesValor: number
  inadimplentesMesCount: number
  receitaAno: number
  /** Inadimplência acumulada no ano (só vencidos até hoje) */
  inadimplenciaAcumuladaValor: number
  inadimplenciaAcumuladaAlunos: number
  nomeMes: string
  /** Mapa dia→{esperado, recebido} para o mês atual (calculado no servidor) */
  entradaPorDia: Record<number, { esperado: number; recebido: number }>
  inadimplenciaAnualData: {
    student_id: string
    amount: number | string
    due_date: string
  }[]
}

interface DashboardChartsProps {
  payments: {
    id: string
    student_id: string
    title: string
    amount: number | string
    due_date: string
    payment_date?: string | null
    status: 'paid' | 'pending'
    type: 'monthly' | 'extra'
  }[]
  kpis: KPIData
}

// ── Helpers ───────────────────────────────────────────────────────────────

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  })
}

function getLastNMonths(n: number): string[] {
  const result: string[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    result.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return result
}

/** Gera todos os meses do ano corrente como "YYYY-MM" */
function getMonthsOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) =>
    `${year}-${String(i + 1).padStart(2, '0')}`
  )
}

const MESES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

// ── Componente de KPI Card ────────────────────────────────────────────────

interface KPICardProps {
  label: string
  value: string
  subtext?: string
  accentClass: string
  valueClass: string
  icon: React.ReactNode
  subtextClass?: string
}

function KPICard({
  label, value, subtext, accentClass, valueClass, icon, subtextClass = 'text-muted-foreground',
}: KPICardProps) {
  return (
    <Card className={`border-l-4 ${accentClass} shadow-sm`}>
      <CardHeader className="pb-1 pt-4 px-5">
        <CardTitle className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center justify-between">
          {label}
          <span className="text-muted-foreground">{icon}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5 pb-4">
        <p className={`text-2xl font-black leading-tight ${valueClass}`}>{value}</p>
        {subtext && (
          <p className={`text-xs font-medium mt-1 ${subtextClass}`}>{subtext}</p>
        )}
      </CardContent>
    </Card>
  )
}

// ── Tooltip: gráfico de Entradas por Dia ─────────────────────────────────

function DayTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-md px-3 py-2 shadow-md text-sm space-y-1">
        <p className="font-bold text-foreground">Dia {label}</p>
        {payload.map((entry: any) => (
          <p key={entry.dataKey} style={{ color: entry.color }} className="font-medium">
            {entry.name}: {formatBRL(entry.value)}
          </p>
        ))}
      </div>
    )
  }
  return null
}

// ── Select reutilizável ───────────────────────────────────────────────────

function FilterSelect({
  value,
  onChange,
  options,
  label = 'Filtrar:',
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  label?: string
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="text-xs border border-border rounded-md px-2 py-1.5 bg-card text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-border"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  )
}

// ── Componente principal ──────────────────────────────────────────────────

export function DashboardCharts({ payments, kpis }: DashboardChartsProps) {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const currentMonthStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}`

  // ── Filtros de estado ─────────────────────────────────────────────────

  // Filtro para o gráfico "Entradas por Dia de Vencimento"
  // 'mes_atual' | 'ano_todo' | 'YYYY-MM'
  const [diaVencFiltro, setDiaVencFiltro] = useState<string>('mes_atual')

  // Filtro de mês para gráficos mensais (Fluxo Anual e Extras)
  // 'ano_todo' | 'YYYY-MM'
  const [graficoMesFiltro, setGraficoMesFiltro] = useState<string>('ano_todo')

  // Filtro para o gráfico de inadimplência
  const [inadimplenciaFiltro, setInadimplenciaFiltro] = useState<'todos' | string>('todos')

  // ── Opções de seleção ─────────────────────────────────────────────────

  const mesesAnoOptions = useMemo(() => {
    return getMonthsOfYear(currentYear).map((ym) => {
      const [, m] = ym.split('-')
      const label = `${MESES_ABREV[parseInt(m) - 1]}/${currentYear}`
      return { value: ym, label: ym === currentMonthStr ? `${label} (atual)` : label }
    })
  }, [currentYear, currentMonthStr])

  const diaVencOptions = useMemo(() => [
    { value: 'mes_atual', label: `${kpis.nomeMes} (atual)` },
    { value: 'ano_todo', label: 'Ano todo' },
    ...mesesAnoOptions,
  ], [kpis.nomeMes, mesesAnoOptions])

  const graficoMesOptions = useMemo(() => [
    { value: 'ano_todo', label: 'Ano todo' },
    ...mesesAnoOptions,
  ], [mesesAnoOptions])

  // ── 1. Entradas por Dia de Vencimento (esperado vs recebido) ──────────
  const diaVencimentoData = useMemo(() => {
    const byDay: Record<number, { esperado: number; recebido: number }> = {}

    // Determina o filtro de período
    const filtroYM =
      diaVencFiltro === 'mes_atual'
        ? currentMonthStr
        : diaVencFiltro === 'ano_todo'
          ? null
          : diaVencFiltro

    payments.forEach((p) => {
      const ym = p.due_date.substring(0, 7)
      const [pyear] = ym.split('-')

      // Ano corrente apenas
      if (parseInt(pyear) !== currentYear) return

      // Aplica filtro de mês se necessário
      if (filtroYM && ym !== filtroYM) return

      const day = parseInt(p.due_date.split('-')[2], 10)
      if (!byDay[day]) byDay[day] = { esperado: 0, recebido: 0 }

      if (p.status === 'pending') {
        byDay[day].esperado += Number(p.amount)
      } else if (p.status === 'paid') {
        byDay[day].recebido += Number(p.amount)
      }
    })

    return Object.entries(byDay)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .map(([dia, vals]) => ({
        dia: dia.padStart(2, '0'),
        esperado: vals.esperado,
        recebido: vals.recebido,
      }))
  }, [payments, diaVencFiltro, currentMonthStr, currentYear])

  const totalEsperado = diaVencimentoData.reduce((acc, d) => acc + d.esperado, 0)
  const totalRecebidoDia = diaVencimentoData.reduce((acc, d) => acc + d.recebido, 0)
  const diaTopEntry = diaVencimentoData.reduce(
    (top, d) => (d.esperado + d.recebido > top.esperado + top.recebido ? d : top),
    { dia: '--', esperado: 0, recebido: 0 }
  )

  // ── 2. Fluxo anual — recebido vs pendente por mês ────────────────────
  const monthlyData = useMemo(() => {
    const data = MESES_ABREV.map((m) => ({ mes: m, recebido: 0, pendente: 0, ym: '' }))
    data.forEach((d, i) => {
      d.ym = `${currentYear}-${String(i + 1).padStart(2, '0')}`
    })

    payments.forEach((p) => {
      const [pyear, pmonth] = p.due_date.split('-')
      if (parseInt(pyear) === currentYear) {
        const mIndex = parseInt(pmonth) - 1
        if (p.status === 'paid') data[mIndex].recebido += Number(p.amount)
        else data[mIndex].pendente += Number(p.amount)
      }
    })

    if (graficoMesFiltro === 'ano_todo') return data
    return data.filter((d) => d.ym === graficoMesFiltro)
  }, [payments, currentYear, graficoMesFiltro])

  // ── 3. Extras confirmados por mês ────────────────────────────────────
  const extrasData = useMemo(() => {
    const data = MESES_ABREV.map((m, i) => ({
      mes: m,
      valor: 0,
      ym: `${currentYear}-${String(i + 1).padStart(2, '0')}`,
    }))

    payments.forEach((p) => {
      if (p.type === 'extra' && p.status === 'paid' && p.payment_date) {
        const [pyear, pmonth] = p.payment_date.split('T')[0].split('-')
        if (parseInt(pyear) === currentYear) {
          data[parseInt(pmonth) - 1].valor += Number(p.amount)
        }
      }
    })

    if (graficoMesFiltro === 'ano_todo') return data
    return data.filter((d) => d.ym === graficoMesFiltro)
  }, [payments, currentYear, graficoMesFiltro])

  // ── 4. Inadimplência: últimos 12 meses ───────────────────────────────
  const last12Months = useMemo(() => getLastNMonths(12), [])

  const inadimplenciaAnualChartData = useMemo(() => {
    const byMonth: Record<string, { valor: number; alunos: Set<string> }> = {}
    last12Months.forEach((ym) => { byMonth[ym] = { valor: 0, alunos: new Set() } })

    kpis.inadimplenciaAnualData.forEach((p) => {
      const ym = p.due_date.substring(0, 7)
      if (byMonth[ym]) {
        byMonth[ym].valor += Number(p.amount)
        byMonth[ym].alunos.add(p.student_id)
      }
    })

    return last12Months.map((ym) => {
      const [year, month] = ym.split('-')
      return {
        ym,
        mes: `${MESES_ABREV[parseInt(month) - 1]}/${year.slice(2)}`,
        valor: byMonth[ym]?.valor ?? 0,
        alunos: byMonth[ym]?.alunos.size ?? 0,
      }
    })
  }, [kpis.inadimplenciaAnualData, last12Months])

  const inadimplenciaFiltrada = useMemo(() => {
    if (inadimplenciaFiltro === 'todos') return inadimplenciaAnualChartData
    return inadimplenciaAnualChartData.filter((d) => d.ym === inadimplenciaFiltro)
  }, [inadimplenciaAnualChartData, inadimplenciaFiltro])

  const inadimplenciaOptions = useMemo(() => [
    { value: 'todos', label: 'Todos os meses' },
    ...inadimplenciaAnualChartData.map((d) => ({
      value: d.ym,
      label: d.ym === currentMonthStr ? `${d.mes} (atual)` : d.mes,
    })),
  ], [inadimplenciaAnualChartData, currentMonthStr])

  // ── Cor inadimplência acumulada ───────────────────────────────────────
  const inadimplenciaAcumColor =
    kpis.inadimplenciaAcumuladaValor === 0
      ? { value: 'text-emerald-600', accent: 'border-l-emerald-500', subtext: 'text-emerald-500' }
      : kpis.inadimplenciaAcumuladaValor < 500
        ? { value: 'text-amber-600', accent: 'border-l-amber-400', subtext: 'text-amber-500' }
        : { value: 'text-rose-600', accent: 'border-l-rose-500', subtext: 'text-rose-500' }

  return (
    <div className="space-y-8">

      {/* ── KPI Cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">

        <KPICard
          label="Alunos ativos"
          value={kpis.alunosAtivos.toString()}
          subtext={
            kpis.novosMes > 0
              ? `+${kpis.novosMes} novo${kpis.novosMes > 1 ? 's' : ''} este mês`
              : 'Nenhuma matrícula este mês'
          }
          accentClass="border-l-slate-800"
          valueClass="text-foreground"
          subtextClass={kpis.novosMes > 0 ? 'text-emerald-500' : 'text-muted-foreground'}
          icon={<Users size={16} />}
        />

        <KPICard
          label={`Recebido em ${kpis.nomeMes}`}
          value={formatBRL(kpis.recebidoMes)}
          subtext={kpis.recebidoMes > 0 ? 'Pagamentos confirmados no mês' : 'Nenhum pagamento este mês ainda'}
          accentClass="border-l-emerald-500"
          valueClass="text-emerald-600"
          icon={<CalendarCheck size={16} />}
        />

        <KPICard
          label={`Inadimplência de ${kpis.nomeMes}`}
          value={formatBRL(kpis.inadimplenciaMesValor)}
          subtext={
            kpis.inadimplentesMesCount > 0
              ? `${kpis.inadimplentesMesCount} aluno${kpis.inadimplentesMesCount > 1 ? 's' : ''} em atraso`
              : 'Nenhum atraso até hoje 🎉'
          }
          accentClass={kpis.inadimplenciaMesValor > 0 ? 'border-l-rose-500' : 'border-l-emerald-500'}
          valueClass={kpis.inadimplenciaMesValor > 0 ? 'text-rose-600' : 'text-emerald-600'}
          subtextClass={kpis.inadimplentesMesCount > 0 ? 'text-rose-400' : 'text-emerald-500'}
          icon={<AlertCircle size={16} />}
        />

        <KPICard
          label={`Receita acumulada ${currentYear}`}
          value={formatBRL(kpis.receitaAno)}
          subtext="Todos os pagamentos confirmados"
          accentClass="border-l-blue-500"
          valueClass="text-blue-600"
          icon={<TrendingUp size={16} />}
        />

        {/* ← SUBSTITUÍDO: Taxa de adimplência → Inadimplência acumulada no ano */}
        <KPICard
          label={`Inadimplência acumulada ${currentYear}`}
          value={formatBRL(kpis.inadimplenciaAcumuladaValor)}
          subtext={
            kpis.inadimplenciaAcumuladaValor === 0
              ? 'Nenhuma inadimplência no ano 🎉'
              : `${kpis.inadimplenciaAcumuladaAlunos} aluno${kpis.inadimplenciaAcumuladaAlunos !== 1 ? 's' : ''} com pendências`
          }
          accentClass={inadimplenciaAcumColor.accent}
          valueClass={inadimplenciaAcumColor.value}
          subtextClass={inadimplenciaAcumColor.subtext}
          icon={<TrendingDown size={16} />}
        />

      </div>

      {/* ── Card: Entradas por Dia de Vencimento ─────────────────────────── */}
      <Card className="shadow-sm border-border">
        <CardHeader className="bg-muted border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                <CalendarDays size={16} className="text-muted-foreground" />
                Entradas por Dia de Vencimento
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                Valor esperado (pendente) vs. valor já recebido, agrupados pelo dia do mês
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {/* Filtro de período */}
              <FilterSelect
                value={diaVencFiltro}
                onChange={setDiaVencFiltro}
                options={diaVencOptions}
              />
              {/* Totais */}
              <div className="shrink-0 text-right hidden sm:block">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Esperado / Recebido
                </p>
                <p className="text-base font-black text-foreground leading-tight">
                  {formatBRL(totalEsperado)}
                  {' '}
                  <span className="text-emerald-600">/ {formatBRL(totalRecebidoDia)}</span>
                </p>
                {diaTopEntry.esperado > 0 && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pico no dia <span className="font-bold text-muted-foreground">{diaTopEntry.dia}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {diaVencimentoData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma cobrança encontrada para o período.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={diaVencimentoData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="dia"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  label={{ value: 'Dia do mês', position: 'insideBottom', offset: -2, fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`}
                />
                <Tooltip content={<DayTooltip />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
                {/* Barra: valor esperado (pendente) */}
                <Bar dataKey="esperado" name="Esperado (pendente)" fill="#0f172a" radius={[4, 4, 0, 0]} fillOpacity={0.85} />
                {/* Barra: valor já recebido */}
                <Bar dataKey="recebido" name="Já recebido" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* ── Gráficos: Fluxo Anual + Extras ───────────────────────────────── */}
      {/* Filtro compartilhado para os dois gráficos mensais */}
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
          Gráficos Mensais
        </h2>
        <FilterSelect
          value={graficoMesFiltro}
          onChange={setGraficoMesFiltro}
          options={graficoMesOptions}
          label="Período:"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Taxas extras por mês */}
        <Card className="shadow-sm border-border">
          <CardHeader className="bg-muted border-b pb-4">
            <CardTitle className="text-sm font-black uppercase tracking-tight">
              Taxas Extras Confirmadas (Mensal)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 h-[300px]">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={extrasData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${v}`}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  formatter={(v: unknown) => [formatBRL(Number(v)), 'Extras']}
                />
                <Bar dataKey="valor" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Fluxo anual: recebido vs pendente */}
        <Card className="shadow-sm border-border">
          <CardHeader className="bg-muted border-b pb-4">
            <CardTitle className="text-sm font-black uppercase tracking-tight">
              Fluxo — Pago vs Pendente ({currentYear})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${v}`}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  formatter={(v: unknown) => [formatBRL(Number(v)), 'Valor']}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                />
                <Bar dataKey="recebido" name="Valor Recebido" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pendente" name="Valor Pendente" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

      </div>

      {/* ── Gráfico: Inadimplência — Últimos 12 meses ────────────────────── */}
      <Card className="shadow-sm border-border">
        <CardHeader className="bg-muted border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-black uppercase tracking-tight">
                Inadimplência — Histórico (12 meses)
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                Cobranças vencidas não pagas por mês de vencimento
              </p>
            </div>
            <FilterSelect
              value={inadimplenciaFiltro}
              onChange={setInadimplenciaFiltro}
              options={inadimplenciaOptions}
            />
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {inadimplenciaFiltrada.every((d) => d.valor === 0) ? (
            <p className="text-sm text-muted-foreground text-center py-10">
              Nenhuma inadimplência registrada no período. 🎉
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={inadimplenciaFiltrada}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`}
                />
                <Tooltip
                  cursor={{ fill: '#fff1f2' }}
                  formatter={(v: unknown, name: string | number | undefined) => [
                    name === 'valor' ? formatBRL(Number(v)) : `${v} aluno${Number(v) !== 1 ? 's' : ''}`,
                    name === 'valor' ? 'Valor em atraso' : 'Alunos inadimplentes',
                  ]}
                  labelFormatter={(label) => `Vencimento: ${label}`}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                />
                <Bar
                  dataKey="valor"
                  name="valor"
                  fill="#e11d48"
                  radius={[4, 4, 0, 0]}
                >
                  {inadimplenciaFiltrada.map((entry, index) => (
                    <Cell
                      key={`inadimpl-${index}`}
                      fill={entry.ym === currentMonthStr ? '#9f1239' : '#e11d48'}
                      fillOpacity={entry.valor > 0 ? 1 : 0.25}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}

          {inadimplenciaFiltro !== 'todos' && (
            <div className="mt-4 pt-3 border-t border-border flex gap-6 text-xs">
              {inadimplenciaFiltrada.map((d) => (
                <div key={d.ym}>
                  <p className="text-muted-foreground font-medium uppercase tracking-widest">Valor em atraso</p>
                  <p className="text-rose-600 font-black text-base mt-0.5">{formatBRL(d.valor)}</p>
                  <p className="text-muted-foreground mt-0.5">
                    {d.alunos} aluno{d.alunos !== 1 ? 's' : ''} inadimplente{d.alunos !== 1 ? 's' : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  )
}