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
import Swal from 'sweetalert2';

 
 
export default function TeamsPage() {
  const [permissions, setPermissions] = useState<any>([]);  
  // Modal states 
  const [permissionName, setPermissionName] = useState(''); 
  const [permissionDesc, setPermissionDesc] = useState(''); 
  const [permissionId, setPermissionId] = useState(''); 
  const [action, setAction] = useState('create'); 

  const [modifyPermissions, setModifyPermissions] = useState<any | null>(null); 


   
  async function fetchPermissions() {
    const r = await fetch('/api/super-admin/permissions', {method:"GET"});
    const s = await r.json();
    setPermissions(s.data);
  } 
  
    useEffect(() => {
      fetchPermissions();
    }, []);
 

  const handleSavePermission = async (e: React.FormEvent) => {
     
    e.preventDefault();
    if (!permissionName.trim()) return;

    try {
 
      const form = {
        name:permissionName.trim(),
        description: permissionDesc.trim(),
        id:permissionId,
        action
      };
      const request = await fetch('/api/super-admin/permissions', {method:"POST", body:JSON.stringify(form)});
      const result = await request.json();

      Toast({
        success: request.ok,
        duration: 5000,
        msg: request.ok ? (result.msg || "Success") : (result.msg||"Something went wrong."),
      });

      if (request.ok) {   

        setPermissionName('');
        setPermissionDesc('');
        setModifyPermissions(null);
        setAction('create');
        setPermissionId('');
        fetchPermissions();
      }
    } catch(e) {}
    finally {}
  };

   
 
  return (
    <>
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas ">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Permissions</h1>
          <p className="text-muted-slate small mb-0">
            Organize and manage permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModifyPermissions(true)}
          className="btn btn-outline-primary px-3 py-2 small fw-semibold d-flex align-items-center gap-2"
        >
          <i className="bi bi-plus-lg" />
          <span>Create Permission</span>
        </button>
      </div>

      {/* Search Bar Panel */} 

      {/* 3-Column Teams Grid */}
      {permissions.length === 0 ? (
        <div className="app-card p-5 text-center text-muted-slate small">
          No permissions available.
        </div>
      ) : (
        <div className="row g-4">
          {permissions.map((permission:any, i:number) => { 
            return (
              <div key={permission.id} className="col-12 col-md-6 col-xl-6">
                <div className="app-card p-2 h-100 d-flex flex-column justify-content-between"> 
                    <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                       <div>
                        <h4>{permission.name}</h4>
                        <small className="text-secondary">{permission.description}</small>
                        </div>
                       <div>
                        <a href='#' className='btn btn-sm btn-success d-block'
                        onClick={()=>{
                            setModifyPermissions(true);
                            setAction('edit');
                            setPermissionName(permission.name);
                            setPermissionDesc(permission.description);
                            setPermissionId(permission.id);
                        }}
                        >Edit</a>
                        <a href='#' className='btn btn-sm btn-danger d-block mt-2' 
                        onClick={async ()=>{
                            const swal = await Swal.fire({
                                title:"",
                                icon:"warning",
                                text:"This item will be permanently deleted",
                                showCancelButton:true,
                                cancelButtonText:'Cancel',
                                confirmButtonText:"I Confirm"
                            });
                            if (swal.isConfirmed) {
                                const response = await fetch('/api/super-admin/permissions',{method:"DELETE", body:JSON.stringify({id:permission.id})});
                                if (response.ok) {
                                    Swal.fire({icon:'success', text:'Item successfully deleted!'});
                                    fetchPermissions();
                                    return;
                                }
                                Swal.fire({icon:'error', text:'Something went wrong, please try again.'});
                            }
                        }}
                        >Delete</a>
                       </div>
                    </div>  
                </div>
              </div>
            );
          })}
        </div>
      )}

     
      {/* Invite Member Modal */}
      {modifyPermissions && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-panel border border-subtle text-light rounded-4">
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">
                  Modify Permissions
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setModifyPermissions(null)}
                />
              </div>
              <form onSubmit={handleSavePermission}>
                <div className="modal-body">
                  <label className="form-label small text-muted-slate">
                    Permissiona name
                  </label>
                  <input  type="text" required  value={permissionName}
                    onChange={(e) => setPermissionName(e.target.value)}
                    placeholder="View User"
                    className="form-control search-input-dark small"
                  />
                  <label className="form-label small text-muted-slate mt-3">
                    Short Description
                  </label>
                  <input  type="text" required  value={permissionDesc}
                    onChange={(e) => setPermissionDesc(e.target.value)}
                    placeholder="Can view user list and profiles"
                    className="form-control search-input-dark small"
                  />
                </div>
                <div className="modal-footer border-subtle">
                  <button
                    type="button"
                    onClick={() => setModifyPermissions(null)}
                    className="btn btn-dark-outline px-3 small"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary px-4 small">
                    Save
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