import { getTableSettings } from "@/app/actions/table-settings";
import { TableColumnsManager } from "@/components/table-columns-manager";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function ConfiguracoesTabelaFinanceiroPage() {
  const columns = await getTableSettings("financeiro");

  return (
    <div className="container mx-auto py-8 px-4 space-y-8 max-w-4xl">

      <div className="border-l-4 border-foreground pl-4 mb-8">
        <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Tabela Financeiro</h1>
        <p className="text-muted-foreground font-medium">Escolha quais colunas aparecem na listagem financeira e em que ordem.</p>
      </div>

      <Card className="border-border shadow-sm rounded-x1 border-t-4 border-t-black">
        <CardHeader className="bg-muted border-b pb-4">
          <CardTitle className="text-lg font-bold uppercase tracking-tight">Colunas da Tabela</CardTitle>
          <CardDescription>Arraste para reordenar. Colunas ocultas não aparecem na listagem financeira.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <TableColumnsManager tableKey="financeiro" initialColumns={columns} />
        </CardContent>
      </Card>
    </div>
  );
}