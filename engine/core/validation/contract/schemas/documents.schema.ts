import { z } from "zod";

export const TemplateFieldInputSchema = z.object({
  fieldKey: z.string().regex(/^[a-zA-Z0-9_]+$/, "Alphanumeric and underscores only").max(100),
  label: z.string().min(1).max(255),
  fieldType: z.enum(["text", "number", "date", "boolean", "currency", "select"]).default("text"),
  isRequired: z.boolean().default(true),
  defaultValue: z.string().max(500).optional(),
  options: z.array(z.string()).optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const CreateTemplateSchema = z.object({
  name: z.string().min(3).max(255),
  contractType: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
  htmlBody: z.string().min(10),
  cssStyles: z.string().optional(),
  fields: z.array(TemplateFieldInputSchema).default([]),
});

export const GenerateFromTemplateSchema = z.object({
  templateUuid: z.string().uuid(),
  documentTitle: z.string().min(2).max(255),
  variables: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

export type CreateTemplateInput = z.infer<typeof CreateTemplateSchema>;
export type GenerateFromTemplateInput = z.infer<typeof GenerateFromTemplateSchema>;