"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { contractsApi } from "@/engine/types/contracts.client";

export default function ContractTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [contractType, setContractType] = useState("Employment Agreement");
  const [htmlBody, setHtmlBody] = useState(
    `<h1>Employment Agreement</h1>\n<p>This agreement is between <strong>{{company_name}}</strong> and <strong>{{employee_name}}</strong>.</p>\n{{#if probation_period}}\n<p>Probation period: {{probation_period}} months.</p>\n{{/if}}`
  );
  const [fields, setFields] = useState([
    { fieldKey: "company_name", label: "Company Name", fieldType: "text" as const, isRequired: true },
    { fieldKey: "employee_name", label: "Employee Full Name", fieldType: "text" as const, isRequired: true },
    { fieldKey: "probation_period", label: "Probation Period (Months)", fieldType: "number" as const, isRequired: false },
  ]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const data = await contractsApi.listTemplates();
    setTemplates(data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await contractsApi.createTemplate({
        name,
        contractType,
        htmlBody,
        fields: fields.map((f, idx) => ({ ...f, sortOrder: idx })),
      });
      setName("");
      setMessage("Template saved successfully.");
      load();
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container-xl py-4">
      <div className="pb-3 mb-4 border-bottom">
        <Link href="/contract-center" className="text-decoration-none text-muted small">
          <i className="bi bi-arrow-left" ></i> Back to Contract Center
        </Link>
        <h1 className="h3 fw-bold mt-1 mb-0">Contract Templates</h1>
      </div>

      {message && <div className="alert alert-info">{message}</div>}

      <div className="row g-4">
        {/* Create Template Form */}
        <div className="col-12 col-lg-7">
          <div className="card shadow-sm">
            <div className="card-header bg-primary fw-semibold">Create New Template</div>
            <div className="card-body">
              <form onSubmit={handleSave}>
                <div className="row g-2 mb-3">
                  <div className="col-md-6">
                    <input
                      required
                      className="form-control form-control-sm"
                      placeholder="Template Name (e.g. Standard NDA)"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <input
                      required
                      className="form-control form-control-sm"
                      placeholder="Contract Type"
                      value={contractType}
                      onChange={(e) => setContractType(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted">
                    HTML Body (Supports {"{{variable}}"} & {"{{#if condition}}...{{/if}}"})
                  </label>
                  <textarea
                    rows={8}
                    required
                    className="form-control form-control-sm font-monospace"
                    value={htmlBody}
                    onChange={(e) => setHtmlBody(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small fw-semibold text-muted">Dynamic Variables</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFields([
                          ...fields,
                          { fieldKey: "", label: "", fieldType: "text", isRequired: true },
                        ])
                      }
                      className="btn btn-link btn-sm text-decoration-none p-0"
                    >
                      + Add Variable
                    </button>
                  </div>
                  {fields.map((f, i) => (
                    <div key={i} className="row g-2 mb-2">
                      <div className="col-4">
                        <input
                          required
                          className="form-control form-control-sm font-monospace"
                          placeholder="key_name"
                          value={f.fieldKey}
                          onChange={(e) => {
                            const next = [...fields];
                            next[i].fieldKey = e.target.value;
                            setFields(next);
                          }}
                        />
                      </div>
                      <div className="col-5">
                        <input
                          required
                          className="form-control form-control-sm"
                          placeholder="Field Label"
                          value={f.label}
                          onChange={(e) => {
                            const next = [...fields];
                            next[i].label = e.target.value;
                            setFields(next);
                          }}
                        />
                      </div>
                      <div className="col-3">
                        <select
                          className="form-select form-select-sm"
                          value={f.fieldType}
                          onChange={(e) => {
                            const next = [...fields];
                            next[i].fieldType = e.target.value as any;
                            setFields(next);
                          }}
                        >
                          <option value="text">Text</option>
                          <option value="number">Number</option>
                          <option value="date">Date</option>
                          <option value="currency">Currency</option>
                          <option value="boolean">Boolean</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <button type="submit" disabled={saving} className="btn btn-primary btn-sm w-100">
                  {saving ? "Saving..." : "Save Template"}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Saved Templates */}
        <div className="col-12 col-lg-5">
          <div className="card shadow-sm">
            <div className="card-header bg-primary fw-semibold">Saved Organization Templates</div>
            <div className="card-body">
              {templates.length === 0 ? (
                <p className="text-muted small mb-0">No templates created yet.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {templates.map((t) => (
                    <li key={t.uuid} className="list-group-item px-0">
                      <div className="fw-semibold">{t.name}</div>
                      <div className="small text-muted">
                        {t.contract_type} · UUID: <span className="font-monospace">{t.uuid}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}