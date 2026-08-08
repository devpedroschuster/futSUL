import { z } from 'zod';

export const StudentSchema = z.object({
  full_name: z.string().min(3, "O nome completo é obrigatório"),
  email: z.string().email("E-mail inválido").optional().or(z.literal('')),
  metadata: z.record(z.string(), z.any()).optional(), 
});

export type Student = z.infer<typeof StudentSchema>;