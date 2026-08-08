import { createClient } from "@/utils/supabase/server";
import { FormFieldsManager } from "@/components/form-fields-manager";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function ConfiguracoesFichaPage() {
  const supabase = await createClient();
  const { data: fields } = await supabase
    .from("form_settings")
    .select("*")
    .order("display_order", { ascending: true });

  return (
    <div className="container mx-auto py-8 px-4 space-y-8 max-w-4xl">

      <div className="border-l-4 border-foreground pl-4 mb-8">
        <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Ficha de Cadastro</h1>
        <p className="text-muted-foreground font-medium">Adicione, edite, reordene ou remova os campos do formulário de matrícula.</p>
      </div>

      <Card className="border-border shadow-sm rounded-x1 border-t-4 border-t-black">
        <CardHeader className="bg-muted border-b pb-4">
          <CardTitle className="text-lg font-bold uppercase tracking-tight">Campos do Formulário</CardTitle>
          <CardDescription>Arraste para reordenar. Campos marcados como do sistema não podem ser editados.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <FormFieldsManager initialFields={fields || []} />
        </CardContent>
      </Card>
    </div>
  );
}