import {
  CreateContractInput,
  AddContractPartyInput,
  AddContractParticipantInput,
} from "@/engine/core/validation/schemas/contract/schemas/core.schema";
import {
  CreateTemplateInput,
  GenerateFromTemplateInput,
} from "@/engine/core/validation/schemas/contract/schemas/documents.schema";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options?.headers,
    },
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const contractsApi = {
  // Phase 1: Contracts, Parties, Participants & Audit
  listContracts: (params?: { executionStatus?: string; lifecycleStatus?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.executionStatus) query.set("executionStatus", params.executionStatus);
    if (params?.lifecycleStatus) query.set("lifecycleStatus", params.lifecycleStatus);
    if (params?.search) query.set("search", params.search);
    const qs = query.toString();
    return request<any[]>(`/api/contracts${qs ? `?${qs}` : ""}`);
  },

  createContract: (payload: CreateContractInput) =>
    request<{ id: number; uuid: string; referenceNumber: string }>("/api/contracts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getContract: (uuid: string) => request<any>(`/api/contracts/${uuid}`),

  addParty: (contractUuid: string, payload: AddContractPartyInput) =>
    request<{ id: number; uuid: string }>(`/api/contracts/${contractUuid}/parties`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  addParticipant: (contractUuid: string, payload: AddContractParticipantInput) =>
    request<{ id: number; uuid: string }>(`/api/contracts/${contractUuid}/participants`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  verifyAuditChain: (contractUuid: string) =>
    request<{ valid: boolean; totalEvents: number; brokenAtSequence?: number }>(
      `/api/contracts/${contractUuid}/audit/verify`
    ),

  // Phase 2: Templates & Documents
  listTemplates: () => request<any[]>("/api/contracts/templates"),

  createTemplate: (payload: CreateTemplateInput) =>
    request<{ id: number; uuid: string }>("/api/contracts/templates", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadDocument: (contractUuid: string, title: string, file: File) => {
    const fd = new FormData();
    fd.append("title", title);
    fd.append("file", file);
    return request<{
      documentId: number;
      documentUuid: string;
      processingStatus: "ready" | "converting_docx";
    }>(`/api/contracts/${contractUuid}/documents/upload`, {
      method: "POST",
      body: fd,
    });
  },

  generateFromTemplate: (contractUuid: string, payload: GenerateFromTemplateInput) =>
    request<{
      documentId: number;
      documentUuid: string;
      processingStatus: "rendering_template";
    }>(`/api/contracts/${contractUuid}/documents/from-template`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  freezeDocument: (contractUuid: string, documentUuid: string) =>
    request<{
      signingVersionId: number;
      signingVersionUuid: string;
      sha256Hash: string;
      pageCount: number;
    }>(`/api/contracts/${contractUuid}/documents/${documentUuid}/freeze`, {
      method: "POST",
    }),

  getPdfStreamUrl: (documentUuid: string) => `/api/contracts/documents/${documentUuid}/stream`,

  getTemplate: (templateUuid: string) =>
  request<any>(`/api/contracts/templates/${templateUuid}`),
  
};