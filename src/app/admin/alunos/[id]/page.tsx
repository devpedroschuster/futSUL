import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { EditStudentForm } from "@/components/edit-student-form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CreateExtraPaymentModal } from "@/components/create-extra-payment-modal";
import { ToggleStudentStatusButton } from "@/components/toggle-student-status-button";
import { ToggleCadastroButton } from "@/components/toggle-cadastro-button";
import { DeletePaymentButton } from "@/components/delete-payment-button";
import { StudentNotes } from "@/components/student-notes";
import { Instagram } from "lucide-react";

export default async function AlunoDetalhesPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  
  const resolvedParams = await params;
  const id = resolvedParams.id;

  const { data: student } = await supabase.from("students").select("*").eq("id", id).single();
  const { data: fields } = await supabase.from("form_settings").select("*").eq("is_active", true);

  const { data: payments } = await supabase
    .from("payments")
    .select("*")
    .eq("student_id", id)
    .order("due_date", { ascending: true });

  if (!student) {
    return notFound();
  }

  return (
    <div className="container mx-auto py-10 px-4 space-y-8">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 border-l-4 border-foreground pl-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">{student.full_name}</h1>

            <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-sm ${student.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
              {student.status === 'active' ? 'Ativo' : 'Inativo'}
            </span>

            {student.metadata?.instagram && (
              <span
                className="inline-flex items-center gap-1 text-xs font-black tracking-widest px-2 py-1 rounded-sm bg-pink-100 text-pink-700 select-all cursor-text"
                title="Clique e copie para marcar nos posts"
              >
                <Instagram size={12} /> @{student.metadata.instagram}
              </span>
            )}
          </div>
          <p className="text-muted-foreground font-medium mt-1">Ficha cadastral completa e edição de dados.</p>
        </div>
        
        <div className="flex gap-2">
          <ToggleCadastroButton 
            studentId={student.id} 
            isCadastroIncompleto={student.metadata?.cadastro_incompleto === true} 
          />
          <ToggleStudentStatusButton studentId={student.id} currentStatus={student.status} />
        </div>
      </div>

      {Number(student.metadata?.saldo_devedor || 0) > 0 && (
        <div className="bg-rose-50 border-2 border-rose-600 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm mb-6">
          <div>
            <h3 className="text-rose-700 font-black uppercase tracking-tight text-lg flex items-center gap-2">
              <span className="bg-rose-600 text-white w-6 h-6 inline-flex items-center justify-center rounded-full text-sm">!</span>
              Atenção: Saldo Pendente
            </h3>
            <p className="text-rose-600/80 text-sm font-bold mt-1 max-w-lg">
              Este aluno possui um valor pendente de pagamentos anteriores. Esse valor será somado automaticamente na próxima vez que você Gerar Mensalidades.
            </p>
          </div>
          <div className="bg-card px-6 py-3 border border-rose-200 text-center shrink-0 w-full sm:w-auto">
            <span className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">Valor Devido</span>
            <span className="text-3xl font-black text-rose-600 tracking-tighter">
              R$ {Number(student.metadata?.saldo_devedor).toFixed(2)}
            </span>
          </div>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card className="shadow-sm border-border">
            <CardHeader className="bg-muted border-b pb-4">
              <CardTitle className="text-lg">Editar Informações e Valores</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <EditStudentForm student={student} fields={fields || []} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="shadow-sm border-border h-full">
            <CardHeader className="bg-muted border-b pb-4">
              <CardTitle className="text-lg">Dados Financeiros Atuais</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">
                  Mensalidade Base
                </p>
                <p className="text-3xl font-bold text-foreground">
                  R$ {Number(student.metadata?.monthly_fee || student.metadata?.valor || 0).toFixed(2)}
                </p>
              </div>
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">
                  Dia de Vencimento
                </p>
                <div className="inline-flex items-center justify-center bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-bold text-sm">
                  Todo dia {student.metadata?.dia_vencimento || "10"}
                </div>
              </div>

              <StudentNotes
                studentId={student.id}
                initialNotes={student.metadata?.notes || ""}
              />
            </CardContent>
          </Card>
        </div>
      </div>

        <Card className="shadow-sm border-border overflow-hidden">
          <CardHeader className="bg-muted border-b pb-4">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-xl">Histórico de Pagamentos</CardTitle>
                <CardDescription>Todas as mensalidades e cobranças extras vinculadas a este aluno.</CardDescription>
              </div>
              <CreateExtraPaymentModal studentId={student.id} studentName={student.full_name} />
            </div>
          </CardHeader>
          <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 text-center">Nº</TableHead>
                <TableHead className="pl-6">Descrição</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Data Pag.</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right pr-6">Comprovante</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!payments || payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Nenhuma cobrança registrada para este aluno ainda.
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((payment, index) => (
                  <TableRow key={payment.id} className="hover:bg-muted transition-colors">
                    
                    <TableCell className="text-center text-xs font-bold text-muted-foreground border-r border-border">
                      {index + 1}
                    </TableCell>
                    <TableCell className="pl-6">
                      <div className="flex flex-col gap-1">
                        <span className="font-medium text-foreground">{payment.title}</span>
                        {payment.type === 'extra' ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 bg-purple-100 w-fit px-2 py-0.5 rounded-sm">
                            Taxa Extra
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-100 w-fit px-2 py-0.5 rounded-sm">
                            Mensalidade
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      R$ {Number(payment.amount).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const [year, month, day] = payment.due_date.split('-');
                        return `${day}/${month}/${year}`;
                      })()}
                    </TableCell>
                    <TableCell>
                      {payment.payment_date ? (() => {
                        const [year, month, day] = payment.payment_date.split('T')[0].split('-');
                        return `${day}/${month}/${year}`;
                      })() : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={payment.status === 'paid' ? 'default' : 'destructive'}
                        className={payment.status === 'paid' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none' : ''}
                      >
                        {payment.status === 'paid' ? 'Pago' : 'Pendente'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="flex items-center justify-end gap-3">
                        {payment.status === 'pending' && (
                          <DeletePaymentButton paymentId={payment.id} />
                        )}
                        
                        {payment.receipt_url ? (
                          <a 
                            href={payment.receipt_url} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-xs text-blue-600 hover:underline font-bold"
                          >
                            Visualizar
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}