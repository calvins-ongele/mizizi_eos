'use client';

import React, { useEffect, useMemo, useState } from 'react';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients"; 
import { Toast } from "@/app/components/Toast";


interface TeamItem {
  id: string;
  initial: string;
  name: string;
  description: string;
  membersCount: number;
  projectsCount: number;
  status: 'active' | 'archived';
}

let INITIAL_TEAMS: TeamItem[] = [
  
  {
    id: 't-6',
    initial: 'L',
    name: 'Legacy Project',
    description: 'Archived team for old project',
    membersCount: 0,
    projectsCount: 1,
    status: 'archived',
  },
];
 
export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamItem[]>(INITIAL_TEAMS);
  const [search, setSearch] = useState('');

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');

  const [inviteTarget, setInviteTarget] = useState<TeamItem | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');


   
  async function fetchTeams() {
    const r = await fetch('/api/management/users/teams', {method:"GET"});
    const s = await r.json();
    setTeams(s.data);
  }

  
  function filterTeams() {
    const filteredTeams = useMemo(() => {
      const q = search.trim().toLowerCase();
      if (!q) return teams;
      return teams.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q)
      );
    }, [teams, search]);
  }
  
    useEffect(() => {
      fetchTeams();
    }, []);
 

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;

    try {

      const created: TeamItem = {
        id: `t-${Date.now()}`,
        initial: newTeamName.trim().charAt(0).toUpperCase(),
        name: newTeamName.trim(),
        description: newTeamDesc.trim() || 'Workspace collaboration team',
        membersCount: 1,
        projectsCount: 0,
        status: 'active',
      };

      const form = {
        name:newTeamName.trim(),
        description: newTeamDesc.trim()
      };
      const request = await fetch('/api/management/users/teams/create', {method:"POST", body:JSON.stringify(form)});
      const result = await request.json();

      Toast({
        success: true,
        duration: 5000,
        msg: request.ok ? (result.msg || "Success") : (result.msg||"Something went wrong."),
      });

      if (request.ok) {   
        setTeams((prev) => [created, ...prev]);
        setNewTeamName('');
        setNewTeamDesc('');
        setShowCreateModal(false);
      }
    } catch(e) {}
    finally {}
  };

  const handleInviteMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteTarget || !inviteEmail.trim()) return;

    setTeams((prev) =>
      prev.map((t) =>
        t.id === inviteTarget.id
          ? { ...t, membersCount: t.membersCount + 1 }
          : t
      )
    );
    setInviteEmail('');
    setInviteTarget(null);
  };

  const toggleArchiveStatus = (id: string) => {
    setTeams((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'active' ? 'archived' : 'active' }
          : t
      )
    );
  };

  return (
    <>
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas ">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Teams</h1>
          <p className="text-muted-slate small mb-0">
            Organize users into teams for better collaboration.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn btn-outline-primary px-3 py-2 small fw-semibold d-flex align-items-center gap-2"
        >
          <i className="bi bi-plus-lg" />
          <span>Create Team</span>
        </button>
      </div>

      {/* Search Bar Panel */}
      <div className="app-card p-3 mb-4">
        <div style={{ maxWidth: 340 }}>
          <div className="position-relative">
            <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate small" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teams..."
              className="form-control search-input-dark ps-5 py-2 small"
            />
          </div>
        </div>
      </div>

      {/* 3-Column Teams Grid */}
      {teams.length === 0 ? (
        <div className="app-card p-5 text-center text-muted-slate small">
          No teams match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="row g-4">
          {teams.map((team) => {
            const isActive = team.status === 'active';
            return (
              <div key={team.id} className="col-12 col-md-6 col-xl-4">
                <div className="app-card p-4 h-100 d-flex flex-column justify-content-between">
                  <div>
                    {/* Top Row: Avatar, Title/Subtitle, Action Menu */}
                    <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                      <div className="d-flex align-items-center gap-3 min-w-0">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                          style={{
                            width: 44,
                            height: 44,
                            backgroundColor: 'rgba(34, 197, 94, 0.14)',
                            color: '#4ade80',
                            fontSize: '0.95rem',
                          }}
                        >
                          {team.initial}
                        </div>
                        <div className="min-w-0">
                          <h2 className="h5 fw-bold mb-0 text-truncate-wrap">{team.name}</h2>
                          <p className="text-muted-slate small mb-0 text-truncate-wrap" style={{width:150}}>
                            {team.description}
                          </p>
                        </div>
                      </div>

                      <div className="dropdown">
                        <button
                          type="button"
                          onClick={() => toggleArchiveStatus(team.id)}
                          title={isActive ? 'Archive team' : 'Restore team'}
                          className="btn btn-link p-1 text-muted-slate text-decoration-none"
                        >
                          <i className="bi bi-three-dots-vertical" />
                        </button>
                      </div>
                    </div>

                    {/* Metrics Row */}
                    <div className="d-flex align-items-center gap-3 text-muted-slate small mb-4">
                      <span>
                        <i className="bi bi-people me-1" />
                        {team.membersCount} members
                      </span>
                      <span>
                        <i className="bi bi-gear me-1" />
                        {team.projectsCount} projects
                      </span>
                    </div>
                  </div>

                  {/* Footer Row: Status Pill & Invite Action */}
                  <div className="d-flex justify-content-between align-items-center pt-1">
                    {isActive ? (
                      <span
                        className="badge rounded-pill px-3 py-1 fw-semibold"
                        style={{
                          backgroundColor: 'var(--accent-lime)',
                          color: '#070b12',
                          fontSize: '0.72rem',
                        }}
                      >
                        active
                      </span>
                    ) : (
                      <span
                        className="badge rounded-pill px-3 py-1 fw-medium"
                        style={{
                          backgroundColor: '#182234',
                          color: '#94a3b8',
                          fontSize: '0.72rem',
                        }}
                      >
                        archived
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setInviteTarget(team)}
                      className="btn btn-link p-0 text-light text-decoration-none small fw-semibold d-flex align-items-center gap-2"
                    >
                      <i className="bi bi-person-plus" />
                      <span>Invite</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Team Modal */}
      {showCreateModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-panel border border-subtle text-light rounded-4">
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">Create New Team</h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowCreateModal(false)}
                />
              </div>
              <form onSubmit={handleCreateTeam}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small text-muted-slate">Team Name</label>
                    <input
                      type="text"
                      required
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="e.g. Product Operations"
                      className="form-control search-input-dark small"
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small text-muted-slate">Description</label>
                    <input
                      type="text"
                      value={newTeamDesc}
                      onChange={(e) => setNewTeamDesc(e.target.value)}
                      placeholder="Short summary of team responsibilities"
                      className="form-control search-input-dark small"
                    />
                  </div>
                </div>
                <div className="modal-footer border-subtle">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="btn btn-dark-outline px-3 small"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary px-4 small">
                    Create Team
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Invite Member Modal */}
      {inviteTarget && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-panel border border-subtle text-light rounded-4">
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">
                  Invite to {inviteTarget.name}
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setInviteTarget(null)}
                />
              </div>
              <form onSubmit={handleInviteMember}>
                <div className="modal-body">
                  <label className="form-label small text-muted-slate">
                    Member Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    className="form-control search-input-dark small"
                  />
                </div>
                <div className="modal-footer border-subtle">
                  <button
                    type="button"
                    onClick={() => setInviteTarget(null)}
                    className="btn btn-dark-outline px-3 small"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-lime px-4 small">
                    Send Invite
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>

    
    <JqueryMin />
    <BootstrapBundle />
    <MomentMin />
    <OverlayScrollbarsInit /> 
    <CustomMin />
    </>
  );
}