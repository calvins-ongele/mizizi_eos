"use client";

import React from "react";
import Link from "next/link";

export default function ContractsBusinessPage() {
  return (
    <div className="bg-whitxe text-darxk">
      {/* Navigation */}
      <nav className="navbar navbar-expand-lg navbar-light primary border-bottom sticky-top">
        <div className="container-xl py-2">
          <Link href="/" className="navbar-brand fw-bold d-flex align-items-center gap-2">
            <span className="badge bg-primary rounded-2 px-2 py-1">MC</span>
            <span>Mizizi Contract Center</span>
          </Link>
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#contractNav"
            aria-controls="contractNav"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon"></span>
          </button>
          <div className="collapse navbar-collapse" id="contractNav">
            <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-3">
              <li className="nav-item">
                <a className="nav-link" href="#how-it-works">
                  How It Works
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#features">
                  Capabilities
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#trust-security">
                  Trust &amp; Verification
                </a>
              </li>
              <li className="nav-item">
                <Link className="nav-link" href="/verify">
                  Verify a Document
                </Link>
              </li>
              <li className="nav-item">
                <Link className="btn btn-primary btn-sm px-3" href="/contract-center">
                  Open Workspace
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-5 bg-light border-bottom">
        <div className="container-xl py-lg-4">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle mb-3 px-3 py-2">
                End-to-End Agreement Lifecycle &amp; Tamper-Evident E-Signing
              </span>
              <h1 className="display-5 fw-bold lh-sm mb-3">
                Draft, Approve, Sign, and Govern Every Business Agreement in One Place
              </h1>
              <p className="lead text-muted mb-4">
                Replace scattered Word files, email attachments, and unverified PDF signatures with
                a structured contract workspace built for speed, legal clarity, and long-term
                accountability.
              </p>
              <div className="d-flex flex-wrap gap-3 mb-4">
                <Link href="/contract-center" className="btn btn-primary btn-lg px-4">
                  Launch Contract Center
                </Link>
                <Link href="/verify" className="btn btn-outline-dark btn-lg px-4">
                  Public Document Verifier
                </Link>
              </div>
              <div className="row g-3 pt-2 border-top small text-muted">
                <div className="col-4">
                  <strong className="text-dark d-block fs-6">No Signer Accounts</strong>
                  Frictionless magic-link signing
                </div>
                <div className="col-4">
                  <strong className="text-dark d-block fs-6">Tamper-Evident</strong>
                  Digital fingerprint &amp; audit trail
                </div>
                <div className="col-4">
                  <strong className="text-dark d-block fs-6">Auto-Renewals</strong>
                  Expiry alerts &amp; lifecycle tracking
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              {/* Hero Image / Dashboard Screenshot Slot */}
              <div className="card border-0 shadow-lg overflow-hidden">
                <div className="card-header bg-dark text-white py-2 px-3 d-flex align-items-center gap-2">
                  <span className="rounded-circle bg-danger d-inline-block" style={{ width: 10, height: 10 }}></span>
                  <span className="rounded-circle bg-warning d-inline-block" style={{ width: 10, height: 10 }}></span>
                  <span className="rounded-circle bg-success d-inline-block" style={{ width: 10, height: 10 }}></span>
                  <small className="text-secondary ms-2 font-monospace">
                    app / contract-center / workspace
                  </small>
                </div>
                <div
                  className="bg-secondary-subtle d-flex flex-column justify-content-center align-items-center text-center p-4"
                  style={{ minHeight: 360 }}
                >
                  {/* Replace this placeholder block with: <img src="/images/hero-dashboard.png" alt="Contract Workspace Dashboard" className="img-fluid w-100" /> */}
                  <i className="bi bi-window-desktop fs-1 text-primary mb-2"></i>
                  <h6 className="fw-bold mb-1">Hero Visual Slot (1200 × 750 px)</h6>
                  <p className="text-muted small mb-0" style={{ maxWidth: 400 }}>
                    Replace with a screenshot of your Contract Center Workspace showing the document
                    viewer, field placement pins, and signer progress tracker.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Problem & Solution Strip */}
      <section className="py-5 border-bottom">
        <div className="container-xl">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 720 }}>
            <h2 className="h3 fw-bold">Why Traditional Contract Workflows Slow Teams Down</h2>
            <p className="text-muted mb-0">
              Most organizations lose days chasing approvals, re-typing terms across documents, and
              digging through old inboxes to verify what was actually signed—or when a contract
              expires.
            </p>
          </div>

          <div className="row g-4">
            <div className="col-md-4">
              <div className="card h-100 border-0 bg-light">
                <div className="card-body p-4">
                  <div className="badge bg-danger-subtle text-danger mb-3">Before</div>
                  <h5 className="fw-bold">Fragmented Drafting &amp; Versions</h5>
                  <p className="text-muted small mb-0">
                    Agreements bounce between Word documents, PDF editors, and chat threads with no
                    single source of truth on which draft is final.
                  </p>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100 border-0 bg-light">
                <div className="card-body p-4">
                  <div className="badge bg-warning-subtle text-warning-emphasis mb-3">Risk</div>
                  <h5 className="fw-bold">Weak Proof of Authenticity</h5>
                  <p className="text-muted small mb-0">
                    Pasting a signature image onto a PDF offers little evidence of who signed it,
                    when they signed, or whether a page was edited afterward.
                  </p>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100 border-0 bg-primary-subtle">
                <div className="card-body p-4">
                  <div className="badge bg-primary mb-3">With Mizizi Contract Center</div>
                  <h5 className="fw-bold">One Connected System of Record</h5>
                  <p className="text-dark small mb-0">
                    Standardized templates, visual signature placement, verified external signing,
                    public authenticity checks, and automated renewal tracking in one workflow.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section id="how-it-works" className="py-5 bg-light border-bottom">
        <div className="container-xl">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 720 }}>
            <span className="text-uppercase small fw-bold text-primary">How It Works</span>
            <h2 className="h3 fw-bold mt-1">From First Draft to Verified Execution in Four Steps</h2>
          </div>

          <div className="row g-4">
            {[
              {
                step: "01",
                title: "Build from Smart Templates",
                desc: "Design reusable templates with logos, tables, and fill-in fields, or upload an existing PDF agreement directly.",
              },
              {
                step: "02",
                title: "Place Signature & Data Fields",
                desc: "Drag and drop signature boxes, initials, dates, and text fields onto exact positions on any page, then freeze the document.",
              },
              {
                step: "03",
                title: "Verify & Sign Externally",
                desc: "Recipients open a secure link, verify via one-time passcode (or ID check for high-value deals), and sign from any device.",
              },
              {
                step: "04",
                title: "Seal, Verify & Manage Renewals",
                desc: "Signatures are permanently flattened into the final PDF with an execution certificate, public hash proof, and expiry alerts.",
              },
            ].map((item) => (
              <div key={item.step} className="col-md-6 col-lg-3">
                <div className="card h-100 border-0 shadow-sm">
                  <div className="card-body p-4">
                    <div className="display-6 fw-bold text-primary-emphasis opacity-50 mb-2">
                      {item.step}
                    </div>
                    <h5 className="fw-bold">{item.title}</h5>
                    <p className="text-muted small mb-0">{item.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Detailed Feature Showcases with Image Slots */}
      <section id="features" className="py-5 border-bottom">
        <div className="container-xl">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 740 }}>
            <span className="text-uppercase small fw-bold text-primary">Platform Capabilities</span>
            <h2 className="h3 fw-bold mt-1">Built for Everyday Agreements and High-Value Deals</h2>
          </div>

          {/* Feature Row 1 */}
          <div className="row align-items-center g-5 mb-5">
            <div className="col-lg-6">
              <span className="badge bg-dark mb-2">Template &amp; Document Studio</span>
              <h3 className="h4 fw-bold">Visual Template Designer &amp; Precision Field Placement</h3>
              <p className="text-muted">
                Create standardized NDAs, employment letters, vendor contracts, and service
                agreements using drag-and-drop blocks—including company logos, structured pricing
                tables, and conditional clauses that appear only when relevant.
              </p>
              <ul className="list-unstyled small text-muted mb-0">
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Auto-fill client names, dates, and commercial values without manual re-typing
                </li>
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Assign specific signature, initial, and date fields to each party
                </li>
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Document freeze locks content before invitations go out so terms cannot shift
                </li>
              </ul>
            </div>
            <div className="col-lg-6">
              <div
                className="border rounded bg-light d-flex flex-column justify-content-center align-items-center text-center p-4"
                style={{ minHeight: 280 }}
              >
                {/* Replace with screenshot of FieldPlacementStudio or Template Designer */}
                <i className="bi bi-layout-text-window-reverse fs-1 text-primary mb-2"></i>
                <h6 className="fw-bold mb-1">Feature Visual 1: Template &amp; Field Studio</h6>
                <p className="text-muted small mb-0">
                  Suggested image: Screenshot of your Template Block Designer or PDF Field Placement
                  Studio.
                </p>
              </div>
            </div>
          </div>

          {/* Feature Row 2 */}
          <div className="row align-items-center g-5 mb-5 flex-lg-row-reverse">
            <div className="col-lg-6">
              <span className="badge bg-dark mb-2">External Signing &amp; High Assurance</span>
              <h3 className="h4 fw-bold">Frictionless Client Signing with Tiered Identity Assurance</h3>
              <p className="text-muted">
                Clients and partners never have to create a password or install software. Every
                signer receives a unique, time-bound signing portal tailored to the risk level of
                the agreement.
              </p>
              <ul className="list-unstyled small text-muted mb-0">
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  <strong>Standard &amp; OTP Verification:</strong> 6-digit email verification code
                  confirms signer control before signing
                </li>
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  <strong>High-Assurance ID &amp; Certificate Options:</strong> Optional identity
                  document verification and cryptographic certificate binding for high-value
                  contracts
                </li>
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  <strong>Clear Decline &amp; Void Controls:</strong> Signers can formally decline
                  with a recorded reason, and owners can revoke in-flight requests anytime
                </li>
              </ul>
            </div>
            <div className="col-lg-6">
              <div
                className="border rounded bg-light d-flex flex-column justify-content-center align-items-center text-center p-4"
                style={{ minHeight: 280 }}
              >
                {/* Replace with screenshot of /sign/[token] portal or mobile signing photo */}
                <i className="bi bi-pen fs-1 text-primary mb-2"></i>
                <h6 className="fw-bold mb-1">Feature Visual 2: External Signing Portal</h6>
                <p className="text-muted small mb-0">
                  Suggested image: Screenshot of the /sign/[token] portal showing OTP verification
                  and signature adoption.
                </p>
              </div>
            </div>
          </div>

          {/* Feature Row 3 */}
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <span className="badge bg-dark mb-2">Post-Execution Governance</span>
              <h3 className="h4 fw-bold">Automated Expiry Alerts, Renewals &amp; Audit History</h3>
              <p className="text-muted">
                Signing a contract is only the beginning. Track effective dates, expiration
                windows, auto-renewals, and early terminations from one clean lifecycle panel.
              </p>
              <ul className="list-unstyled small text-muted mb-0">
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Automatic status transitions from Active to Expiring Soon, Renewed, or Expired
                </li>
                <li className="mb-2">
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Automated email nudges for pending signers and upcoming contract renewals
                </li>
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Complete timeline of every view, passcode check, reminder, signature, and status
                  change
                </li>
              </ul>
            </div>
            <div className="col-lg-6">
              <div
                className="border rounded bg-light d-flex flex-column justify-content-center align-items-center text-center p-4"
                style={{ minHeight: 280 }}
              >
                {/* Replace with screenshot of ContractLifecyclePanel or Audit Ledger */}
                <i className="bi bi-calendar-check fs-1 text-primary mb-2"></i>
                <h6 className="fw-bold mb-1">Feature Visual 3: Lifecycle &amp; Renewal Tracking</h6>
                <p className="text-muted small mb-0">
                  Suggested image: Screenshot of the Contract Lifecycle &amp; Renewals panel or
                  Audit Trail view.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Trust & Independent Verification Banner */}
      <section id="trust-security" className="py-5 bg-dark text-white">
        <div className="container-xl">
          <div className="row align-items-center g-4">
            <div className="col-lg-8">
              <span className="badge bg-success mb-2">Independent Authenticity Proof</span>
              <h2 className="h3 fw-bold">
                Anyone Can Verify an Executed PDF in Seconds—No Account Required
              </h2>
              <p className="text-light opacity-75 mb-0">
                When a contract finishes signing, the system generates a unique digital fingerprint
                of the final PDF and attaches an Execution Certificate. Years later, any auditor,
                court, or counterparty can drop that PDF into our public verifier to confirm it is
                100% authentic and unaltered—even a single edited word or re-save is detected
                immediately.
              </p>
            </div>
            <div className="col-lg-4 text-lg-end">
              <Link href="/verify" className="btn btn-light btn-lg px-4 fw-semibold">
                Try the PDF Verifier →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-4 bg-white border-top small text-muted">
        <div className="container-xl d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <strong>Mizizi Contract Center</strong> — Digital Agreement &amp; Execution Platform
          </div>
          <div className="d-flex gap-3">
            <Link href="/contract-center" className="text-decoration-none text-muted">
              Workspace
            </Link>
            <Link href="/contract-center/templates" className="text-decoration-none text-muted">
              Templates
            </Link>
            <Link href="/verify" className="text-decoration-none text-muted">
              Verify Document
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}