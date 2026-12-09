'use client';

import React, { useState } from 'react';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";

interface EmailItem {
  id: string;
  initials: string;
  sender: string;
  email: string;
  subject: string;
  snippet: string;
  starred: boolean;
  dots: string[];
  hasAttachment?: boolean;
}

const EMAILS: EmailItem[] = [
  {
    id: 'e1',
    initials: 'SJ',
    sender: 'Sarah Johnson',
    email: 'sarah@acmecorp.com',
    subject: 'Q4 Product Roadmap Review',
    snippet: 'Hi team, I wanted to share the updated product roadmap fo...',
    starred: true,
    dots: ['#3b82f6', '#ef4444'],
    hasAttachment: true,
  },
  {
    id: 'e2',
    initials: 'MC',
    sender: 'Marcus Chen',
    email: 'marcus@acmecorp.com',
    subject: 'Re: Design System Updates',
    snippet: 'The new components are ready for review. I have attached t...',
    starred: false,
    dots: ['#3b82f6'],
  },
  {
    id: 'e3',
    initials: 'ER',
    sender: 'Emily Rodriguez',
    email: 'emily@billing.io',
    subject: 'Invoice #INV-2024-0892',
    snippet: 'Please find attached your invoice for the services rendered i...',
    starred: true,
    dots: ['#f59e0b'],
    hasAttachment: true,
  },
  {
    id: 'e4',
    initials: 'DK',
    sender: 'David Kim',
    email: 'david@partner.co',
    subject: 'Partnership Opportunity Discussion',
    snippet: 'I hope this email finds you well. I wanted to reach out regar...',
    starred: false,
    dots: ['#3b82f6'],
  },
  {
    id: 'e5',
    initials: 'N',
    sender: 'Newsletter',
    email: 'digest@techweekly.io',
    subject: 'This Week in Tech: AI Breakthroughs',
    snippet: 'Your weekly roundup of the latest technology news and inn...',
    starred: false,
    dots: ['#22c55e'],
  },
  {
    id: 'e6',
    initials: 'AT',
    sender: 'Alex Thompson',
    email: 'alex@acmecorp.com',
    subject: 'Team Offsite Planning - Action Required',
    snippet: 'Hi everyone, we are planning the annual team offsite for Feb...',
    starred: false,
    dots: ['#3b82f6'],
  },
];

export default function MailPage() {
  const [selectedId, setSelectedId] = useState('e1');

  return (
    <div className="container-fluid min-vh-100 px-0">
      <div className="row g-0 min-vh-100">
        {/* Pane 1: Mailboxes & Labels */}
        <div className="col-12 col-lg-2 border-end border-subtle p-3">
          <button className="btn btn-lime w-100 py-2 mb-4">
            <i className="bi bi-plus-lg me-2" />
            Compose
          </button>

          <ul className="nav flex-column gap-1 mb-4">
            {[
              { label: 'Inbox', icon: 'bi-inbox', count: 12, active: true },
              { label: 'Starred', icon: 'bi-star', count: 3 },
              { label: 'Send', icon: 'bi-send' },
              { label: 'Drafts', icon: 'bi-file-earmark', count: 2 },
              { label: 'Spam', icon: 'bi-exclamation-circle', count: 5 },
              { label: 'Trash', icon: 'bi-trash' },
              { label: 'Archive', icon: 'bi-archive' },
            ].map((item) => (
              <li key={item.label}>
                <button
                  className={`btn w-100 d-flex justify-content-between align-items-center px-3 py-2 border-0 small ${
                    item.active ? 'bg-lime-soft text-lime fw-semibold' : 'text-muted-slate'
                  }`}
                  style={{ borderRadius: '0.6rem' }}
                >
                  <span>
                    <i className={`bi ${item.icon} me-2`} />
                    {item.label}
                  </span>
                  {item.count && <span>{item.count}</span>}
                </button>
              </li>
            ))}
          </ul>

          <div className="text-muted-slate fw-bold mb-2 px-2" style={{ fontSize: '0.7rem' }}>
            LABELS
          </div>
          <ul className="nav flex-column gap-1 px-2">
            {[
              { label: 'Work', color: '#3b82f6' },
              { label: 'Personal', color: '#22c55e' },
              { label: 'Finance', color: '#f59e0b' },
              { label: 'Important', color: '#ef4444' },
            ].map((lbl) => (
              <li key={lbl.label} className="d-flex align-items-center gap-2 py-1 small text-muted-slate">
                <span
                  className="rounded-circle d-inline-block"
                  style={{ width: 8, height: 8, backgroundColor: lbl.color }}
                />
                <span>{lbl.label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Pane 2: Thread List */}
        <div className="col-12 col-lg-4 border-end border-subtle">
          <div className="p-3 border-bottom border-subtle d-flex gap-2">
            <div className="position-relative flex-grow-1">
              <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate" />
              <input
                type="text"
                placeholder="Search emails..."
                className="form-control search-input-dark ps-5 py-2 small"
              />
            </div>
            <button className="btn btn-dark-outline px-3">
              <i className="bi bi-arrow-clockwise" />
            </button>
          </div>

          <div>
            {EMAILS.map((mail) => (
              <div
                key={mail.id}
                onClick={() => setSelectedId(mail.id)}
                className={`p-3 border-bottom border-subtle d-flex gap-3 ${
                  selectedId === mail.id ? 'bg-panel' : ''
                }`}
                style={{ cursor: 'pointer' }}
              >
                <div className="d-flex align-items-start gap-2 pt-1">
                  <input type="checkbox" className="form-check-input bg-transparent border-lime-subtle mt-1" />
                  <i
                    className={`bi ${
                      mail.starred ? 'bi-star-fill text-warning' : 'bi-star text-muted-slate'
                    } small`}
                  />
                </div>

                <div
                  className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-lime bg-lime-soft flex-shrink-0"
                  style={{ width: 38, height: 38, fontSize: '0.8rem' }}
                >
                  {mail.initials}
                </div>

                <div className="min-w-0 flex-grow-1">
                  <div className="fw-semibold small overflow-hidden">{mail.sender}</div>
                  <div className="fw-bold small text-truncat-wrap">{mail.subject}</div>
                  <div className="text-muted-slate small text-truncate-wrap mb-1  " style={{width:"120px;overflow:hidden !important;"}}>
                    {mail.snippet}
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    {mail.dots.map((dot, idx) => (
                      <span
                        key={idx}
                        className="rounded-circle d-inline-block"
                        style={{ width: 7, height: 7, backgroundColor: dot }}
                      />
                    ))}
                    {mail.hasAttachment && (
                      <i className="bi bi-paperclip text-muted-slate small" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pane 3: Reading View */}
        <div className="col-12 col-lg-6 p-4 d-flex flex-column">
          {/* Action Toolbar */}
          <div className="d-flex justify-content-end gap-3 pb-3 mb-4 border-bottom border-subtle text-muted-slate">
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-reply" /></button>
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-reply-all" /></button>
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-forward" /></button>
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-archive" /></button>
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-trash" /></button>
            <button className="btn btn-link p-0 text-muted-slate"><i className="bi bi-three-dots" /></button>
          </div>

          <h1 className="h4 fw-bold mb-3">Q4 Product Roadmap Review</h1>

          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-3">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-lime bg-lime-soft"
                style={{ width: 42, height: 42 }}
              >
                SJ
              </div>
              <div>
                <div className="small fw-bold">
                  Sarah Johnson{' '}
                  <span className="text-muted-slate fw-normal">&lt;sarah@acmecorp.com&gt;</span>
                </div>
                <div className="text-muted-slate" style={{ fontSize: '0.78rem' }}>
                  to you@limedock.com &nbsp; <i className="bi bi-clock me-1" /> Wed, Dec 2, 7:24 PM
                </div>
              </div>
            </div>
            <i className="bi bi-star-fill text-warning" />
          </div>

          {/* Labels */}
          <div className="d-flex align-items-center gap-2 pb-4 mb-4 border-bottom border-subtle">
            <i className="bi bi-tag text-muted-slate small" />
            <span className="badge rounded-pill bg-panel border border-subtle text-light fw-normal px-2 py-1">
              <span className="rounded-circle d-inline-block me-1" style={{ width: 6, height: 6, backgroundColor: '#3b82f6' }} />
              Work
            </span>
            <span className="badge rounded-pill bg-panel border border-subtle text-light fw-normal px-2 py-1">
              <span className="rounded-circle d-inline-block me-1" style={{ width: 6, height: 6, backgroundColor: '#ef4444' }} />
              Important
            </span>
          </div>

          {/* Email Body */}
          <div className="small lh-lg mb-4">
            <p>Hi team,</p>
            <p>
              I wanted to share the updated product roadmap for Q4. Please review and provide your feedback by end of week.
            </p>
            <p className="mb-1">Key highlights:</p>
            <ul className="list-unstyled mb-3">
              <li>New dashboard analytics features</li>
              <li>Mobile app improvements</li>
              <li>API v2 launch</li>
              <li>Security enhancements</li>
            </ul>
            <p className="mb-1">Looking forward to your thoughts!</p>
            <p className="mb-0">Best,<br />Sarah</p>
          </div>

          {/* Attachments */}
          <div className="pt-3 border-top border-subtle mt-auto">
            <div className="small fw-semibold mb-3">
              <i className="bi bi-paperclip me-2" />2 Attachments
            </div>
            <div className="d-flex flex-wrap gap-3">
              {[
                { name: 'Q4-Roadmap.pdf', size: '2.4 MB' },
                { name: 'Timeline.xlsx', size: '156 KB' },
              ].map((file) => (
                <div key={file.name} className="app-card p-3 d-flex align-items-center gap-3">
                  <div className="rounded-2 p-2 bg-lime-soft text-lime">
                    <i className="bi bi-file-earmark-text" />
                  </div>
                  <div>
                    <div className="small fw-semibold">{file.name}</div>
                    <div className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                      {file.size}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
          
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
    </div>
  );
}