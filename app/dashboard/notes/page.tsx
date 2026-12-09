'use client';

import { useState } from 'react';

import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";

interface NoteItem {
  id: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  folder: string;
  date: string;
  tags: string[];
  starred?: boolean;
  content: string;
}

const NOTES_DATA: NoteItem[] = [
  {
    id: 'n1',
    title: 'Project Kickoff...',
    excerpt: 'Discussed project timeline, key milestones, and team...',
    updatedAt: '2024-01-15 14:30',
    folder: 'Work',
    date: '2024-01-15',
    tags: ['meeting', 'project'],
    starred: true,
    content: 'Discussed project timeline, key milestones, and team responsibilities for Q1 launch.',
  },
  {
    id: 'n2',
    title: 'Design System...',
    excerpt: 'Button variants: primary, secondary, outline, ghost. Card styles: elevate...',
    updatedAt: '2024-01-14 10:15',
    folder: 'Work',
    date: '2024-01-14',
    tags: ['design', 'ui'],
    starred: true,
    content: 'Button variants: primary, secondary, outline, ghost. Card styles: elevated, flat, bordered.',
  },
  {
    id: 'n3',
    title: 'API Integration Notes',
    excerpt: 'Endpoints: /users, /products, /orders. Auth: Bearer token. Rate...',
    updatedAt: '2024-01-13 16:45',
    folder: 'Work',
    date: '2024-01-12',
    tags: ['dev', 'api'],
    content: 'Endpoints: /users, /products, /orders. Auth: Bearer token. Rate limit: 100 req/min. Documentation at docs.api.com',
  },
  {
    id: 'n4',
    title: 'Weekly Goals',
    excerpt: '1. Complete dashboard redesign 2. Review pull requests 3. Update...',
    updatedAt: '2024-01-10 09:00',
    folder: 'Personal',
    date: '2024-01-10',
    tags: ['goals'],
    content: '1. Complete dashboard redesign\n2. Review pull requests\n3. Update sprint backlog',
  },
  {
    id: 'n5',
    title: 'Book...',
    excerpt: 'Atomic Habits - James Clear Deep Work - Cal Newport The Design o...',
    updatedAt: '2024-01-08 20:30',
    folder: 'Personal',
    date: '2024-01-08',
    tags: ['reading'],
    content: 'Atomic Habits - James Clear\nDeep Work - Cal Newport\nThe Design of Everyday Things - Don Norman',
  },
];

export default function NotesPage() {
  const [selectedId, setSelectedId] = useState<string>('n3');
  const [notes, setNotes] = useState<NoteItem[]>(NOTES_DATA);
  const [search, setSearch] = useState('');

  const activeNote = notes.find((n) => n.id === selectedId) || notes[0];

  const updateNoteContent = (value: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === activeNote.id ? { ...n, content: value } : n))
    );
  };

  return (
    <div className="container-fluid min-vh-100 px-0">
      <div className="row g-0 min-vh-100">
        {/* Column 1: Folders & Tags */}
        <div className="col-12 col-md-3 col-lg-2 border-end border-subtle p-3">
          <button className="btn btn-lime w-100 py-2 mb-4">
            <i className="bi bi-plus-lg me-2" />
            New Note
          </button>

          <ul className="nav flex-column gap-1 mb-4">
            {[
              { label: 'All Notes', icon: 'bi-journal-text', count: 12, active: true },
              { label: 'Work', icon: 'bi-folder', count: 8 },
              { label: 'Personal', icon: 'bi-folder', count: 4 },
              { label: 'Starred', icon: 'bi-star', count: 2 },
              { label: 'Trash', icon: 'bi-trash', count: 1 },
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
                  <span>{item.count}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="text-muted-slate fw-bold mb-2 px-2" style={{ fontSize: '0.7rem', letterSpacing: '0.05em' }}>
            TAGS
          </div>
          <div className="d-flex flex-wrap gap-2 px-2">
            {[
              { name: 'meeting', bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' },
              { name: 'project', bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
              { name: 'design', bg: 'rgba(236, 72, 153, 0.15)', color: '#f472b6' },
              { name: 'ui', bg: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' },
              { name: 'dev', bg: 'rgba(34, 197, 94, 0.15)', color: '#4ade80' },
              { name: 'api', bg: 'rgba(249, 115, 22, 0.15)', color: '#fb923c' },
              { name: 'goals', bg: 'rgba(234, 179, 8, 0.15)', color: '#facc15' },
              { name: 'reading', bg: 'rgba(20, 184, 166, 0.15)', color: '#2dd4bf' },
            ].map((t) => (
              <span
                key={t.name}
                className="badge rounded-pill fw-normal"
                style={{ backgroundColor: t.bg, color: t.color, fontSize: '0.72rem' }}
              >
                {t.name}
              </span>
            ))}
          </div>
        </div>

        {/* Column 2: Note Cards List */}
        <div className="col-12 col-md-4 col-lg-3 border-end border-subtle p-3">
          <div className="position-relative mb-3">
            <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="form-control search-input-dark ps-5 py-2 small"
            />
          </div>

          <div className="d-flex flex-column gap-3">
            {notes
              .filter((n) => n.title.toLowerCase().includes(search.toLowerCase()))
              .map((note) => {
                const isSelected = note.id === activeNote.id;
                return (
                  <div
                    key={note.id}
                    onClick={() => setSelectedId(note.id)}
                    className={`p-3 ${isSelected ? 'app-card-active' : 'app-card'}`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <h3 className="h6 fw-bold mb-0 text-truncate">{note.title}</h3>
                      {note.starred && <i className="bi bi-star-fill text-warning small" />}
                    </div>
                    <p className="text-muted-slate small mb-2">{note.excerpt}</p>
                    <div className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                      <i className="bi bi-clock me-1" />
                      {note.updatedAt}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Column 3: Active Note Editor */}
        <div className="col-12 col-md-5 col-lg-7 p-4 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h1 className="h4 fw-bold mb-0">{activeNote.title}</h1>
            <div className="d-flex gap-3 text-muted-slate">
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-star" />
              </button>
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-three-dots-vertical" />
              </button>
            </div>
          </div>

          {/* Meta Bar */}
          <div className="d-flex flex-wrap align-items-center gap-3 text-muted-slate small pb-3 mb-3 border-bottom border-subtle">
            <span>
              <i className="bi bi-folder me-1" />
              {activeNote.folder}
            </span>
            <span>
              <i className="bi bi-calendar3 me-1" />
              {activeNote.date}
            </span>
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-tag" />
              {activeNote.tags.map((tag) => (
                <span
                  key={tag}
                  className="badge rounded-pill bg-lime-soft text-lime fw-normal"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Formatting Toolbar */}
          <div className="d-flex align-items-center gap-3 pb-3 mb-4 border-bottom border-subtle text-light">
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-type-bold" />
            </button>
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-type-italic" />
            </button>
            <div className="vr bg-secondary" />
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-list-ul" />
            </button>
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-list-ol" />
            </button>
            <div className="vr bg-secondary" />
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-link-45deg" />
            </button>
            <button className="btn btn-sm btn-dark-outline border-0">
              <i className="bi bi-image" />
            </button>
          </div>

          {/* Body Content */}
          <textarea
            value={activeNote.content}
            onChange={(e) => updateNoteContent(e.target.value)}
            className="form-control bg-transparent border-0 text-light p-0 flex-grow-1 shadow-none"
            style={{ resize: 'none', fontSize: '0.95rem', lineHeight: 1.7 }}
          />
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