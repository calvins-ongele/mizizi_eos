import { z } from 'zod';

// --- Enums ---
export const ExecutionStatusEnum = z.enum([
  'draft',
  'internal_review',
  'ready',
  'sent',
  'viewed',
  'partially_signed',
  'completed',
  'declined',
  'revision_requested',
  'expired',
  'voided',
  'superseded',
]);

export const LifecycleStatusEnum = z.enum([
  'not_applicable',
  'pending_effectiveness',
  'active',
  'expiring',
  'expired',
  'renewed',
  'terminated',
  'suspended',
]);

export const PartyTypeEnum = z.enum([
  'individual',
  'company',
  'organization',
  'internal_org',
]);

export const ParticipantRoleEnum = z.enum([
  'initiator',
  'primary_party',
  'counterparty',
  'authorized_signatory',
  'witness',
  'guarantor',
  'approver',
  'reviewer',
  'recipient',
]);

export const AssuranceLevelEnum = z.union([
  z.literal(1), // Email invitation & confirmation
  z.literal(2), // Email or SMS OTP
  z.literal(3), // Authenticated account + OTP
  z.literal(4), // Identity document & IDV
  z.literal(5), // Certificate-backed digital signature
]);

export const SigningMethodEnum = z.enum(['typed', 'drawn', 'certificate']);

export const DocumentStageEnum = z.enum([
  'source',
  'working',
  'signing',
  'executed',
]);

// --- Input DTO Schemas ---
export const CreateContractSchema = z.object({
  title: z.string().min(3).max(255),
  contractType: z.string().min(2).max(100),
  description: z.string().max(2000).optional(),
  initiatingOrganization: z.string().max(255).optional(),
  effectiveDate: z.string().date().optional(), // YYYY-MM-DD
  expiryDate: z.string().date().optional(),
  signingDeadline: z.string().datetime().optional(),
  jurisdiction: z.string().max(150).optional(),
  currency: z.string().length(3).toUpperCase().optional(),
  contractValue: z.number().nonnegative().optional(),
  confidentiality: z
    .enum(['public', 'internal', 'confidential', 'strictly_confidential'])
    .default('confidential'),
  tags: z.array(z.string().max(50)).max(20).optional(),
});

export const AddContractPartySchema = z.object({
  partyType: PartyTypeEnum,
  legalName: z.string().min(2).max(255),
  registrationNumber: z.string().max(100).optional(),
  taxId: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  address: z.string().max(1000).optional(),
  isInitiatingParty: z.boolean().default(false),
});

export const AddContractParticipantSchema = z.object({
  partyId: z.number().int().positive().nullable().optional(),
  userId: z.number().int().positive().nullable().optional(),
  fullName: z.string().min(2).max(255),
  designation: z.string().max(150).optional(),
  email: z.string().email(),
  phone: z.string().max(50).optional(),
  roles: z.array(ParticipantRoleEnum).min(1),
  requiredAssuranceLevel: AssuranceLevelEnum.default(2),
  allowedSigningMethods: z.array(SigningMethodEnum).min(1).default(['typed', 'drawn']),
  signingOrder: z.number().int().min(1).default(1),
});

export type CreateContractInput = z.infer<typeof CreateContractSchema>;
export type AddContractPartyInput = z.infer<typeof AddContractPartySchema>;
export type AddContractParticipantInput = z.infer<typeof AddContractParticipantSchema>;