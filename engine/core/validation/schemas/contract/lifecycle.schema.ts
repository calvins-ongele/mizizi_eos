import { z } from "zod";

export const UpdateContractTermsSchema = z.object({
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").nullable().optional(),
  expirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").nullable().optional(),
  renewalNoticeDays: z.number().int().min(0).max(365).optional(),
  autoRenew: z.boolean().optional(),
});

export const TransitionLifecycleSchema = z.object({
  action: z.enum(["activate", "renew", "terminate", "archive"]),
  newExpirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional(),
  reason: z.string().trim().max(1000).optional(),
});

export type UpdateContractTermsInput = z.infer<typeof UpdateContractTermsSchema>;
export type TransitionLifecycleInput = z.infer<typeof TransitionLifecycleSchema>;