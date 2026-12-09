'use client';

import React, { useState } from 'react';
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";
import OverlayScrollbarsInit from "@/app/components/customscrollbar";

interface FileAsset {
  id: string;
  name: string;
  meta: string;
  type: 'folder' | 'pdf' | 'image' | 'video' | 'audio' | 'archive' | 'doc';
  starred?: boolean;
}

const ASSETS: FileAsset[] = [
  { id: '1', name: 'Projects', meta: 'Folder', type: 'folder', starred: true },
  { id: '2', name: 'Documents', meta: 'Folder', type: 'folder' },
  { id: '3', name: 'Images', meta: 'Folder', type: 'folder' },
  { id: '4', name: 'Q4 Report.pdf', meta: '2.4 MB', type: 'pdf', starred: true },
  { id: '5', name: 'Brand Guidelines.pdf', meta: '8.1 MB', type: 'pdf' },
  { id: '6', name: 'Hero Banner.png', meta: '1.2 MB', type: 'image' },
  { id: '7', name: 'Product Demo.mp4', meta: '45.8 MB', type: 'video', starred: true },
  { id: '8', name: 'Podcast Episode 12.mp3', meta: '32.1 MB', type: 'audio' },
  { id: '9', name: 'Assets.zip', meta: '156 MB', type: 'archive' },
  { id: '10', name: 'Meeting Notes.docx', meta: '45 KB', type: 'doc' },
];

const ICON_MAP: Record<FileAsset['type'], { icon: string; color: string }> = {
  folder: { icon: 'bi-folder', color: '#f59e0b' },
  pdf: { icon: 'bi-file-earmark-text', color: '#3b82f6' },
  image: { icon: 'bi-image', color: '#22c55e' },
  video: { icon: 'bi-film', color: '#ef4444' },
  audio: { icon: 'bi-music-note-beamed', color: '#a3e635' },
  archive: { icon: 'bi-archive', color: '#94a3b8' },
  doc: { icon: 'bi-file-earmark-richtext', color: '#3b82f6' },
};

export default function FileManagerPage() {
  const [activeNav, setActiveNav] = useState('All Files');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filteredAssets = ASSETS.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container-fluid p-4 min-vh-100">
      <div className="row g-4">
        {/* Left Sidebar */}
        <div className="col-12 col-md-3 col-xl-2">
          <button className="btn btn-lime w-100 py-2 mb-4 d-flex align-items-center justify-content-center gap-2">
            <i className="bi bi-upload" />
            <span>Upload</span>
          </button>

          <ul className="nav flex-column gap-1 mb-4">
            {[
              { label: 'All Files', icon: 'bi-hdd', count: 156 },
              { label: 'Recent', icon: 'bi-clock', count: 24 },
              { label: 'Starred', icon: 'bi-star', count: 8 },
              { label: 'Trash', icon: 'bi-trash', count: 3 },
            ].map((item) => {
              const active = activeNav === item.label;
              return (
                <li key={item.label} className="nav-item">
                  <button
                    onClick={() => setActiveNav(item.label)}
                    className={`btn w-100 d-flex justify-content-between align-items-center px-3 py-2 border-0 ${
                      active ? 'bg-lime-soft text-lime' : 'text-muted-slate'
                    }`}
                    style={{ borderRadius: '0.6rem' }}
                  >
                    <span className="small fw-medium">
                      <i className={`bi ${item.icon} me-2`} />
                      {item.label}
                    </span>
                    <span className="small">{item.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Storage Card */}
          <div className="app-card p-3">
            <div className="small fw-semibold mb-2">Storage</div>
            <div
              className="progress mb-2"
              style={{ height: 6, backgroundColor: '#1e293b' }}
            >
              <div
                className="progress-bar"
                role="progressbar"
                style={{ width: '75%', backgroundColor: 'var(--accent-lime)' }}
              />
            </div>
            <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
              <strong className="text-light">7.5 GB</strong> of 10 GB used
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="col-12 col-md-9 col-xl-10">
          {/* Top Action Bar */}
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div className="position-relative" style={{ minWidth: 280 }}>
              <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files..."
                className="form-control search-input-dark ps-5 py-2 small"
              />
            </div>

            <div className="d-flex align-items-center gap-2">
              <button className="btn btn-dark-outline px-3 py-2 small">
                <i className="bi bi-folder-plus me-2" />
                New Folder
              </button>
              <div className="btn-group border border-subtle rounded-3 overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`btn btn-sm px-2 py-2 ${
                    viewMode === 'grid' ? 'bg-secondary bg-opacity-25 text-light' : 'bg-panel text-muted-slate'
                  }`}
                >
                  <i className="bi bi-grid-3x3-gap" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`btn btn-sm px-2 py-2 ${
                    viewMode === 'list' ? 'bg-secondary bg-opacity-25 text-light' : 'bg-panel text-muted-slate'
                  }`}
                >
                  <i className="bi bi-list-ul" />
                </button>
              </div>
            </div>
          </div>

          {/* Breadcrumbs */}
          <nav aria-label="breadcrumb" className="mb-3">
            <ol className="breadcrumb small mb-0">
              <li className="breadcrumb-item text-light fw-semibold">All Files</li>
              <li className="breadcrumb-item text-muted-slate active">Projects</li>
            </ol>
          </nav>

          {/* Grid / List Display */}
          {viewMode === 'grid' ? (
            <div className="row g-3">
              {filteredAssets.map((item) => {
                const style = ICON_MAP[item.type];
                return (
                  <div key={item.id} className="col-12 col-sm-6 col-lg-4 col-xl-2-4" style={{ flex: '0 0 auto', width: '20%' }}>
                    <div className="app-card p-4 text-center position-relative h-100 d-flex flex-column align-items-center justify-content-center">
                      {item.starred && (
                        <i className="bi bi-star-fill text-warning position-absolute top-0 end-0 m-3 small" />
                      )}
                      <div
                        className="rounded-3 d-flex align-items-center justify-content-center mb-3"
                        style={{
                          width: 52,
                          height: 52,
                          backgroundColor: 'rgba(255,255,255,0.04)',
                        }}
                      >
                        <i className={`bi ${style.icon} fs-4`} style={{ color: style.color }} />
                      </div>
                      <div className="fw-semibold small text-truncate w-100 mb-1">
                        {item.name}
                      </div>
                      <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                        {item.meta}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="app-card overflow-hidden">
              <table className="table table-dark table-hover mb-0 align-middle">
                <tbody>
                  {filteredAssets.map((item) => {
                    const style = ICON_MAP[item.type];
                    return (
                      <tr key={item.id}>
                        <td className="ps-4">
                          <i className={`bi ${style.icon} me-3`} style={{ color: style.color }} />
                          <span className="small fw-medium">{item.name}</span>
                        </td>
                        <td className="text-muted-slate small">{item.meta}</td>
                        <td className="text-end pe-4">
                          {item.starred && <i className="bi bi-star-fill text-warning small" />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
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