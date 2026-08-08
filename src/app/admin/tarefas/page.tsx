import { createClient } from "@/utils/supabase/server";
import { StickyBoard } from "@/components/sticky-board";
import { createTask } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";

export default async function TarefasPage() {
  const supabase = await createClient();
  
  const { data: notes } = await supabase
    .from("task")
    .select("*")
    .order("created_at", { ascending: true });

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 border-l-4 border-foreground pl-4 mb-4">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tighter uppercase">Mural de Notas</h1>
          <p className="text-muted-foreground font-medium">Crie adesivos, arraste, mude cores e organize livremente.</p>
        </div>
        
        <form action={createTask}>
          <Button 
            type="submit"
            className="bg-foreground text-background px-6 h-10 text-xs font-bold uppercase tracking-widest hover:bg-foreground transition-colors shadow-lg"
          >
            + Novo Adesivo
          </Button>
        </form>
      </div>

      <StickyBoard initialNotes={notes || []} />
    </div>
  );
}