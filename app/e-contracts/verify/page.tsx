"use client";

import React, { useState } from "react";

async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function PublicContractVerifyPage() {
  const [hashInput, setHashInput] = useState("");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [hashingFile, setHashingFile] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  async function runVerification(targetHash: string) {
    setVerifying(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `/api/contracts/verify?hash=${encodeURIComponent(targetHash.trim().toLowerCase())}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Verification request failed");
      setResult(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setHashingFile(true);
    setError(null);
    setResult(null);

    try {
      const digest = await computeFileSha256(file);
      setHashInput(digest);
      await runVerification(digest);
    } catch (err: any) {
      setError(err.message || "Could not compute file hash");
    } finally {
      setHashingFile(false);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runVerification(hashInput);
  }

  return (
    <div className="min-vh-100 pb-5">
      <nav className="navbar navbar-dark bg-primary shadow-sm mb-4">
        <div className="container">
          <span className="navbar-brand fw-bold">Independent Document Integrity Verifier</span>
          <span className="badge bg-secondary">SHA-256 Proof</span>
        </div>
      </nav>

      <div className="container" style={{ maxWidth: 780 }}>
        <div className="card border-1 shadow-sm mb-4">
          <div className="card-body p-4">
            <h1 className="h4 fw-bold mb-1">Verify Executed Contract PDF</h1>
            <p className="text-muted small mb-4">
              Select a PDF file to compute its SHA-256 fingerprint locally in your browser, or paste
              a SHA-256 hash directly to verify authenticity against the execution ledger. Your file
              is hashed locally and is not uploaded.
            </p>

            <div className="mb-3">
              <label className="form-label small fw-bold">1. Select PDF File </label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="form-control"
                onChange={handleFileChange}
                disabled={hashingFile || verifying}
              />
              {hashingFile && (
                <div className="form-text text-primary">
                  Computing SHA-256 digest for {selectedFileName}...
                </div>
              )}
              {!hashingFile && selectedFileName && (
                <div className="form-text">Selected file: {selectedFileName}</div>
              )}
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="mb-3">
                <label className="form-label small fw-bold">2. SHA-256 Digest (64-char Hex)</label>
                <input
                  type="text"
                  className="form-control font-monospace"
                  placeholder="e.g. a4407c9b27e0e7693139d67497834447f15f39c5f9a61d28d540d09ebbc7f464"
                  value={hashInput}
                  onChange={(e) => setHashInput(e.target.value)}
                  required
                />
              </div>

              <div className="d-flex justify-content-end">
                    <button
                        type="submit"
                        className="btn btn-primary  mt-3"
                        disabled={verifying || hashingFile || !hashInput.trim()}
                    >
                        {verifying ? "Verifying Hash..." : "Verify Document Hash"}
                    </button>
              </div>
            </form>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger shadow-sm" role="alert">
            {error}
          </div>
        )}

        {result && !result.matched && (
          <div className="card border-danger shadow-sm">
            <div className="card-body p-4">
              <h5 className="fw-bold text-danger mb-1"><i className="bi bi-x-lg"></i> No Matching Record Found</h5>
              <p className="text-muted small mb-2">
                This SHA-256 fingerprint does not match any recorded document version in the ledger.
                Even a single-character edit or re-save in a PDF editor changes the hash completely.
              </p>
              <div className="font-monospace small text-break p-2 rounded border">
                {result.sha256Hash}
              </div>
            </div>
          </div>
        )}

        {result && result.matched && (
          <div className="card border-0 shadow-sm">
            <div
              className={`card-header fw-bold text-white ${
                result.isFinalExecutedVersion ? "bg-success" : "bg-primary"
              }`}
            >
              {result.isFinalExecutedVersion
                ? (<span><i className="bi bi-check2-square"></i> Authentic Final Executed Document</span>)
                : <span><i className="bi bi-check2-square"></i> Matched Document Record (Stage: ${result.versionStage})</span>}
            </div>
            <div className="card-body p-4">
              <div className="row g-3 small">
                <div className="col-sm-6">
                  <div className="text-muted">Contract Title</div>
                  <div className="fw-semibold">{result.contract?.title}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Reference Number</div>
                  <div className="fw-semibold font-monospace">{result.contract?.referenceNumber}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Execution Status</div>
                  <div>
                    <span className="badge bg-dark text-uppercase">
                      {result.contract?.executionStatus}
                    </span>
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Audit Chain Integrity</div>
                  <div>
                    {result.auditChainValid === true ? (
                      <span className="badge bg-success-subtle text-success-emphasis">
                        Chain Verified
                      </span>
                    ) : result.auditChainValid === false ? (
                      <span className="badge bg-danger-subtle text-danger-emphasis">
                        Chain Mismatch
                      </span>
                    ) : (
                      <span className="badge bg-secondary-subtle text-secondary-emphasis">
                        Not Checked
                      </span>
                    )}
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Document & Version</div>
                  <div className="fw-semibold">
                    {result.document?.title} (v{result.document?.versionNumber})
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Completed Timestamp (UTC)</div>
                  <div className="font-monospace">
                    {result.contract?.completedAtUtc || "In Progress / Not Completed"}
                  </div>
                </div>
                <div className="col-12">
                  <div className="text-muted mb-1">Verified SHA-256 Hash</div>
                  <div className="font-monospace  p-2 rounded border text-break">
                    {result.sha256Hash}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}