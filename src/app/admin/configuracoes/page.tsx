import Link from "next/link";
import { ClipboardList, Users, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const CONFIG_CARDS = [
  {
    href: "/admin/configuracoes/ficha",
    icon: ClipboardList,
    title: "Ficha de Cadastro",
    description: "Adicione, edite, reordene ou remova os campos do formulário de matrícula.",
  },
  {
    href: "/admin/configuracoes/tabela-alunos",
    icon: Users,
    title: "Tabela de Alunos",
    description: "Escolha quais colunas aparecem na listagem de alunos e em que ordem.",
  },
  {
    href: "/admin/configuracoes/tabela-financeiro",
    icon: DollarSign,
    title: "Tabela Financeiro",
    description: "Escolha quais colunas aparecem na listagem financeira e em que ordem.",
  },
];

export default function ConfiguracoesHubPage() {
  return (
    <div className="container mx-auto py-8 px-4 space-y-8 max-w-4xl">

      <div className="border-l-4 border-foreground pl-4 mb-8">
        <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Configurações</h1>
        <p className="text-muted-foreground font-medium">Personalize a ficha de cadastro e as tabelas do sistema.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {CONFIG_CARDS.map(({ href, icon: Icon, title, description }) => (
          <Link key={href} href={href} className="block group">
            <Card className="border-border shadow-sm rounded-x1 border-t-4 border-t-black h-full transition-colors group-hover:bg-muted/50">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full border-2 border-primary bg-black text-primary shrink-0">
                    <Icon className="size-4" />
                  </span>
                  <CardTitle className="text-lg font-bold uppercase tracking-tight">{title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription>{description}</CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}