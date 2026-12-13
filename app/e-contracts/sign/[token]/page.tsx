"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

export default function ExternalSigningPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // OTP state
  const [otpRequested, setOtpRequested] = useState<boolean>(false);
  const [debugOtp, setDebugOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState<string>("");
  const [otpBusy, setOtpBusy] = useState<boolean>(false);

  // Signature & custom field inputs
  const [signingMethod, setSigningMethod] = useState<"typed" | "drawn">("typed");
  const [typedSignature, setTypedSignature] = useState<string>("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completedBanner, setCompletedBanner] = useState<{ contractCompleted: boolean; referenceNumber: string;} | null>(null);
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declining, setDeclining] = useState(false);

  const [docType, setDocType] = useState<"national_id" | "passport" | "drivers_license">("national_id");
  const [docNumber, setDocNumber] = useState("");
  const [verifyingKyc, setVerifyingKyc] = useState(false);
  const [kycAlert, setKycAlert] = useState<{ type: "success" | "danger"; msg: string } | null>(null);

  const assuranceLevel: string = session?.assuranceLevel || session?.contract?.assuranceLevel || "otp";
  const needsKyc = assuranceLevel === "kyc_id" || assuranceLevel === "kyc_and_pki";
  const needsCert = assuranceLevel === "pki_certificate" || assuranceLevel === "kyc_and_pki";
  const kycStatus: string = session?.kycStatus || (needsKyc ? "pending" : "not_required");
  const isKycSatisfied = !needsKyc || kycStatus === "verified";

  // HTML5 Canvas signature pad refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const hasDrawnRef = useRef<boolean>(false);

  async function handleVerifyKyc(e: React.FormEvent) {
  e.preventDefault();
  setKycAlert(null);
  setVerifyingKyc(true);
  try {
    const res = await fetch(`/api/contracts/sign/${token}/kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentType: docType,
        documentNumber: docNumber.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || json.message || "Identity verification failed");

    setKycAlert({
      type: "success",
      msg: `Identity verified (Ref: ${json.data?.kycReference || "Verified"}). You may now proceed to sign.`,
    });
    await fetchSession();
  } catch (err: any) {
    setKycAlert({ type: "danger", msg: err.message });
  } finally {
    setVerifyingKyc(false);
  }
}

  async function fetchSession() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/contracts/sign/${token}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Invalid or expired signing invitation");

      setSession(json.data);
      if (json.data?.participant?.fullName && !typedSignature) {
        setTypedSignature(json.data.participant.fullName);
      }

      const methods: string[] = json.data?.participant?.allowedSigningMethods || ["typed", "drawn"];
      if (!methods.includes("typed") && methods.includes("drawn")) {
        setSigningMethod("drawn");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleRequestOtp() {
    setOtpBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/contracts/sign/${token}/otp`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Failed to send OTP");

      setOtpRequested(true);
      if (json.data?.debugOtp) {
        setDebugOtp(json.data.debugOtp);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  }
  async function handleDeclineSubmit(e: React.FormEvent) {
  e.preventDefault();
  setError(null);
  setDeclining(true);
  try {
    const res = await fetch(`/api/contracts/sign/${token}/decline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: declineReason }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || json.message || "Failed to decline");
    await fetchSession();
  } catch (err: any) {
    setError(err.message);
  } finally {
    setDeclining(false);
  }
}

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setOtpBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/contracts/sign/${token}/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otpCode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Invalid OTP code");

      await fetchSession();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  }

  // Canvas drawing handlers
  function getCanvasCoords(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    isDrawingRef.current = true;
    hasDrawnRef.current = true;
    const { x, y } = getCanvasCoords(e);
    ctx.strokeStyle = "#0f235c";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function moveDraw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function endDraw() {
    isDrawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  }

  async function handleSubmitSignature(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let signaturePayload = "";
    if (signingMethod === "drawn") {
      if (!canvasRef.current || !hasDrawnRef.current) {
        setError("Please draw your signature inside the pad before submitting.");
        return;
      }
      signaturePayload = canvasRef.current.toDataURL("image/png");
    } else {
      if (!typedSignature.trim()) {
        setError("Please type your full legal signature.");
        return;
      }
      signaturePayload = typedSignature.trim();
    }

    const formattedFieldValues = Object.entries(fieldValues).map(([fieldUuid, value]) => ({
      fieldUuid,
      value,
    }));

    setSubmitting(true);
    try {
      const res = await fetch(`/api/contracts/sign/${token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signingMethod,
          signaturePayload,
          typedFont: signingMethod === "typed" ? "TimesRomanBoldItalic" : undefined,
          consentAccepted: true,
          fieldValues: formattedFieldValues,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || json.message || "Failed to submit signature");

      setCompletedBanner({
        contractCompleted: Boolean(json.data?.contractCompleted),
        referenceNumber: json.data?.referenceNumber || session.contract.referenceNumber,
      });
      await fetchSession();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-dark mb-3" />
        <p className="text-muted">Verifying cryptographic signing session...</p>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="container py-5" style={{ maxWidth: 620 }}>
        <div className="alert alert-danger shadow-sm">
          <h5 className="alert-heading fw-bold">Signing Link Unavailable</h5>
          <p className="mb-0">{error}</p>
        </div>
      </div>
    );
  }

  const isAlreadySigned = session?.status === "signed" || session?.contract?.executionStatus === "completed";
  const inputFields = (session?.fields || []).filter((f: any) =>
    ["text", "checkbox"].includes(f.field_type)
  );
  const allowedMethods: string[] = session?.participant?.allowedSigningMethods || ["typed", "drawn"];

  return (
    <div className="min-vh-100 bg-d pb-5">
      {/* Top Bar */}
      <nav className="navbar navbar-dark bg-primary shadow-sm mb-4">
        <div className="container">
          <span className="navbar-brand fw-bold">
            Secure Contract Execution Portal
          </span>
          <span className="badge bg-secondary font-monospace">
            {session?.contract?.referenceNumber}
          </span>
        </div>
      </nav>

      <div className="container">
        {error && (
          <div className="alert alert-danger py-2 small" role="alert">
            {error}
          </div>
        )}

        {completedBanner && (
          <div className="alert alert-success shadow-sm">
            <h5 className="alert-heading fw-bold mb-1">Signature Recorded Successfully</h5>
            <p className="mb-2 small">
              {completedBanner.contractCompleted
                ? "All required signatories have signed. The final PDF has been flattened with an appended Certificate of Execution."
                : "Your signature has been cryptographically recorded. Waiting on remaining signatories to complete execution."}
            </p>
            <a
              href={`/api/contracts/sign/${token}/stream`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm btn-success"
            >
              Download Current PDF Copy
            </a>
          </div>
        )}

        {/* Header Summary Card */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h4 className="fw-bold mb-1">{session?.contract?.title}</h4>
              <div className="text-muted small">
                Signatory: <strong>{session?.participant?.fullName}</strong> ({session?.participant?.email})
                {session?.participant?.designation ? ` • ${session.participant.designation}` : ""}
              </div>
            </div>
            <div className="text-end">
              <span className="badge bg-dark me-2">Signing Order #{session?.participant?.signingOrder}</span>
              <span className="badge bg-info text-dark">
                Assurance Level L{session?.participant?.assuranceLevel}
              </span>
            </div>
          </div>
        </div>

        {/* Sequential Signing Guard */}
        {session?.waitingOnPriorSigners ? (
          <div className="card border-0 shadow-sm">
            <div className="card-body p-4 text-center">
              <h5 className="fw-bold mb-2">Awaiting Prior Signatories</h5>
              <p className="text-muted mb-3">
                This agreement uses sequential signing order. You will be able to sign as soon as the following earlier participant(s) complete their signature:
              </p>
              <ul className="list-inline mb-0">
                {session.priorPendingSigners.map((p: any, i: number) => (
                  <li key={i} className="list-inline-item badge bg-warning text-dark fs-6">
                    #{p.signing_order} {p.full_name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : session?.otpRequired && !isAlreadySigned ? (
          /* OTP Assurance Gate (Level >= 2) */
          <div className="card border-0 shadow-sm mx-auto" style={{ maxWidth: 520 }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-2">Identity Verification Required</h5>
              <p className="text-muted small">
                This contract requires two-step OTP verification before viewing or signing. Send a 6-digit code to{" "}
                <strong>{session.participant.email}</strong>.
              </p>

              {!otpRequested ? (
                <button
                  type="button"
                  className="btn btn-outline-primary w-100"
                  onClick={handleRequestOtp}
                  disabled={otpBusy}
                >
                  {otpBusy ? "Sending Code..." : "Send 6-Digit Verification Code"}
                </button>
              ) : (
                <form onSubmit={handleVerifyOtp}>
                  {debugOtp && (
                    <div className="alert alert-info py-2 small font-monospace">
                      Dev Preview OTP: <strong>{debugOtp}</strong>
                    </div>
                  )}
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Enter 6-Digit Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      className="form-control form-control-lg text-center font-monospace"
                      placeholder="000000"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      required
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-outline-success flex-grow-1" disabled={otpBusy || otpCode.length !== 6}>
                      {otpBusy ? "Verifying..." : "Verify & Unlock Document"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={handleRequestOtp}
                      disabled={otpBusy}
                    >
                      Resend
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* Main Document Viewer + Signature Execution Panel */
          <div className="row g-4">
            <div className="col-lg-7">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-header bg-primary py-2 d-flex justify-content-between align-items-center">
                  <span className="small fw-bold">
                    {session?.document?.document_title || "Contract Document"}
                  </span>
                  <span className="badge bg-light text-dark border font-monospace" style={{ fontSize: "0.7rem" }}>
                    SHA-256: {session?.document?.sha256_hash?.slice(0, 16)}...
                  </span>
                </div>
                <div className="card-body p-0" style={{ minHeight: 680 }}>
                  <iframe
                    src={`/api/contracts/sign/${token}/stream`}
                    title="Contract PDF Preview"
                    className="w-100 h-100 border-0"
                    style={{ minHeight: 680 }}
                  />
                </div>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="card border-0 shadow-sm">
                <div className="card-header bg-primary py-3">
                  <h6 className="mb-0 fw-bold">
                    {isAlreadySigned ? "Execution Status" : "Complete & Execute Signature"}
                  </h6>
                </div>
                <div className="card-body">
                  {isAlreadySigned ? (
                    <div>
                      <div className="alert alert-success small">
                        This session has been signed. Download your copy below to view the flattened signatures and Certificate of Execution.
                      </div>
                      <a
                        href={`/api/contracts/sign/${token}/stream`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-success w-100"
                      >
                        Download Executed PDF
                      </a>
                    </div>
                  ) : (
                    <>
                    <form onSubmit={handleSubmitSignature}>
                      {/* Custom Text / Checkbox Fields Assigned to This Signer */}
                      {inputFields.length > 0 && (
                        <div className="mb-3">
                          <label className="form-label small fw-bold">Required Document Fields</label>
                          {inputFields.map((f: any) => (
                            <div key={f.uuid} className="mb-2">
                              {f.field_type === "checkbox" ? (
                                <div className="form-check">
                                  <input
                                    type="checkbox"
                                    className="form-check-input"
                                    id={`fld-${f.uuid}`}
                                    required={Number(f.is_required) === 1}
                                    checked={fieldValues[f.uuid] === "true"}
                                    onChange={(e) =>
                                      setFieldValues((prev) => ({
                                        ...prev,
                                        [f.uuid]: e.target.checked ? "true" : "false",
                                      }))
                                    }
                                  />
                                  <label className="form-check-label small" htmlFor={`fld-${f.uuid}`}>
                                    {f.label || "Confirm clause"} (Page {f.page_number})
                                  </label>
                                </div>
                              ) : (
                                <>
                                  <label className="form-label small text-muted mb-1">
                                    {f.label || "Text Input"} (Page {f.page_number})
                                  </label>
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    required={Number(f.is_required) === 1}
                                    value={fieldValues[f.uuid] || ""}
                                    onChange={(e) =>
                                      setFieldValues((prev) => ({
                                        ...prev,
                                        [f.uuid]: e.target.value,
                                      }))
                                    }
                                  />
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Signing Method Switcher */}
                      <label className="form-label small fw-bold">Signature Style</label>
                      <div className="btn-group w-100 mb-3" role="group">
                        {allowedMethods.includes("typed") && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              signingMethod === "typed" ? "btn-outline-primary" : "btn-outline-secondary"
                            }`}
                            onClick={() => setSigningMethod("typed")}
                          >
                            Type Signature
                          </button>
                        )}
                        {allowedMethods.includes("drawn") && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              signingMethod === "drawn" ? "btn-outline-primary" : "btn-outline-secondary"
                            }`}
                            onClick={() => setSigningMethod("drawn")}
                          >
                            Draw Signature
                          </button>
                        )}
                      </div>

                      {signingMethod === "typed" ? (
                        <div className="mb-3">
                          <input
                            type="text"
                            className="form-control mb-2"
                            placeholder="Type your full legal name"
                            value={typedSignature}
                            onChange={(e) => setTypedSignature(e.target.value)}
                            required
                          />
                          <div
                            className="border rounded bg-light p-3 text-center"
                            style={{
                              fontFamily: "Georgia, 'Times New Roman', serif",
                              fontStyle: "italic",
                              fontWeight: "bold",
                              fontSize: "1.6rem",
                              color: "#0f235c",
                            }}
                          >
                            {typedSignature || "Your Signature Preview"}
                          </div>
                        </div>
                      ) : (
                        <div className="mb-3">
                          <div className="border rounded bg-light overflow-hidden">
                            <canvas
                              ref={canvasRef}
                              width={420}
                              height={140}
                              className="w-100 d-block"
                              style={{ touchAction: "none", cursor: "crosshair" }}
                              onMouseDown={startDraw}
                              onMouseMove={moveDraw}
                              onMouseUp={endDraw}
                              onMouseLeave={endDraw}
                              onTouchStart={startDraw}
                              onTouchMove={moveDraw}
                              onTouchEnd={endDraw}
                            />
                          </div>
                          <div className="d-flex justify-content-between align-items-center mt-1">
                            <small className="text-muted">Sign inside the box above</small>
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 text-decoration-none"
                              onClick={clearCanvas}
                            >
                              Clear Pad
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Legal E-Sign Disclosure */}
                      <div className="form-check bg-x border rounded p-3 ps-5 mb-3 small">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="esign-consent"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          required
                        />
                        <label className="form-check-label" htmlFor="esign-consent">
                          I agree to be legally bound by this document and my electronic signature, and confirm that my IP address, timestamp, and document hash will be recorded in the Certificate of Execution.
                        </label>
                      </div>


                      {needsCert && (
  <div className="alert alert-info py-2 px-3 small mb-3">
    <strong>Level 5 Digital Certificate Enabled:</strong> Upon completion, a cryptographic signing
    certificate record will be bound to this document's SHA-256 fingerprint.
  </div>
)}

{needsKyc && (
  <div className="card border-warning mb-3">
    <div className="card-header bg-warning-subtle py-2 d-flex justify-content-between align-items-center">
      <span className="small fw-bold text-dark">Level 4 Identity Verification (KYC)</span>
      <span
        className={`badge ${
          kycStatus === "verified"
            ? "bg-success"
            : kycStatus === "failed"
              ? "bg-danger"
              : "bg-warning text-dark"
        }`}
      >
        {kycStatus.toUpperCase()}
      </span>
    </div>

    <div className="card-body p-3">
      {kycAlert && (
        <div className={`alert alert-${kycAlert.type} py-2 small mb-2`}>{kycAlert.msg}</div>
      )}

      {kycStatus === "verified" ? (
        <div className="small text-success fw-semibold">
          <i className="bi bi-check2-square"></i> Identity verified{" "}
          {session?.kycReference ? (
            <span className="font-monospace text-muted">({session.kycReference})</span>
          ) : null}
        </div>
      ) : (
        <form onSubmit={(e) => {return false;}}>
          <div className="mb-2">
            <label className="form-label small fw-semibold mb-1">ID Document Type</label>
            <select
              className="form-select form-select-sm"
              value={docType}
              onChange={(e) => setDocType(e.target.value as any)}
            >
              <option value="national_id">National ID</option>
              <option value="passport">Passport</option>
              <option value="drivers_license">Driver&apos;s License</option>
            </select>
          </div>

          <div className="mb-2">
            <label className="form-label small fw-semibold mb-1">Document / ID Number</label>
            <input
              type="text"
              required
              minLength={4}
              className="form-control form-control-sm font-monospace"
              placeholder="Enter ID or Passport number"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
            />
          </div>

          <button
            type="button" onClick={(e)=>{handleVerifyKyc(e)}}
            className="btn btn-warning btn-sm w-100 fw-semibold"
            disabled={verifyingKyc || docNumber.trim().length < 4}
          >
            {verifyingKyc ? "Verifying Identity..." : "Verify Identity (KYC)"}
          </button>
        </form>
      )}
    </div>
  </div>
)}

 
                      <button
                        type="submit"
                        className="btn btn-primary w-100 py-2 fw-semibold"
                        disabled={!isKycSatisfied || submitting || !consentAccepted}
                        
                      >
                        {!isKycSatisfied
                          ? "Complete KYC Verification to Sign"
                          : submitting
                            ? "Submitting Signature..."
                            : "Adopt & Sign Document"}
                      </button>

                    </form>

                    <hr className="my-3" />
{!showDeclineBox ? (
  <button
    type="button"
    className="btn btn-outline-danger btn-sm w-100"
    onClick={() => setShowDeclineBox(true)}
  >
    Decline to Sign
  </button>
) : (
  <form onSubmit={handleDeclineSubmit} className="border border-danger rounded p-3 bg-danger-subtle">
    <label className="form-label small fw-bold text-danger">
      Reason for Declining (Recorded in Audit Trail) *
    </label>
    <textarea
      rows={3}
      required
      minLength={5}
      className="form-control form-control-sm mb-2"
      placeholder="Specify clause concerns or reason for declining..."
      value={declineReason}
      onChange={(e) => setDeclineReason(e.target.value)}
    />
    <div className="d-flex gap-2">
      <button type="submit" className="btn btn-danger btn-sm flex-grow-1" disabled={declining}>
        {declining ? "Recording Decline..." : "Confirm Decline"}
      </button>
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm"
        onClick={() => setShowDeclineBox(false)}
      >
        Cancel
      </button>
    </div>
  </form>
)}

                    </>
                    
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}