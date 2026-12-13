"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { contractsApi } from "@/engine/types/contracts.client";

type BlockType = "logo" | "heading" | "paragraph" | "table" | "callout" | "conditional" | "html";

interface TemplateBlock {
  id: string;
  type: BlockType;
  // logo
  logoUrl?: string;
  logoAlt?: string;
  logoWidth?: number;
  align?: "start" | "center" | "end";
  // heading / paragraph / callout / conditional / html
  level?: "h1" | "h2" | "h3";
  text?: string;
  conditionKey?: string;
  variant?: "light" | "info" | "warning";
  // table
  headers?: string[];
  rows?: string[][];
}

interface DynamicField {
  fieldKey: string;
  label: string;
  fieldType: "text" | "number" | "date" | "currency" | "boolean";
  isRequired: boolean;
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function alignClass(align?: "start" | "center" | "end") {
  if (align === "center") return "text-center";
  if (align === "end") return "text-end";
  return "text-start";
}

function compileBlocksToHtml(blocks: TemplateBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "logo": {
          const src = (b.logoUrl || "").trim();
          const w = b.logoWidth || 160;
          const alt = escapeHtml(b.logoAlt || "Organization Logo");
          if (!src) {
            return `<div class="${alignClass(b.align)} mb-3"><span class="text-muted">[Logo: {{company_logo_url}}]</span></div>`;
          }
          return `<div class="${alignClass(b.align)} mb-3"><img src="${escapeHtml(src)}" alt="${alt}" style="max-width:${w}px;height:auto;" /></div>`;
        }
        case "heading": {
          const tag = b.level || "h2";
          return `<${tag} class="${alignClass(b.align)} fw-bold mt-3 mb-2">${b.text || ""}</${tag}>`;
        }
        case "paragraph": {
          return `<p class="${alignClass(b.align)} mb-3">${b.text || ""}</p>`;
        }
        case "callout": {
          const bg =
            b.variant === "warning"
              ? "#fffbeb;border-left:4px solid #d97706"
              : b.variant === "info"
                ? "#eff6ff;border-left:4px solid #2563eb"
                : "#f8fafc;border-left:4px solid #64748b";
          return `<div style="background:${bg};padding:12px 14px;margin:12px 0;border-radius:4px;">${b.text || ""}</div>`;
        }
        case "conditional": {
          const cond = (b.conditionKey || "condition_key").trim();
          return `{{#if ${cond}}}\n<div class="mb-3">${b.text || ""}</div>\n{{/if}}`;
        }
        case "table": {
          const headers = b.headers || ["Clause", "Details"];
          const rows = b.rows || [["", ""]];
          const thHtml = headers
            .map(
              (h) =>
                `<th style="border:1px solid #cbd5e1;padding:8px;background:#f1f5f9;text-align:left;">${h}</th>`
            )
            .join("");
          const trHtml = rows
            .map(
              (r) =>
                `<tr>${r
                  .map(
                    (cell) =>
                      `<td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;">${cell}</td>`
                  )
                  .join("")}</tr>`
            )
            .join("\n");
          return `<table style="width:100%;border-collapse:collapse;margin:14px 0;">\n<thead><tr>${thHtml}</tr></thead>\n<tbody>\n${trHtml}\n</tbody>\n</table>`;
        }
        case "html":
        default:
          return b.text || "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

function makeDefaultBlock(type: BlockType): TemplateBlock {
  switch (type) {
    case "logo":
      return { id: uid(), type: "logo", logoUrl: "", logoAlt: "Company Logo", logoWidth: 160, align: "start" };
    case "heading":
      return { id: uid(), type: "heading", level: "h2", text: "Section Heading", align: "start" };
    case "paragraph":
      return { id: uid(), type: "paragraph", text: "Enter agreement clause with {{variable_name}}.", align: "start" };
    case "callout":
      return { id: uid(), type: "callout", variant: "info", text: "<strong>Key Notice:</strong> Add important terms here." };
    case "conditional":
      return { id: uid(), type: "conditional", conditionKey: "probation_period", text: "Probation period: {{probation_period}} months." };
    case "table":
      return {
        id: uid(),
        type: "table",
        headers: ["Term / Item", "Specification"],
        rows: [
          ["Effective Date", "{{effective_date}}"],
          ["Compensation", "{{compensation_amount}}"],
        ],
      };
    case "html":
    default:
      return { id: uid(), type: "html", text: "<div>Custom HTML snippet</div>" };
  }
}

const PALETTE_ITEMS: { type: BlockType; label: string; icon: string }[] = [
  { type: "logo", label: "Logo / Image", icon: "bi-image" },
  { type: "heading", label: "Heading", icon: "bi-type-h2" },
  { type: "paragraph", label: "Paragraph", icon: "bi-text-paragraph" },
  { type: "table", label: "Table", icon: "bi-table" },
  { type: "callout", label: "Callout Box", icon: "bi-info-square" },
  { type: "conditional", label: "{{#if}} Block", icon: "bi-braces" },
  { type: "html", label: "Raw HTML", icon: "bi-code-slash" },
];

export default function ContractTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [contractType, setContractType] = useState("Employment Agreement");

  const [blocks, setBlocks] = useState<TemplateBlock[]>([
    { id: uid(), type: "logo", logoUrl: "", logoAlt: "Company Logo", logoWidth: 150, align: "start" },
    { id: uid(), type: "heading", level: "h1", text: "Employment Agreement", align: "start" },
    {
      id: uid(),
      type: "paragraph",
      text: "This agreement is between <strong>{{company_name}}</strong> and <strong>{{employee_name}}</strong>.",
      align: "start",
    },
    {
      id: uid(),
      type: "conditional",
      conditionKey: "probation_period",
      text: "Probation period: {{probation_period}} months.",
    },
  ]);

  const [manualHtmlMode, setManualHtmlMode] = useState(false);
  const [rawHtmlOverride, setRawHtmlOverride] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const [draggedPaletteType, setDraggedPaletteType] = useState<BlockType | null>(null);
  const [draggedBlockIndex, setDraggedBlockIndex] = useState<number | null>(null);

  const [fields, setFields] = useState<DynamicField[]>([
    { fieldKey: "company_name", label: "Company Name", fieldType: "text", isRequired: true },
    { fieldKey: "employee_name", label: "Employee Full Name", fieldType: "text", isRequired: true },
    { fieldKey: "probation_period", label: "Probation Period (Months)", fieldType: "number", isRequired: false },
  ]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const compiledHtml = useMemo(() => compileBlocksToHtml(blocks), [blocks]);
  const effectiveHtmlBody = manualHtmlMode ? rawHtmlOverride : compiledHtml;

  const load = async () => {
    const data = await contractsApi.listTemplates();
    setTemplates(data);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleManualHtml = () => {
    if (!manualHtmlMode) {
      setRawHtmlOverride(compiledHtml);
      setManualHtmlMode(true);
    } else {
      setManualHtmlMode(false);
    }
  };

  const addBlock = (type: BlockType, index?: number) => {
    const nextBlock = makeDefaultBlock(type);
    setBlocks((prev) => {
      if (typeof index === "number" && index >= 0 && index <= prev.length) {
        const copy = [...prev];
        copy.splice(index, 0, nextBlock);
        return copy;
      }
      return [...prev, nextBlock];
    });
  };

  const updateBlock = (id: string, patch: Partial<TemplateBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const moveBlock = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0) return;
    setBlocks((prev) => {
      if (fromIdx < 0 || fromIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      const boundedTo = Math.min(toIdx, copy.length);
      copy.splice(boundedTo, 0, moved);
      return copy;
    });
  };

  const handleDropOnBlock = (targetIdx: number) => {
    if (draggedPaletteType) {
      addBlock(draggedPaletteType, targetIdx);
      setDraggedPaletteType(null);
      return;
    }
    if (draggedBlockIndex !== null) {
      moveBlock(draggedBlockIndex, targetIdx);
      setDraggedBlockIndex(null);
    }
  };

  const handleDropOnCanvasEnd = () => {
    if (draggedPaletteType) {
      addBlock(draggedPaletteType);
      setDraggedPaletteType(null);
      return;
    }
    if (draggedBlockIndex !== null) {
      moveBlock(draggedBlockIndex, blocks.length - 1);
      setDraggedBlockIndex(null);
    }
  };

  const handleLogoFileChange = (blockId: string, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateBlock(blockId, { logoUrl: reader.result, logoAlt: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const insertVariableIntoBlock = (blockId: string, currentText: string, varKey: string) => {
    const token = `{{${varKey}}}`;
    const next = currentText ? `${currentText} ${token}` : token;
    updateBlock(blockId, { text: next });
  };

  const syncVariablesFromHtml = () => {
    const matches = Array.from(effectiveHtmlBody.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)).map(
      (m) => m[1]
    );
    const existing = new Set(fields.map((f) => f.fieldKey.trim()));
    const added: DynamicField[] = [];
    for (const key of matches) {
      if (!existing.has(key)) {
        existing.add(key);
        added.push({
          fieldKey: key,
          label: key
            .split("_")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" "),
          fieldType: "text",
          isRequired: true,
        });
      }
    }
    if (added.length > 0) {
      setFields((prev) => [...prev, ...added]);
      setMessage(`Added ${added.length} detected variable(s): ${added.map((a) => a.fieldKey).join(", ")}`);
    } else {
      setMessage("All {{variables}} in the template are already listed.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await contractsApi.createTemplate({
        name,
        contractType,
        htmlBody: effectiveHtmlBody,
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
      <div className="pb-3 mb-4 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <Link href="/contract-center" className="text-decoration-none text-muted small">
            <i className="bi bi-arrow-left"></i> Back to Contract Center
          </Link>
          <h1 className="h3 fw-bold mt-1 mb-0">Contract Templates</h1>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => setShowPreview((p) => !p)}
          >
            <i className="bi bi-eye me-1"></i>
            {showPreview ? "Hide Preview" : "Preview Rendered HTML"}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${manualHtmlMode ? "btn-warning" : "btn-outline-primary"}`}
            onClick={toggleManualHtml}
          >
            <i className="bi bi-code-slash me-1"></i>
            {manualHtmlMode ? "Manual HTML Active (Lock)" : "Edit Raw HTML"}
          </button>
        </div>
      </div>

      {message && <div className="alert alert-info">{message}</div>}

      {showPreview && (
        <div className="card shadow-sm mb-4 border-primary">
          <div className="card-header  fw-semibold d-flex justify-content-between align-items-center">
            <span>Live Compiled Output Preview</span>
            <span className="badge bg-secondary">htmlBody</span>
          </div>
          <div className="card-body bg-whixte">
            <div dangerouslySetInnerHTML={{ __html: effectiveHtmlBody }} />
          </div>
        </div>
      )}

      <div className="row g-4">
        {/* Visual Builder & Form */}
        <div className="col-12 col-lg-8">
          <div className="card shadow-sm">
            <div className="card-header bg-primary text-white fw-semibold">
              Create New Template (Visual Block Designer)
            </div>
            <div className="card-body">
              <form onSubmit={handleSave}>
                <div className="row g-2 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Template Name</label>
                    <input
                      required
                      className="form-control form-control-sm"
                      placeholder="Template Name (e.g. Standard NDA)"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Contract Type</label>
                    <input
                      required
                      className="form-control form-control-sm"
                      placeholder="Contract Type"
                      value={contractType}
                      onChange={(e) => setContractType(e.target.value)}
                    />
                  </div>
                </div>

                {manualHtmlMode ? (
                  <div className="mb-3">
                    <label className="form-label small text-muted">
                      Raw HTML Body (Supports {"{{variable}}"} &amp; {"{{#if condition}}...{{/if}}"})
                    </label>
                    <textarea
                      rows={10}
                      required
                      className="form-control form-control-sm font-monospace"
                      value={rawHtmlOverride}
                      onChange={(e) => setRawHtmlOverride(e.target.value)}
                    />
                  </div>
                ) : (
                  <>
                    {/* Drag & Click Block Palette */}
                    <div className="mb-3">
                      <div className="small fw-semibold text-muted mb-2">
                        Drag blocks into the canvas or click to append:
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        {PALETTE_ITEMS.map((item) => (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={() => setDraggedPaletteType(item.type)}
                            onDragEnd={() => setDraggedPaletteType(null)}
                            onClick={() => addBlock(item.type)}
                            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                            style={{ cursor: "grab" }}
                          >
                            <i className={`bi ${item.icon}`}></i>
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Canvas */}
                    <div
                      className="border rounded p-3  mb-3"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleDropOnCanvasEnd}
                    >
                      {blocks.length === 0 ? (
                        <div className="text-center text-muted py-4 small">
                          Drop a block here or click a block button above to start designing.
                        </div>
                      ) : (
                        blocks.map((block, idx) => (
                          <div
                            key={block.id}
                            draggable
                            onDragStart={() => setDraggedBlockIndex(idx)}
                            onDragEnd={() => setDraggedBlockIndex(null)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.stopPropagation();
                              handleDropOnBlock(idx);
                            }}
                            className="card mb-3 border shadow-2xs bg-whitxe"
                          >
                            <div className="card-header bg-whitxe py-2 px-3 d-flex justify-content-between align-items-center">
                              <div className="d-flex align-items-center gap-2">
                                <span
                                  className="text-muted"
                                  style={{ cursor: "grab" }}
                                  title="Drag to reorder"
                                >
                                  <i className="bi bi-grip-vertical"></i>
                                </span>
                                <span className="badge bg-secondary text-uppercase">{block.type}</span>
                                <span className="small text-muted">#{idx + 1}</span>
                              </div>

                              <div className="btn-group btn-group-sm">
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary"
                                  disabled={idx === 0}
                                  onClick={() => moveBlock(idx, idx - 1)}
                                  title="Move up"
                                >
                                  <i className="bi bi-chevron-up"></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary"
                                  disabled={idx === blocks.length - 1}
                                  onClick={() => moveBlock(idx, idx + 1)}
                                  title="Move down"
                                >
                                  <i className="bi bi-chevron-down"></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger"
                                  onClick={() => removeBlock(block.id)}
                                  title="Remove block"
                                >
                                  <i className="bi bi-trash"></i>
                                </button>
                              </div>
                            </div>

                            <div className="card-body p-3">
                              {block.type === "logo" && (
                                <div className="row g-2 align-items-end">
                                  <div className="col-md-6">
                                    <label className="form-label small mb-1">Logo URL or {"{{variable}}"}</label>
                                    <input
                                      type="text"
                                      className="form-control form-control-sm font-monospace"
                                      placeholder="https://.../logo.png or {{company_logo_url}}"
                                      value={block.logoUrl || ""}
                                      onChange={(e) => updateBlock(block.id, { logoUrl: e.target.value })}
                                    />
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label small mb-1">Max Width (px)</label>
                                    <input
                                      type="number"
                                      min={40}
                                      max={600}
                                      className="form-control form-control-sm"
                                      value={block.logoWidth || 160}
                                      onChange={(e) =>
                                        updateBlock(block.id, { logoWidth: Number(e.target.value) || 160 })
                                      }
                                    />
                                  </div>
                                  <div className="col-md-3">
                                    <label className="form-label small mb-1">Alignment</label>
                                    <select
                                      className="form-select form-select-sm"
                                      value={block.align || "start"}
                                      onChange={(e) => updateBlock(block.id, { align: e.target.value as any })}
                                    >
                                      <option value="start">Left</option>
                                      <option value="center">Center</option>
                                      <option value="end">Right</option>
                                    </select>
                                  </div>
                                  <div className="col-12 mt-2">
                                    <label className="form-label small mb-1">Or Upload Logo Image</label>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="form-control form-control-sm"
                                      onChange={(e) => handleLogoFileChange(block.id, e.target.files?.[0])}
                                    />
                                  </div>
                                </div>
                              )}

                              {block.type === "heading" && (
                                <div className="row g-2">
                                  <div className="col-sm-3">
                                    <select
                                      className="form-select form-select-sm"
                                      value={block.level || "h2"}
                                      onChange={(e) => updateBlock(block.id, { level: e.target.value as any })}
                                    >
                                      <option value="h1">Heading 1 (H1)</option>
                                      <option value="h2">Heading 2 (H2)</option>
                                      <option value="h3">Heading 3 (H3)</option>
                                    </select>
                                  </div>
                                  <div className="col-sm-9">
                                    <input
                                      type="text"
                                      className="form-control form-control-sm"
                                      value={block.text || ""}
                                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                                    />
                                  </div>
                                </div>
                              )}

                              {(block.type === "paragraph" ||
                                block.type === "callout" ||
                                block.type === "conditional" ||
                                block.type === "html") && (
                                <>
                                  {block.type === "conditional" && (
                                    <div className="mb-2">
                                      <label className="form-label small mb-1">Condition Variable Key</label>
                                      <input
                                        type="text"
                                        className="form-control form-control-sm font-monospace"
                                        placeholder="e.g. probation_period"
                                        value={block.conditionKey || ""}
                                        onChange={(e) =>
                                          updateBlock(block.id, { conditionKey: e.target.value })
                                        }
                                      />
                                    </div>
                                  )}
                                  {block.type === "callout" && (
                                    <div className="mb-2">
                                      <label className="form-label small mb-1">Callout Style</label>
                                      <select
                                        className="form-select form-select-sm w-auto"
                                        value={block.variant || "info"}
                                        onChange={(e) =>
                                          updateBlock(block.id, { variant: e.target.value as any })
                                        }
                                      >
                                        <option value="info">Info (Blue)</option>
                                        <option value="warning">Warning (Amber)</option>
                                        <option value="light">Neutral (Slate)</option>
                                      </select>
                                    </div>
                                  )}
                                  <textarea
                                    rows={block.type === "html" ? 5 : 3}
                                    className="form-control form-control-sm font-monospace"
                                    value={block.text || ""}
                                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                                  />
                                  {fields.filter((f) => f.fieldKey.trim()).length > 0 && (
                                    <div className="d-flex flex-wrap align-items-center gap-1 mt-2">
                                      <span className="small text-muted me-1">Insert variable:</span>
                                      {fields
                                        .filter((f) => f.fieldKey.trim())
                                        .map((f) => (
                                          <button
                                            key={f.fieldKey}
                                            type="button"
                                            className="btn btn-outline-primary btn-sm py-0 px-2 font-monospace"
                                            style={{ fontSize: "0.75rem" }}
                                            onClick={() =>
                                              insertVariableIntoBlock(block.id, block.text || "", f.fieldKey.trim())
                                            }
                                          >
                                            {`{{${f.fieldKey.trim()}}}`}
                                          </button>
                                        ))}
                                    </div>
                                  )}
                                </>
                              )}

                              {block.type === "table" && (
                                <div>
                                  <div className="d-flex gap-2 mb-2">
                                    <button
                                      type="button"
                                      className="btn btn-outline-secondary btn-sm"
                                      onClick={() => {
                                        const nextHeaders = [...(block.headers || ["Col"]), `Column ${(block.headers?.length || 0) + 1}`];
                                        const nextRows = (block.rows || []).map((r) => [...r, ""]);
                                        updateBlock(block.id, { headers: nextHeaders, rows: nextRows });
                                      }}
                                    >
                                      + Column
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline-secondary btn-sm"
                                      onClick={() => {
                                        const colCount = block.headers?.length || 2;
                                        const nextRows = [...(block.rows || []), Array(colCount).fill("")];
                                        updateBlock(block.id, { rows: nextRows });
                                      }}
                                    >
                                      + Row
                                    </button>
                                  </div>

                                  <div className="table-responsive">
                                    <table className="table table-bordered table-sm mb-0">
                                      <thead>
                                        <tr>
                                          {(block.headers || []).map((h, cIdx) => (
                                            <th key={cIdx}>
                                              <input
                                                type="text"
                                                className="form-control form-control-sm fw-semibold"
                                                value={h}
                                                onChange={(e) => {
                                                  const nextHeaders = [...(block.headers || [])];
                                                  nextHeaders[cIdx] = e.target.value;
                                                  updateBlock(block.id, { headers: nextHeaders });
                                                }}
                                              />
                                            </th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {(block.rows || []).map((row, rIdx) => (
                                          <tr key={rIdx}>
                                            {row.map((cell, cIdx) => (
                                              <td key={cIdx}>
                                                <input
                                                  type="text"
                                                  className="form-control form-control-sm"
                                                  value={cell}
                                                  onChange={(e) => {
                                                    const nextRows = (block.rows || []).map((r) => [...r]);
                                                    nextRows[rIdx][cIdx] = e.target.value;
                                                    updateBlock(block.id, { rows: nextRows });
                                                  }}
                                                />
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}

                {/* Dynamic Variables */}
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small fw-semibold text-muted">Dynamic Variables</span>
                    <div className="d-flex gap-3">
                      <button
                        type="button"
                        onClick={syncVariablesFromHtml}
                        className="btn btn-link btn-sm text-decoration-none p-0"
                      >
                        Detect from HTML
                      </button>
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
                  </div>

                  {fields.map((f, i) => (
                    <div key={i} className="row g-2 mb-2 align-items-center">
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
                      <div className="col-4">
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
                      <div className="col-1 text-end">
                        <button
                          type="button"
                          className="btn btn-link btn-sm text-danger p-0"
                          onClick={() => setFields(fields.filter((_, idx) => idx !== i))}
                          title="Remove variable"
                        >
                          <i className="bi bi-x-lg"></i>
                        </button>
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
        <div className="col-12 col-lg-4">
          <div className="card shadow-sm">
            <div className="card-header bg-primary text-white fw-semibold">
              Saved Organization Templates
            </div>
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