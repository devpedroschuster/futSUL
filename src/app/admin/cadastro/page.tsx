import { createClient } from "@/utils/supabase/server";
import { DynamicStudentForm } from "@/components/dynamic-form";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function CadastroPage() {
  const supabase = await createClient();
  const { data: fields } = await supabase
  .from("form_settings")
  .select("*")
  .eq("is_active", true)
  .order("display_order", { ascending: true });

  return (
    <div className="container mx-auto py-8 px-4 space-y-8 max-w-4xl">
      
      <div className="border-l-4 border-foreground pl-4 mb-8">
        <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Novo Cadastro</h1>
        <p className="text-muted-foreground font-medium">Adicione novos membros e preencha os dados da crew.</p>
      </div>

      <Card className="border-border shadow-sm rounded-x1 border-t-4 border-t-black">
        <CardHeader className="bg-muted border-b pb-4">
          <CardTitle className="text-lg font-bold uppercase tracking-tight">Ficha de Inscrição</CardTitle>
          <CardDescription>Preencha os campos abaixo para registrar um novo dançarino.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <DynamicStudentForm fields={fields || []} />
        </CardContent>
      </Card>
    </div>
  );
}