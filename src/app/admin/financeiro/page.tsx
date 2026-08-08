import { createClient } from "@/utils/supabase/server";
import { GeneratePaymentsButton } from "@/components/generate-payments-button";
import { FinanceiroTableClient } from "@/components/financeiro-table-client";
import { BatchExtraPaymentModal } from "@/components/batch-extra-payment-modal";
import { getTableSettings } from "@/app/actions/table-settings";

const PAGE_SIZE = 50;

type OrderBy = "due_date" | "payment_date" | "amount" | "nome";
type OrderDir = "asc" | "desc";

const VALID_ORDER_BY: OrderBy[] = ["due_date", "payment_date", "amount", "nome"];

type SearchParams = Promise<{
  page?: string;
  nome?: string;
  mes?: string;
  status?: string;
  tipo?: string;
  orderBy?: string;
  orderDir?: string;
}>;

export default async function FinanceiroPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const supabase = await createClient();
  const params = await searchParams;

  const page   = Math.max(1, parseInt(params.page ?? "1"));
  const nome   = params.nome ?? "";
  const mes    = params.mes !== undefined ? params.mes : new Date().toISOString().substring(0, 7);
  const status = params.status !== undefined ? params.status : "pending";
  const tipo   = params.tipo ?? "";

  const orderBy: OrderBy = VALID_ORDER_BY.includes(params.orderBy as OrderBy)
    ? (params.orderBy as OrderBy)
    : "due_date";
  const orderDir: OrderDir = params.orderDir === "desc" ? "desc" : "asc";

  const from = (page - 1) * PAGE_SIZE;
  const to   = from + PAGE_SIZE - 1;

  // ── Query base filtrada (sem paginação/order do servidor, pois a
  // ordenação por "Aluno" exige ordenar em JS — full_name vem de uma
  // tabela relacionada e o Supabase não ordena por colunas de relações
  // de forma confiável) ──────────────────────────────────────────────────
  let query = supabase
    .from("payments")
    .select(`*, students ( full_name )`);

  // Filtro de mês: vencimento dentro do mês "YYYY-MM"
  if (mes) {
    const [year, month] = mes.split("-");
    const firstDay = `${year}-${month}-01`;
    const lastDay = new Date(parseInt(year), parseInt(month), 0)
      .toISOString()
      .split("T")[0];
    query = query.gte("due_date", firstDay).lte("due_date", lastDay);
  }

  if (status) {
    query = query.eq("status", status);
  }

  if (tipo) {
    query = query.eq("type", tipo);
  }

  const { data: allData } = await query;

  let filtered = allData ?? [];

  if (nome) {
    filtered = filtered.filter((p) =>
      p.students?.full_name?.toLowerCase().includes(nome.toLowerCase())
    );
  }

  // ── Ordenação: coluna escolhida pelo usuário, com nome do aluno como
  // critério de desempate (exceto quando já se está ordenando por nome) ────
  const compareByName = (a: any, b: any) =>
    (a.students?.full_name ?? "").localeCompare(b.students?.full_name ?? "", "pt-BR", { sensitivity: "base" });

  filtered.sort((a, b) => {
    let cmp = 0;

    switch (orderBy) {
      case "amount":
        cmp = parseFloat(a.amount ?? 0) - parseFloat(b.amount ?? 0);
        break;
      case "payment_date":
        cmp = (a.payment_date ?? "").localeCompare(b.payment_date ?? "");
        break;
      case "nome":
        cmp = compareByName(a, b);
        break;
      default:
        cmp = (a.due_date ?? "").localeCompare(b.due_date ?? "");
    }

    if (cmp === 0 && orderBy !== "nome") cmp = compareByName(a, b);

    return orderDir === "desc" ? -cmp : cmp;
  });

  const totalCount = filtered.length;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const payments    = filtered.slice(from, to + 1);

  // ── Lista de alunos para o modal de lote ──────────────────────────────────
  const { data: students } = await supabase
    .from("students")
    .select("id, full_name")
    .eq("status", "active")
    .order("full_name", { ascending: true });

  // ── Config de colunas visíveis/ordem (mesma fonte usada em
  // /admin/configuracoes/tabela-financeiro) ──────────────────────────────────
  const columns = await getTableSettings("financeiro");

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">

      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 border-l-4 border-foreground pl-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">
            Gestão Financeira
          </h1>
          <p className="text-muted-foreground font-medium mt-1">
            Monitore e filtre mensalidades e pagamentos extras da crew.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 shrink-0 items-center">
          <BatchExtraPaymentModal students={students || []} />
          <GeneratePaymentsButton />
        </div>
      </div>

      <FinanceiroTableClient
        initialPayments={payments}
        totalCount={totalCount}
        totalPages={totalPages}
        currentPage={page}
        pageSize={PAGE_SIZE}
        initialFilters={{ nome, mes, status, tipo, orderBy, orderDir }}
        initialColumnsConfig={columns}
      />
    </div>
  );
}