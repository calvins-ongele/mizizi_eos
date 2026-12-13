"use client";

import React, { useEffect, useRef, useState } from "react";

export interface PlacedFieldDraft {
  tempId: string;
  participantId: number;
  fieldType: "signature" | "initials" | "date_signed" | "text" | "checkbox";
  label: string;
  pageNumber: number;
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
  isRequired: boolean;
}

interface ParticipantItem {
  id: number;
  uuid: string;
  full_name: string;
  email: string;
  signing_order: number;
}

interface Props {
  contractUuid: string;
  executionStatus: string;
  documentUuid: string;
  documentVersionUuid: string;
  pageCount: number;
  participants: ParticipantItem[];
  onDispatched?: () => void;
}

const PARTICIPANT_COLORS = [
  { bg: "rgba(13, 110, 253, 0.16)", border: "#0d6efd", badge: "bg-primary" },
  { bg: "rgba(25, 135, 84, 0.16)", border: "#198754", badge: "bg-success" },
  { bg: "rgba(214, 51, 132, 0.16)", border: "#d63384", badge: "bg-danger" },
  { bg: "rgba(253, 126, 20, 0.18)", border: "#fd7e14", badge: "bg-warning text-dark" },
];

const DEFAULT_DIMENSIONS: Record<
  PlacedFieldDraft["fieldType"],
  { w: number; h: number; label: string }
> = {
  signature: { w: 0.24, h: 0.065, label: "Signature" },
  initials: { w: 0.11, h: 0.055, label: "Initials" },
  date_signed: { w: 0.16, h: 0.035, label: "Date Signed" },
  text: { w: 0.24, h: 0.038, label: "Full Name / Title" },
  checkbox: { w: 0.035, h: 0.028, label: "Agree" },
};

export default function FieldPlacementStudio({
  contractUuid,
  executionStatus,
  documentUuid,
  documentVersionUuid,
  pageCount,
  participants,
  onDispatched,
}: Props) {
  const [selectedParticipantId, setSelectedParticipantId] = useState<number>(
    participants[0]?.id || 0
  );
  const [selectedFieldType, setSelectedFieldType] =
    useState<PlacedFieldDraft["fieldType"]>("signature");
  const [activePage, setActivePage] = useState<number>(1);
  const [fields, setFields] = useState<PlacedFieldDraft[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [dispatching, setDispatching] = useState<boolean>(false);
  const [expiresInDays, setExpiresInDays] = useState<number>(14);
  const [customMessage, setCustomMessage] = useState<string>("");
  const [invitations, setInvitations] = useState<
    Array<{ fullName: string; email: string; signingOrder: number; signingUrl: string }>
  >([]);
  const [alert, setAlert] = useState<{ type: "success" | "danger"; msg: string } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const isEditable = ["draft", "ready"].includes(executionStatus);

  useEffect(() => {
    if (!selectedParticipantId && participants.length > 0) {
      setSelectedParticipantId(participants[0].id);
    }
  }, [participants, selectedParticipantId]);

  useEffect(() => {
    let active = true;
    async function loadExistingFields() {
      setLoading(true);
      try {
        const res = await fetch(`/api/contracts/${contractUuid}/fields`);
        const json = await res.json();
        if (active && res.ok && Array.isArray(json.data)) {
          setFields(
            json.data.map((f: any) => ({
              tempId: f.uuid,
              participantId: Number(f.participant_id),
              fieldType: f.field_type,
              label: f.label || DEFAULT_DIMENSIONS[f.field_type as PlacedFieldDraft["fieldType"]]?.label || "",
              pageNumber: Number(f.page_number),
              xNorm: Number(f.x_norm),
              yNorm: Number(f.y_norm),
              widthNorm: Number(f.width_norm),
              heightNorm: Number(f.height_norm),
              isRequired: Number(f.is_required) === 1,
            }))
          );
        }
      } catch {
        // Ignore initial load error
      } finally {
        if (active) setLoading(false);
      }
    }
    loadExistingFields();
    return () => {
      active = false;
    };
  }, [contractUuid]);

  function getParticipantStyle(participantId: number) {
    const idx = participants.findIndex((p) => Number(p.id) === Number(participantId));
    return PARTICIPANT_COLORS[(idx >= 0 ? idx : 0) % PARTICIPANT_COLORS.length];
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!isEditable || !stageRef.current || !selectedParticipantId) return;

    const rect = stageRef.current.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    const dims = DEFAULT_DIMENSIONS[selectedFieldType];
    const xNorm = Math.max(0, Math.min(1 - dims.w, Number((clickX - dims.w / 2).toFixed(4))));
    const yNorm = Math.max(0, Math.min(1 - dims.h, Number((clickY - dims.h / 2).toFixed(4))));

    setFields((prev) => [
      ...prev,
      {
        tempId: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        participantId: Number(selectedParticipantId),
        fieldType: selectedFieldType,
        label: dims.label,
        pageNumber: activePage,
        xNorm,
        yNorm,
        widthNorm: dims.w,
        heightNorm: dims.h,
        isRequired: true,
      },
    ]);
  }

  function removeField(tempId: string) {
    setFields((prev) => prev.filter((f) => f.tempId !== tempId));
  }

  async function handleSaveFields() {
    if (fields.length === 0) {
      setAlert({ type: "danger", msg: "Click on the document canvas to place at least one field." });
      return;
    }

    setSaving(true);
    setAlert(null);
    try {
      const res = await fetch(`/api/contracts/${contractUuid}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentVersionUuid,
          fields: fields.map((f) => ({
            participantId: Number(f.participantId),
            fieldType: f.fieldType,
            label: f.label || undefined,
            pageNumber: Number(f.pageNumber),
            xNorm: Number(f.xNorm),
            yNorm: Number(f.yNorm),
            widthNorm: Number(f.widthNorm),
            heightNorm: Number(f.heightNorm),
            isRequired: Boolean(f.isRequired),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Failed to save fields");

      setAlert({
        type: "success",
        msg: `Saved ${json.data?.savedCount ?? fields.length} normalized field(s) to the signing version.`,
      });
    } catch (err: any) {
      setAlert({ type: "danger", msg: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDispatch() {
    setDispatching(true);
    setAlert(null);
    try {
      // Save latest field positions first if editable
      if (isEditable && fields.length > 0) {
        const saveRes = await fetch(`/api/contracts/${contractUuid}/fields`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documentVersionUuid,
            fields: fields.map((f) => ({
              participantId: Number(f.participantId),
              fieldType: f.fieldType,
              label: f.label || undefined,
              pageNumber: Number(f.pageNumber),
              xNorm: Number(f.xNorm),
              yNorm: Number(f.yNorm),
              widthNorm: Number(f.widthNorm),
              heightNorm: Number(f.heightNorm),
              isRequired: Boolean(f.isRequired),
            })),
          }),
        });
        const saveJson = await saveRes.json();
        if (!saveRes.ok) throw new Error(saveJson.error || saveJson.message || "Failed to save fields before dispatch");
      }

      const res = await fetch(`/api/contracts/${contractUuid}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expiresInDays: Number(expiresInDays),
          customMessage: customMessage.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Dispatch failed");

      setInvitations(json.data?.invitations || []);
      setAlert({
        type: "success",
        msg: `Contract dispatched to ${json.data?.invitations?.length || 0} signatory(ies)!`,
      });
      onDispatched?.();
    } catch (err: any) {
      setAlert({ type: "danger", msg: err.message });
    } finally {
      setDispatching(false);
    }
  }

  const pageFields = fields.filter((f) => f.pageNumber === activePage);
 

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-primary py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h6 className="mb-0 fw-bold">Signature Field Placement & Dispatch Studio</h6>
          <small className="text-muted">
            Select a recipient and field tool, then click anywhere on the page overlay to position fields.
          </small>
        </div>
        <div className="d-flex gap-2">
          {isEditable && (
            <>
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={handleSaveFields}
                disabled={saving || fields.length === 0}
              >
                {saving ? "Saving..." : `Save Fields (${fields.length})`}
              </button>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={handleDispatch}
                disabled={dispatching || fields.length === 0 || executionStatus !== "ready"}
                title={
                  executionStatus !== "ready"
                    ? "Freeze the document in Step 2 before dispatching"
                    : "Send tokenized signing links"
                }
              >
                {dispatching ? "Dispatching..." : "Dispatch for Signing"}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card-body">
        {alert && (
          <div className={`alert alert-${alert.type} py-2 small`} role="alert">
            {alert.msg}
          </div>
        )}

        {executionStatus !== "ready" && executionStatus !== "sent" && executionStatus !== 'completed' && (
          <div className="alert alert-warning py-2 small">
            Freeze the document version in <strong>Document & Preview</strong> first before dispatching for signatures.
          </div>
        )}
        {  executionStatus === 'completed' && (
          <div className="alert alert-success py-2 small">
            This document has been marked fully completed and ready.
          </div>
        )}

        {invitations.length > 0 && (
          <div className="alert alert-success">
            <div className="fw-bold mb-2">Generated Signing Links (Ready to Share or Test)</div>
            <div className="table-responsive">
              <table className="table table-sm table-bordered bg-white mb-0 align-middle small">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Recipient</th>
                    <th>Signing Portal URL</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv, idx) => (
                    <tr key={idx}>
                      <td>#{inv.signingOrder}</td>
                      <td>
                        <div className="fw-semibold">{inv.fullName}</div>
                        <div className="text-muted">{inv.email}</div>
                      </td>
                      <td>
                        <div className="d-flex gap-2 align-items-center">
                          <input
                            type="text"
                            readOnly
                            className="form-control form-control-sm font-monospace"
                            value={inv.signingUrl}
                          />
                          <a
                            href={inv.signingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-primary text-nowrap"
                          >
                            Open Portal
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="row g-3">
          {/* Left Palette & Placed Fields List */}
          <div className="col-lg-4">
            <div className="border rounded p-3   mb-3">
              <label className="form-label small fw-bold">1. Assign To Participant</label>
              <select
                className="form-select form-select-sm mb-3"
                value={selectedParticipantId}
                onChange={(e) => setSelectedParticipantId(Number(e.target.value))}
                disabled={!isEditable}
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.signing_order} — {p.full_name} ({p.email})
                  </option>
                ))}
              </select>

              <label className="form-label small fw-bold">2. Field Tool</label>
              <div className="d-grid gap-1 mb-3">
                {(
                  [
                    ["signature", "Signature Box"],
                    ["initials", "Initials Box"],
                    ["date_signed", "Auto Date Signed"],
                    ["text", "Text Input"],
                    ["checkbox", "Consent Checkbox"],
                  ] as const
                ).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    disabled={!isEditable}
                    className={`btn btn-sm text-start ${
                      selectedFieldType === type ? "btn-outline-primary" : "btn-outline-secondary  "
                    }`}
                    onClick={() => setSelectedFieldType(type)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="form-label small fw-bold">3. Target Page</label>
              <div className="input-group input-group-sm mb-3">
                <span className="input-group-text">Page</span>
                <select
                  className="form-select"
                  value={activePage}
                  onChange={(e) => setActivePage(Number(e.target.value))}
                >
                  {Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1).map((pg) => (
                    <option key={pg} value={pg}>
                      {pg} of {Math.max(1, pageCount)}
                    </option>
                  ))}
                </select>
              </div>

              {isEditable && (
                <>
                  <hr />
                  <label className="form-label small fw-bold">Dispatch Settings</label>
                  <div className="mb-2">
                    <label className="form-label small text-muted mb-1">Link Expiry (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      className="form-control form-control-sm"
                      value={expiresInDays}
                      onChange={(e) => setExpiresInDays(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="form-label small text-muted mb-1">Optional Note to Signers</label>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm"
                      placeholder="Please review and sign at your earliest convenience."
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Placed Fields Inventory */}
            <div className="border rounded p-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="small fw-bold">Placed Fields ({fields.length})</span>
                {loading && <span className="spinner-border spinner-border-sm text-secondary" />}
              </div>
              {fields.length === 0 ? (
                <p className="text-muted small mb-0">No fields placed yet.</p>
              ) : (
                <div className="list-group list-group-flush small" style={{ maxHeight: 280, overflowY: "auto" }}>
                  {fields.map((f) => {
                    const p = participants.find((item) => Number(item.id) === Number(f.participantId));
                    const style = getParticipantStyle(f.participantId);
                    return (
                      <div
                        key={f.tempId}
                        className="list-group-item px-0 py-2 d-flex justify-content-between align-items-center"
                      >
                        <div>
                          <span className={`badge ${style.badge} me-1`}>P{f.pageNumber}</span>
                          <strong className="text-capitalize">{f.fieldType.replace("_", " ")}</strong>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {p?.full_name || `Participant #${f.participantId}`} • ({(f.xNorm * 100).toFixed(0)}%,{" "}
                            {(f.yNorm * 100).toFixed(0)}%)
                          </div>
                        </div>
                        {isEditable && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger py-0 px-2"
                            onClick={() => removeField(f.tempId)}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Interactive A4 Aspect Canvas */}
          {/* Right Interactive A4 Aspect Canvas */}
<div className="col-lg-8">
  {/* Page Navigation Toolbar */}
  <div className="d-flex justify-content-between align-items-center bg-primary border rounded px-3 py-2 mb-2">
    <button
      type="button"
      className="btn btn-sm btn-outline-dark"
      disabled={activePage <= 1}
      onClick={() => setActivePage((p) => Math.max(1, p - 1))}
    >
      <i className="bi bi-arrow-left" ></i> Previous Page
    </button>
    <span className="small fw-semibold">
      Page {activePage} of {Math.max(1, pageCount)}
    </span>
    <button
      type="button"
      className="btn btn-sm btn-outline-dark"
      disabled={activePage >= pageCount}
      onClick={() => setActivePage((p) => Math.min(pageCount, p + 1))}
    >
      Next Page <i className="bi bi-arrow-right" ></i>
    </button>
  </div>

  <div className="bg-secondary-subtle p-3 rounded d-flex justify-content-center">
    <div
      ref={stageRef}
      onClick={handleCanvasClick}
      className="position-relative bg-white shadow border"
      style={{
        width: "100%",
        maxWidth: 620,
        aspectRatio: "1 / 1.4142", // Matches A4 aspect ratio
        cursor: isEditable ? "crosshair" : "default",
        overflow: "hidden",
      }}
    >
      {/* Single-page PDF render for exact normalized coordinate placement */}
      <iframe
        key={`${documentUuid}-page-${activePage}`}
        src={`/api/contracts/documents/${documentUuid}/stream?page=${activePage}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
        title={`PDF Coordinate Stage Page ${activePage}`}
        className="w-100 h-100 border-0"
        style={{ pointerEvents: "none" }}
      />

      {/* Click-capture & normalized field overlay */}
      <div className="position-absolute top-0 start-0 w-100 h-100">
        {pageFields.map((f) => {
          const p = participants.find((item) => Number(item.id) === Number(f.participantId));
          const style = getParticipantStyle(f.participantId);
          return (
            <div
              key={f.tempId}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "absolute",
                left: `${f.xNorm * 100}%`,
                top: `${f.yNorm * 100}%`,
                width: `${f.widthNorm * 100}%`,
                height: `${f.heightNorm * 100}%`,
                backgroundColor: style.bg,
                border: `2px dashed ${style.border}`,
                borderRadius: 4,
                fontSize: "0.7rem",
                padding: "2px 4px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <div className="fw-bold text-truncate" style={{ color: style.border }}>
                {f.fieldType.replace("_", " ").toUpperCase()}
              </div>
              <div className="text-dark text-truncate" style={{ fontSize: "0.62rem" }}>
                {p?.full_name}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
</div>

        </div>
      </div>
    </div>
  );
}
/*
{
    "documentVersionUuid": "1979897c-5594-453e-b061-e746ed433ba8",
    "fields": [
        {
            "participantId": 5,
            "fieldType": "signature",
            "label": "Signature",
            "pageNumber": 1,
            "xNorm": 0.6578,
            "yNorm": 0.881,
            "widthNorm": 0.24,
            "heightNorm": 0.065,
            "isRequired": true
        },
        {
            "participantId": 5,
            "fieldType": "signature",
            "label": "Signature",
            "pageNumber": 2,
            "xNorm": 0.76,
            "yNorm": 0.9071,
            "widthNorm": 0.24,
            "heightNorm": 0.065,
            "isRequired": true
        },
        {
            "participantId": 5,
            "fieldType": "signature",
            "label": "Signature",
            "pageNumber": 12,
            "xNorm": 0.76,
            "yNorm": 0.8864,
            "widthNorm": 0.24,
            "heightNorm": 0.065,
            "isRequired": true
        },
        {
            "participantId": 5,
            "fieldType": "signature",
            "label": "Signature",
            "pageNumber": 11,
            "xNorm": 0.7555,
            "yNorm": 0.8962,
            "widthNorm": 0.24,
            "heightNorm": 0.065,
            "isRequired": true
        }
    ]
}
*/