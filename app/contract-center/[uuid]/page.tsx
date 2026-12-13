"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { contractsApi } from "@/engine/types/contracts.client";
import Loading from "@/app/components/Loading";
import Swal from "sweetalert2";
import FieldPlacementStudio from "@/app/components/contracts/FieldPlacementStudio";
import ContractLifecyclePanel from "@/app/components/contracts/ContractLifecyclePanel";
import StickyFeedbackBanner from "@/app/components/ui/StickyFeedbackBanner";

const ALL_ROLES = [
  "initiator",
  "primary_party",
  "counterparty",
  "authorized_signatory",
  "witness",
  "guarantor",
  "approver",
  "reviewer",
  "recipient",
] as const;

type WorkspaceTab = "parties" | "document" | "fields" | "audit" | "lifecyle";

export default function ContractWorkspacePage() {
  const { uuid } = useParams<{ uuid: string }>();
  const [contract, setContract] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("parties");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "success" | "danger"; text: string } | null>(null);

  const [partyForm, setPartyForm] = useState({
    partyType: "company" as "individual" | "company" | "organization" | "internal_org",
    legalName: "",
    registrationNumber: "",
    email: "",
    isInitiatingParty: false,
  });

  const [partForm, setPartForm] = useState({
    partyId: "",
    fullName: "",
    designation: "",
    email: "",
    phone: "",
    roles: ["authorized_signatory"] as string[],
    requiredAssuranceLevel: 2 as 1 | 2 | 3 | 4 | 5,
    allowedSigningMethods: ["typed", "drawn"] as ("typed" | "drawn" | "certificate")[],
    signingOrder: 1,
  });

  // Document upload / dynamic template state
  const [docMode, setDocMode] = useState<"upload" | "template">("upload");
  const [docTitle, setDocTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTemplateUuid, setSelectedTemplateUuid] = useState("");
  const [activeTemplateFields, setActiveTemplateFields] = useState<any[]>([]);
  const [templateValues, setTemplateValues] = useState<Record<string, any>>({});
  const [loadingTemplateFields, setLoadingTemplateFields] = useState(false);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [isSubmittingParty, setIsSubmittingParty] = useState<boolean>(false);
  const [isSubmittingParticipant, setIsSubmittingParticipant] = useState<boolean>(false);
  const [isFreezing, setIsFreezing] = useState<boolean>(false);
  const NavsFontSize = 12;

  // Fallback cache in case active_version_uuid isn't hydrated on the document summary object
  const [frozenMeta, setFrozenMeta] = useState<{
    signingVersionUuid: string;
    pageCount: number;
  } | null>(null);

  const [chainVerification, setChainVerification] = useState<any>(null);

  const refresh = async () => {
    try {
      const [cData, tData] = await Promise.all([
        contractsApi.getContract(uuid),
        contractsApi.listTemplates(),
      ]);
      setContract(cData);

      const hasInitiator = (cData.parties || []).some((p: any) => p.is_initiating_party === 1);
      setPartyForm((prev) => ({ ...prev, isInitiatingParty: !hasInitiator }));
      setPartForm((prev) => ({
        ...prev,
        signingOrder: (cData.participants?.length || 0) + 1,
      }));
      setTemplates(tData);
      return cData;
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh().then((cData) => {
      if (cData && ["ready", "sent", "partially_signed", "completed"].includes(cData.execution_status)) {
        setActiveTab("fields");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid]);

  const handleSelectTemplate = async (templateUuid: string) => {
    setSelectedTemplateUuid(templateUuid);
    setActiveTemplateFields([]);
    setTemplateValues({});
    if (!templateUuid) return;

    setLoadingTemplateFields(true);
    try {
      const tpl = await contractsApi.getTemplate(templateUuid);
      const fields = tpl.fields || [];
      setActiveTemplateFields(fields);
      if (!docTitle) setDocTitle(tpl.name);

      const initialVals: Record<string, any> = {};
      for (const f of fields) {
        initialVals[f.field_key] =
          f.field_type === "boolean" ? f.default_value === "true" : f.default_value ?? "";
      }
      setTemplateValues(initialVals);
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setLoadingTemplateFields(false);
    }
  };

  const handleAddParty = async (e: React.FormEvent) => {
    e.preventDefault(); 
    setBanner(null);
    setIsSubmittingParty(true);
    try {
      await contractsApi.addParty(uuid, {
        partyType: partyForm.partyType,
        legalName: partyForm.legalName,
        registrationNumber: partyForm.registrationNumber || undefined,
        email: partyForm.email || undefined,
        isInitiatingParty: partyForm.isInitiatingParty,
      });
      setPartyForm({
        partyType: "company",
        legalName: "",
        registrationNumber: "",
        email: "",
        isInitiatingParty: false,
      });
      setBanner({ type: "success", text: "Contracting party added & logged to audit ledger." });
      await refresh();
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setIsSubmittingParty(false);
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setIsSubmittingParticipant(true);
    try {
      await contractsApi.addParticipant(uuid, {
        partyId: partForm.partyId ? Number(partForm.partyId) : null,
        fullName: partForm.fullName,
        designation: partForm.designation || undefined,
        email: partForm.email,
        phone: partForm.phone || undefined,
        roles: partForm.roles as any,
        requiredAssuranceLevel: partForm.requiredAssuranceLevel,
        allowedSigningMethods: partForm.allowedSigningMethods,
        signingOrder: Number(partForm.signingOrder),
      });
      setPartForm({
        partyId: "",
        fullName: "",
        designation: "",
        email: "",
        phone: "",
        roles: ["authorized_signatory"],
        requiredAssuranceLevel: 2,
        allowedSigningMethods: ["typed", "drawn"],
        signingOrder: (contract?.participants?.length || 0) + 2,
      });
      setBanner({ type: "success", text: "Participant added & logged to audit ledger." });
      await refresh();
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setIsSubmittingParticipant(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setSubmittingDoc(true);
    setBanner(null);
    try {
      await contractsApi.uploadDocument(uuid, docTitle || selectedFile.name, selectedFile);
      setBanner({ type: "success", text: "Document uploaded and processed successfully." });
      setSelectedFile(null);
      setDocTitle("");
      await refresh();
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleGenerateFromTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDoc(true);
    setBanner(null);
    try {
      const cleanVariables: Record<string, any> = {};
      for (const f of activeTemplateFields) {
        const raw = templateValues[f.field_key];
        if (f.field_type === "number" || f.field_type === "currency") {
          cleanVariables[f.field_key] = raw === "" || raw === undefined ? null : Number(raw);
        } else {
          cleanVariables[f.field_key] = raw ?? "";
        }
      }

      await contractsApi.generateFromTemplate(uuid, {
        templateUuid: selectedTemplateUuid,
        documentTitle: docTitle || "Generated Agreement",
        variables: cleanVariables,
      });
      setBanner({ type: "success", text: "Contract PDF generated from template and ready for preview." });
      await refresh();
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleVoidContract = async () => {
  const { value: reason, isConfirmed } = await Swal.fire({
    title: "Void This Contract?",
    input: "textarea",
    inputLabel: "Reason for voiding (recorded in cryptographic audit log & sent to recipients)",
    inputPlaceholder: "e.g., Superseded by revised agreement terms...",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    confirmButtonText: "Yes, Void Contract",
    inputValidator: (val) => (!val || val.trim().length < 5 ? "Enter at least 5 characters" : null),
  });

  if (!isConfirmed || !reason) return;

  try {
    const res = await fetch(`/api/contracts/${uuid}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to void contract");

    setBanner({ type: "success", text: "Contract voided and all active signing links revoked." });
    await refresh();
  } catch (err: any) {
    setBanner({ type: "danger", text: err.message });
  }
};

  const handleFreeze = async (docUuid: string) => {
    const confirmFreeze = await Swal.fire({
      text: "Freeze this working PDF into an immutable signing document? It can no longer be edited.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#198754",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Yes, freeze it!",
    });
    if (!confirmFreeze.isConfirmed) return;

    setBanner(null);
    setIsFreezing(true);
    try {
      const res = await contractsApi.freezeDocument(uuid, docUuid);
      setFrozenMeta({
        signingVersionUuid: res.signingVersionUuid,
        pageCount: Number(res.pageCount || 1),
      });
      setBanner({
        type: "success",
        text: `Document frozen! SHA-256: ${res.sha256Hash.slice(0, 16)}... Now place signature fields and dispatch.`,
      });
      await refresh();
      setActiveTab("fields");
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    } finally {
      setIsFreezing(false);
    }
  };

  const handleVerifyChain = async () => {
    try {
      const res = await contractsApi.verifyAuditChain(uuid);
      setChainVerification(res);
    } catch (err: any) {
      setBanner({ type: "danger", text: err.message });
    }
  };

  if (loading) {
    return (
      <div className="container-xl py-5 text-muted">
        <Loading text="Loading contract workspace..." />
      </div>
    );
  }
  if (!contract) {
    return <div className="container-xl py-5 text-danger">Contract not found.</div>;
  }

  const isEditable = ["draft", "revision_requested"].includes(contract.execution_status);
  const readyDocs = (contract.documents || []).filter((d: any) => d.active_version_id !== null);
  const primaryDoc = readyDocs.length > 0 ? readyDocs[readyDocs.length - 1] : contract.documents?.[0];
  const readyForDocumentStep = contract.parties.length > 0 && contract.participants.length > 0;

  // Resolve active version UUID & page count persistently across refreshes
  const resolvedVersionUuid =
    frozenMeta?.signingVersionUuid ||
    primaryDoc?.active_version_uuid ||
    primaryDoc?.versions?.find((v: any) => v.id === primaryDoc.active_version_id)?.uuid ||
    "";

  const resolvedPageCount =
    frozenMeta?.pageCount ||
    primaryDoc?.page_count ||
    primaryDoc?.versions?.find((v: any) => v.id === primaryDoc.active_version_id)?.page_count ||
    1;

  const isFrozenOrBeyond = ["ready", "sent", "partially_signed", "completed"].includes(
    contract.execution_status
  );

  return (
    <div className="container-xl py-4">
      {/* Top Bar */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-3 mb-4 border-bottom">
        <div>
          <Link href="/contract-center" className="text-decoration-none text-muted small">
            <i className="bi bi-arrow-left" ></i> Back to Contract Center
          </Link>
          <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
            <h1 className="h3 fw-bold mb-0">{contract.title}</h1>
            <span className="badge bg-light text-dark border font-monospace">
              {contract.reference_number}
            </span>
            <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis text-uppercase">
              {contract.execution_status.replace("_", " ")}
            </span>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {primaryDoc?.active_version_id && contract.execution_status === "draft" && (
            <button
              type="button"
              onClick={() => handleFreeze(primaryDoc.uuid)}
              className="btn btn-success" disabled={isFreezing}
            >
              Freeze Document for Signing
            </button>
          )}
          {contract.execution_status === "completed" && primaryDoc && (
            <a
              href={contractsApi.getPdfStreamUrl(primaryDoc.uuid)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              Download Executed PDF + Certificate
            </a>
          )}
        </div>
      </div>

      {banner &&   
      <StickyFeedbackBanner banner={{type:'danger', text: banner.text.toString()}} onDismiss={function (): void { setBanner(null)} } />
      }
     

      {/* Navigation Tabs */}
      <ul className="nav nav-tabs mb-4"  >
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("parties")}
            className={`nav-link ${activeTab === "parties" ? "active fw-semibold" : ""}`}
            style={{fontSize:NavsFontSize}}
          >
            Parties & Actors ({contract.participants.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("document")}
            className={`nav-link ${activeTab === "document" ? "active fw-semibold" : ""}`}
            style={{fontSize:NavsFontSize}}
          >
            Document & Preview ({readyDocs.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("fields")}
            className={`nav-link ${activeTab === "fields" ? "active fw-semibold" : ""}`}
            style={{fontSize:NavsFontSize}}
          >
            Fields & Dispatch
            {isFrozenOrBeyond && <span className="badge bg-success ms-2">Ready</span>}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`nav-link ${activeTab === "audit" ? "active fw-semibold" : ""}`}
            style={{fontSize:NavsFontSize}}
          >
            Cryptographic Audit Ledger ({contract.events.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("lifecyle")}
            className={`nav-link ${activeTab === "lifecyle" ? "active fw-semibold" : ""}`}
            style={{fontSize:NavsFontSize}}
          >
            Lifecycle & Renewals ({contract.events.length})
          </button>
        </li>
      </ul>

      {/* TAB 1: PARTIES & PARTICIPANTS */}
      {activeTab === "parties" && (
        <>
          {readyForDocumentStep && isEditable && (
            <div className="alert alert-primary d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-4">
              <div>
                <strong>Ready for the next step:</strong> You have added {contract.parties.length}{" "}
                {contract.parties.length === 1 ? "party" : "parties"} and{" "}
                {contract.participants.length}{" "}
                {contract.participants.length === 1 ? "participant" : "participants"}. Proceed to
                attach or generate your contract document.
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("document")}
                className="btn btn-primary btn-sm text-nowrap"
              >
                Continue to Document & Preview <i className="bi bi-arrow-right"></i>
              </button>
            </div>
          )}

          <div className="row g-4">
            {/* Left: Contracting Parties */}
            <div className="col-12 col-lg-6">
              <div className="card shadow-sm">
                <div className="card-header bg-primary text-white fw-semibold">
                  Contracting Parties (Legal Entities / Individuals)
                </div>
                <div className="card-body">
                  {contract.parties.length === 0 ? (
                    <p className="text-muted small mb-0">No parties added yet.</p>
                  ) : (
                    <ul className="list-group list-group-flush mb-3">
                      {contract.parties.map((p: any) => (
                        <li
                          key={p.uuid}
                          className="list-group-item px-0 d-flex justify-content-between align-items-center"
                        >
                          <div>
                            <div className="fw-semibold">{p.legal_name}</div>
                            <div className="small text-muted">
                              {p.party_type}{" "}
                              {p.registration_number ? `· Reg: ${p.registration_number}` : ""}
                            </div>
                          </div>
                          {p.is_initiating_party === 1 ? (
                            <span className="badge bg-primary-subtle">Initiating Party</span>
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary-emphasis">
                              Counterparty / Receiving
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {isEditable && (
                    <form onSubmit={handleAddParty} className="pt-3 border-top">
                      <div className="text-uppercase text-muted fw-bold small mb-2">Add Party</div>
                      <div className="row g-2 mb-2">
                        <div className="col-5">
                          <select
                            className="form-select form-select-sm"
                            value={partyForm.partyType}
                            onChange={(e) =>
                              setPartyForm({ ...partyForm, partyType: e.target.value as any })
                            }
                          >
                            <option value="company">Company</option>
                            <option value="individual">Individual</option>
                            <option value="organization">Organization</option>
                            <option value="internal_org">Internal Org</option>
                          </select>
                        </div>
                        <div className="col-7">
                          <input
                            required
                            className="form-control form-control-sm"
                            placeholder="Legal Name *"
                            value={partyForm.legalName || contract.title}
                            onChange={(e) => { 
                              setPartyForm({ ...partyForm, legalName: e.target.value })
                            }}
                          />
                        </div>
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-6">
                          <input
                            className="form-control form-control-sm"
                            placeholder="Reg No. / National ID"
                            value={partyForm.registrationNumber}
                            onChange={(e) =>
                              setPartyForm({ ...partyForm, registrationNumber: e.target.value })
                            }
                          />
                        </div>
                        <div className="col-6">
                          <input
                            type="email"
                            className="form-control form-control-sm"
                            placeholder="Official Email"
                            value={partyForm.email}
                            onChange={(e) => setPartyForm({ ...partyForm, email: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="form-check mb-3">
                        <input
                          id="initiatingCheck"
                          type="checkbox"
                          className="form-check-input"
                          checked={partyForm.isInitiatingParty}
                          onChange={(e) =>
                            setPartyForm({ ...partyForm, isInitiatingParty: e.target.checked })
                          }
                        />
                        <label htmlFor="initiatingCheck" className="form-check-label small text-muted">
                          Initiating Party (leave unchecked for Counterparty / Receiving Party)
                        </label>
                      </div>
                      <button type="submit" disabled={isSubmittingParty} className="btn btn-primary btn-sm w-100">
                        {`${isSubmittingParty?'Submitting...':'+ Add Party'}`}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Human Participants */}
            <div className="col-12 col-lg-6">
              <div className="card shadow-sm">
                <div className="card-header bg-primary text-white fw-semibold">
                  Human Participants & Roles
                </div>
                <div className="card-body">
                  {contract.participants.length === 0 ? (
                    <p className="text-muted small mb-0">No participants assigned yet.</p>
                  ) : (
                    <ul className="list-group list-group-flush mb-3">
                      {contract.participants.map((pt: any) => {
                        const roles =
                          typeof pt.roles === "string" ? JSON.parse(pt.roles) : pt.roles;
                        return (
                          <li key={pt.uuid} className="list-group-item px-0">
                            <div className="d-flex justify-content-between">
                              <span className="fw-semibold">
                                #{pt.signing_order} {pt.full_name}{" "}
                                {pt.designation ? `(${pt.designation})` : ""}
                              </span>
                              <span className="small text-muted">
                                Assurance L{pt.required_assurance_level}
                              </span>
                            </div>
                            <div className="small text-muted mb-1">{pt.email}</div>
                            <div className="d-flex flex-wrap gap-1">
                              {roles.map((r: string) => (
                                <span
                                  key={r}
                                  className="badge bg-primary-subtle text-primary-emphasis"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {isEditable && (
                    <form onSubmit={handleAddParticipant} className="pt-3 border-top">
                      <div className="text-uppercase text-muted fw-bold small mb-2">
                        Assign Human Actor
                      </div>
                      <div className="mb-2">
                        <select
                          className="form-select form-select-sm"
                          value={partForm.partyId}
                          onChange={(e) => setPartForm({ ...partForm, partyId: e.target.value })}
                        >
                          <option value="">Independent (e.g., External Witness / Reviewer)</option>
                          {contract.parties.map((p: any) => (
                            <option key={p.id} value={p.id}>
                              Represents: {p.legal_name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-6">
                          <input
                            required
                            className="form-control form-control-sm"
                            placeholder="Full Legal Name *"
                            value={partForm.fullName}
                            onChange={(e) =>
                              setPartForm({ ...partForm, fullName: e.target.value })
                            }
                          />
                        </div>
                        <div className="col-6">
                          <input
                            className="form-control form-control-sm"
                            placeholder="Designation (e.g. Director)"
                            value={partForm.designation}
                            onChange={(e) =>
                              setPartForm({ ...partForm, designation: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-6">
                          <input
                            required
                            type="email"
                            className="form-control form-control-sm"
                            placeholder="Email *"
                            value={partForm.email}
                            onChange={(e) => setPartForm({ ...partForm, email: e.target.value })}
                          />
                        </div>
                        <div className="col-6">
                          <input
                            className="form-control form-control-sm"
                            placeholder="Phone (for SMS OTP)"
                            value={partForm.phone}
                            onChange={(e) => setPartForm({ ...partForm, phone: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-7">
                          <label className="form-label small text-muted mb-0">Assurance Level</label>
                          <select
                            className="form-select form-select-sm"
                            value={partForm.requiredAssuranceLevel}
                            onChange={(e) =>
                              setPartForm({
                                ...partForm,
                                requiredAssuranceLevel: Number(e.target.value) as any,
                              })
                            }
                          >
                            <option value={1}>Level 1: Email Link</option>
                            <option value={2}>Level 2: Email/SMS OTP</option>
                            <option value={3}>Level 3: Auth Account + OTP</option>
                            <option value={4}>Level 4: ID Verification</option>
                            <option value={5}>Level 5: Digital Certificate</option>
                          </select>
                        </div>
                        <div className="col-5">
                          <label className="form-label small text-muted mb-0">Signing Order</label>
                          <input
                            type="number"
                            min={1}
                            className="form-control form-control-sm"
                            value={partForm.signingOrder}
                            onChange={(e) =>
                              setPartForm({ ...partForm, signingOrder: Number(e.target.value) })
                            }
                          />
                        </div>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small text-muted mb-1">
                          Roles (Select one or more)
                        </label>
                        <div className="d-flex flex-wrap gap-1">
                          {ALL_ROLES.map((role) => {
                            const checked = partForm.roles.includes(role);
                            return (
                              <button
                                type="button"
                                key={role}
                                onClick={() =>
                                  setPartForm({
                                    ...partForm,
                                    roles: checked
                                      ? partForm.roles.filter((r) => r !== role)
                                      : [...partForm.roles, role],
                                  })
                                }
                                className={`btn btn-sm ${
                                  checked ? "btn-outline-primary" : "btn-outline-secondary"
                                }`}
                                style={{ fontSize: "0.75rem", padding: "0.15rem 0.5rem" }}
                              >
                                {role}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <button type="submit" disabled={isSubmittingParticipant} className="btn btn-primary btn-sm w-100">
                        {`${isSubmittingParticipant?'Submitting...':'+ Add Participant'}`}
                      </button> 
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: DOCUMENT & PREVIEW */}
      {activeTab === "document" && (
        <div className="row g-4">
          {isEditable && (
            <div className="col-12 col-lg-4">
              <div className="card shadow-sm">
                <div className="card-header bg-primary text-white fw-semibold">
                  Attach Contract Document
                </div>
                <div className="card-body">
                  <div className="btn-group w-100 mb-3" role="group">
                    <button
                      type="button"
                      onClick={() => setDocMode("upload")}
                      className={`btn btn-sm ${
                        docMode === "upload" ? "btn-outline-primary" : "btn-outline-secondary"
                      }`} style={{fontSize:12}}
                    >
                      Upload PDF/DOCX
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocMode("template")}
                      className={`btn btn-sm ${
                        docMode === "template" ? "btn-outline-primary" : "btn-outline-secondary"
                      }`} style={{fontSize:13}}
                    >
                      From Template
                    </button>
                  </div>

                  {docMode === "upload" ? (
                    <form onSubmit={handleUploadDoc}>
                      <div className="mb-2">
                        <input
                          className="form-control form-control-sm"
                          placeholder="Document Title (optional)"
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                        />
                      </div>
                      <div className="mb-3">
                        <input
                          required
                          type="file"
                          className="form-control form-control-sm"
                          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submittingDoc || !selectedFile}
                        className="btn btn-primary btn-sm w-100"
                      >
                        {submittingDoc ? "Uploading & Processing..." : "Upload Document"}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleGenerateFromTemplate}>
                      <div className="mb-2">
                        <label className="form-label small text-muted mb-1">Choose Template</label>
                        <select
                          required
                          className="form-select form-select-sm"
                          value={selectedTemplateUuid}
                          onChange={(e) => handleSelectTemplate(e.target.value)}
                        >
                          <option value="">Select a template...</option>
                          {templates.map((t) => (
                            <option key={t.uuid} value={t.uuid}>
                              {t.name} ({t.contract_type})
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedTemplateUuid && (
                        <>
                          <div className="mb-3">
                            <label className="form-label small text-muted mb-1">
                              Document Title *
                            </label>
                            <input
                              required
                              className="form-control form-control-sm"
                              value={docTitle}
                              onChange={(e) => setDocTitle(e.target.value)}
                            />
                          </div>

                          {loadingTemplateFields ? (
                            <p className="small text-muted">Loading template fields...</p>
                          ) : activeTemplateFields.length === 0 ? (
                            <p className="small text-muted">This template requires no variables.</p>
                          ) : (
                            <div className="border-top pt-2 mb-3">
                              <div className="small fw-semibold text-muted mb-2">
                                Fill Template Details
                              </div>
                              {activeTemplateFields.map((field: any) => (
                                <div key={field.field_key} className="mb-2">
                                  {field.field_type === "boolean" ? (
                                    <div className="form-check">
                                      <input
                                        id={`tpl-field-${field.field_key}`}
                                        type="checkbox"
                                        className="form-check-input"
                                        checked={Boolean(templateValues[field.field_key])}
                                        onChange={(e) =>
                                          setTemplateValues({
                                            ...templateValues,
                                            [field.field_key]: e.target.checked,
                                          })
                                        }
                                      />
                                      <label
                                        htmlFor={`tpl-field-${field.field_key}`}
                                        className="form-check-label small"
                                      >
                                        {field.label}
                                      </label>
                                    </div>
                                  ) : (
                                    <>
                                      <label className="form-label small mb-1">
                                        {field.label} {field.is_required ? "*" : ""}
                                      </label>
                                      <input
                                        required={Boolean(field.is_required)}
                                        type={
                                          field.field_type === "number" ||
                                          field.field_type === "currency"
                                            ? "number"
                                            : field.field_type === "date"
                                            ? "date"
                                            : "text"
                                        }
                                        step={field.field_type === "currency" ? "0.01" : "any"}
                                        className="form-control form-control-sm"
                                        value={templateValues[field.field_key] ?? ""}
                                        onChange={(e) =>
                                          setTemplateValues({
                                            ...templateValues,
                                            [field.field_key]: e.target.value,
                                          })
                                        }
                                      />
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}

                      <button
                        type="submit"
                        disabled={submittingDoc || !selectedTemplateUuid}
                        className="btn btn-primary btn-sm w-100"
                      >
                        {submittingDoc ? "Generating PDF..." : "Generate PDF"}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Inline PDF Preview */}
          <div className={isEditable ? "col-12 col-lg-8" : "col-12"}>
            <div className="card shadow-sm overflow-hidden" style={{ minHeight: "560px" }}>
              {primaryDoc && primaryDoc.active_version_id ? (
                <>
                  <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center small">
                    <span className="fw-semibold">{primaryDoc.title}</span>
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-light text-dark">
                        Source: {primaryDoc.source_type}
                      </span>
                      {contract.execution_status === "draft" && (
                        <button
                          type="button"
                          onClick={() => handleFreeze(primaryDoc.uuid)}
                          className="btn btn-success btn-sm"
                          disabled={isFreezing}
                        >
                          Freeze & Proceed <i className="bi bi-arrow-right"></i>
                        </button>
                      )}
                    </div>
                  </div>
                  <iframe
                    src={contractsApi.getPdfStreamUrl(primaryDoc.uuid)}
                    className="w-100 border-0 flex-grow-1"
                    style={{ minHeight: "520px" }}
                    title="Contract PDF Preview"
                  />
                </>
              ) : (
                <div className="card-body d-flex align-items-center justify-content-center text-muted small">
                  {primaryDoc
                    ? "Document is processing. Click Refresh if it takes too long."
                    : "Upload a PDF/DOCX or generate from a template to preview it here."}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FIELD PLACEMENT & DISPATCH STUDIO */}
      {activeTab === "fields" && (
        <>
          {!primaryDoc || !primaryDoc.active_version_id ? (
            <div className="alert alert-warning">
              Attach or generate a contract document in <strong>2. Document & Preview</strong> first.
            </div>
          ) : !isFrozenOrBeyond ? (
            <div className="alert alert-info d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
              <div>
                <strong>Freeze Required:</strong> Your document is currently an editable draft.
                Freeze it into an immutable signing version before placing signature fields.
              </div>
              <button
                type="button"
                onClick={() => handleFreeze(primaryDoc.uuid)}
                className="btn btn-success btn-sm text-nowrap"
                disabled={isFreezing}
              >
                Freeze Document Now
              </button>
            </div>
          ) : contract.participants.length === 0 ? (
            <div className="alert alert-warning">
              Add at least one participant in <strong>1. Parties & Actors</strong> before placing
              signature fields.
            </div>
          ) : (
            <FieldPlacementStudio
              contractUuid={uuid}
              executionStatus={contract.execution_status}
              documentUuid={primaryDoc.uuid}
              documentVersionUuid={resolvedVersionUuid}
              pageCount={resolvedPageCount}
              participants={contract.participants}
              onDispatched={refresh}
            />
          )}
        </>
      )}

      {/* TAB 4: CRYPTOGRAPHIC AUDIT LEDGER */}
      {activeTab === "audit" && (
        <div className="card shadow-sm">
          <div className="card-header bg-primary text-white d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
            <div>
              <div className="fw-semibold">Append-Only Hash-Chained Event Ledger</div>
              <div className="small opacity-75">
                Every action is cryptographically linked to the previous event via SHA-256.
              </div>
            </div>
            <button type="button" onClick={handleVerifyChain} className="btn btn-dark btn-sm">
              Verify Hash Chain Integrity
            </button>
          </div>

          <div className="card-body">
            {chainVerification && (
              <div
                className={`alert small ${
                  chainVerification.valid ? "alert-success" : "alert-danger"
                }`}
              >
                <div className="fw-bold">
                  {chainVerification.valid
                    ? <span><i className="bi bi-check2-square"></i> Cryptographic Audit Chain Valid</span>
                    : <span><i className="bi bi-x-lg"></i>{`Integrity Verification Failed (Event #${chainVerification.brokenAtSequence})`}</span>
                    }
                </div>
                {chainVerification.reason && <div className="mt-1">{chainVerification.reason}</div>}
              </div>
            )}

            <div className="list-group list-group-flush">
              {contract.events.map((ev: any) => (
                <div key={ev.event_uuid} className="list-group-item px-0 small">
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-bold">
                      #{ev.sequence_number} · {ev.event_type}
                    </span>
                    <span className="text-muted font-monospace">
                      {String(ev.occurred_at_utc)} UTC
                    </span>
                  </div>
                  <div className="text-muted">
                    Actor: <span className="fw-semibold text-dark">{ev.actor_label}</span> (
                    {ev.actor_type})
                  </div>
                  <div
                    className="font-monospace text-muted text-truncate"
                    style={{ fontSize: "0.75rem" }}
                  >
                    Hash: {ev.event_hash}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {activeTab === "lifecyle" && (
        <ContractLifecyclePanel contract={contract} onUpdated={refresh } />
      )}
    </div>
  );
}