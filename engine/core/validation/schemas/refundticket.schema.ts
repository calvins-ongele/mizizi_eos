// engine/core/validation/schemas/refundticket.schema.ts
import { z } from "zod";

export const CreatePostSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(5),
  customerName: 'Calvins Ongele',
  customerAddress: 'Thika Road',
  customerEmail: 'calvinsongele@gmail.com',
  customerPhone: '254706031920',
  preferredPaymentMethod: 'mpesa',
  saleId: 'SAL-33816'

}); 
 