import { z } from "zod";

export const PlaceContractFieldSchema = z.object({
  participantId: z.number().int().positive(),
  fieldType: z.enum(["signature", "initials", "date_signed", "text", "checkbox"]),
  label: z.string().max(120).optional(),
  pageNumber: z.number().int().min(1),
  xNorm: z.number().min(0).max(1),
  yNorm: z.number().min(0).max(1),
  widthNorm: z.number().gt(0).max(1),
  heightNorm: z.number().gt(0).max(1),
  isRequired: z.boolean().default(true),
});

export const SaveContractFieldsBatchSchema = z.object({
  documentVersionUuid: z.string().uuid(),
  fields: z.array(PlaceContractFieldSchema).min(1, "Place at least one field before dispatching"),
});

export const DispatchContractSchema = z.object({
  expiresInDays: z.number().int().min(1).max(90).default(14),
  customMessage: z.string().max(1000).optional(),
});

export const VerifySigningOtpSchema = z.object({
  otpCode: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit code"),
});

export const SubmitSignatureSchema = z.object({
  signingMethod: z.enum(["typed", "drawn"]),
  signaturePayload: z.string().min(1, "Signature data is required").max(500_000),
  typedFont: z.string().max(64).optional(),
  consentAccepted: z.literal(true, {
    message: "You must accept the electronic signature consent disclosure",
  }),
  fieldValues: z
    .array(
      z.object({
        fieldUuid: z.string().uuid(),
        value: z.string().max(2000),
      })
    )
    .default([]),
});

export const DeclineContractSchema = z.object({
  reason: z.string().trim().min(3, "Please provide a brief reason for declining").max(1000),
}); 
export const VoidContractSchema = z.object({
  reason: z.string().trim().min(5, "Please provide a reason for voiding this contract").max(1000),
});

export const UpdateAssuranceSchema = z.object({
  assuranceLevel: z.enum(["standard", "otp", "kyc_id", "pki_certificate", "kyc_and_pki"]),
  kycProvider: z.string().trim().max(64).nullable().optional(),
  certProvider: z.string().trim().max(64).nullable().optional(),
});

export const VerifyKycSessionSchema = z.object({
  documentType: z.enum(["national_id", "passport", "drivers_license"]).default("national_id"),
  documentNumber: z.string().trim().min(4, "Enter a valid ID/Passport number").max(64),
});

export type PlaceContractFieldInput = z.infer<typeof PlaceContractFieldSchema>;
export type SaveContractFieldsBatchInput = z.infer<typeof SaveContractFieldsBatchSchema>;
export type DispatchContractInput = z.infer<typeof DispatchContractSchema>;
export type SubmitSignatureInput = z.infer<typeof SubmitSignatureSchema>;
export type DeclineContractInput = z.infer<typeof DeclineContractSchema>;
export type VoidContractInput = z.infer<typeof VoidContractSchema>;