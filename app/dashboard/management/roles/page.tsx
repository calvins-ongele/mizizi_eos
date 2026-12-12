'use client';

import React, { ReactElement, useEffect, useState } from 'react';

import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";
import { Toast } from '@/app/components/Toast';
import Swal from 'sweetalert2';

interface PermissionString {
  id: string;
  role_id: string;
  permission_id: string;
  granted_by: string | null;
}
interface Role {
  id: string;
  name: string;
  users: number;
  isSystem?: boolean;
  description: string;
  permissions?: PermissionString[];
}

interface Permission {
  id: string;
  name: string;
  description: string;
  enabled?: boolean;
}

 
let INITIAL_PERMISSIONS: Permission[] = [
  { id: 'p1', name: 'View Users', description: 'Can view user list and profiles', enabled: true } 
];

export default function RolesPermissionsPage() {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>(INITIAL_PERMISSIONS);
  const [ROLES, setRoles] = useState<Role[]>([]);
  const [createRole, setCreateRole] = useState<boolean|null>(null);
  const baseCRUDUrl = '/api/management/roles';
 

  const togglePermission = (id: string) => {
    setPermissions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p))
    );
  };

  async function fetchGetData() {
    try {
      const [roles, permissions] = await Promise.all([
        fetch(`${baseCRUDUrl}`, {method:"GET"}).then((r) => r.json()),
        fetch(`/api/super-admin/permissions`, {method:"GET"}).then((r) => r.json())
      ]);
      
      setRoles(roles.data);
      if (roles.data.length > 0) {
        setSelectedRole(roles.data[0]);
      }
      INITIAL_PERMISSIONS = permissions.data;
      setPermissions(INITIAL_PERMISSIONS); 

   } catch(e){
    console.error("Error fetching data:", e);
   }
  }
  
  useEffect(() => {
    fetchGetData(); 
  }, []);

  const handleCreateRole = async(e:React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const name = (form[0] as HTMLInputElement).value;
    const description = (form[1] as HTMLInputElement).value;  

    try {
      const response = await fetch(`${baseCRUDUrl}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, description })
      });
      const result = await response.json();
      if (!response.ok || (result.error)) {
        throw new Error(result.message || 'Failed to create role');
      } 

      const newRole = result.data;
      setRoles((prev) => [...prev, { 
            id: newRole,
            name,
            users: 0,
            isSystem: false,
            description,
            permissions: []
      }]);
      setSelectedRole(newRole);
      setCreateRole(false);

    } catch (error) {
      Toast({success:false, msg: `${error}`, duration:10000});
      console.error('Error creating role:', error);
    }
  }
  function refreshPermissions(roleId:string) { 
    setSelectedRole(ROLES.find((r) => r.id === roleId) || null);

    const role = ROLES.find(r => r.id === roleId);
    if (!role) {
      console.error("Role not found:", roleId);
      return;
    }
    /**
     * {
            "id": 3,
            "name": "Cashier",
            "isSystem": false,
            "users": 1,
            "description": "Can sell and receive cash",
            "permissions": [
                {
                    "id": 1,
                    "role_id": 3,
                    "permission_id": 1,
                    "granted_by": null
                },
  ]}
     */
    console.log(role.permissions);
    const assignedIds = new Set(role.permissions?.map(p => p.permission_id ) ?? []);
    const relevantPermissions = INITIAL_PERMISSIONS.map((perm) => ({
      ...perm,
      enabled: assignedIds.has(perm.id),
    }));
    
    setPermissions(relevantPermissions); 
     
  }

  const handleUpdateRoles = async(clearAll?: boolean) => {
    console.log("Updating roles with permissions:", permissions);

    try {
      const selectedPermissions = permissions.reduce((acc: any, perm) => {
        acc[perm.id] = perm.enabled;
        return acc;
      }, {});
      const perms = {...selectedPermissions};
      const form = { perms, clearAll: clearAll || false, roleId: selectedRole?.id }; 
      const response = await fetch(`${baseCRUDUrl}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify( form )
      });

      if (!response.ok) {
        throw new Error('Failed to update roles');
      }

      const updatedRoles = await response.json();
      
    } catch (error) {
      console.error('Error updating roles:', error);
    }
    
  }

  return (
    <div className="container-fluid p-2 p-md-1 min-vh-100">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Roles &amp; Permissions</h1>
          <p className="text-muted-slate small mb-0">
            Define access levels and manage permissions.
          </p>
        </div>
        <button className="btn btn-primary px-3 py-2 small" onClick={()=>setCreateRole(true)} >
          <i className="bi bi-plus-lg me-2" />
          Create Role
        </button>
      </div>

      {/* Main Split Panels */}
      <div className="row g-4">
        {/* Left: Roles List */}
        <div className="col-12 col-lg-4">
          <div className="app-card p-3 h-100" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
            <div
              className="text-muted-slate fw-bold px-2 mb-3"
              style={{ fontSize: '0.72rem', letterSpacing: '0.05em' }}
            >
              ROLES
            </div>
            <div className="d-flex flex-column gap-2">
              {ROLES.map((role) => {
                const active = role.id === selectedRole?.id;
                return (
                  <div
                    key={role.id}
                    onClick={() => refreshPermissions(role.id)}
                    className={`p-3 d-flex justify-content-between align-items-center ${
                      active ? 'app-card-active' : 'border border-transparent rounded-3'
                    }`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center"
                        style={{
                          width: 36,
                          height: 36,
                          backgroundColor: 'rgba(255,255,255,0.05)',
                        }}
                      >
                        <i className="bi bi-shield text-light small" />
                      </div>
                      <div>
                        <div className="fw-bold small">{role.name}</div>
                        <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                          {role.users} users
                        </div>
                      </div>
                    </div>

                    {role.isSystem && (
                      <span className="badge rounded-pill bg-panel border border-subtle text-light fw-normal px-3 py-1">
                        System
                      </span>
                    )}
                  </div>
                ); 
              })}
            </div>
          </div>
        </div>

        {/* Right: Permissions Matrix */}
        <div className="col-12 col-lg-8">
          <div className="app-card p-4" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
            <div className="pb-3 mb-4 border-bottom border-subtle">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                <h2 className="h5 fw-bold mb-1">{selectedRole?.name}</h2>
                { (!selectedRole?.isSystem) && (
                <div>
                  <button className="btn btn-sm btn-outline-primary" onClick={()=>handleUpdateRoles()} >
                    Update Roles
                  </button>
                  <button className="btn btn-sm btn-outline-danger mx-2" onClick={()=>handleUpdateRoles(true)} >
                    Clear Permissions
                  </button>
                  <button className="btn btn-sm btn-danger mx-2" onClick={ async ()=>{
                    if (!selectedRole) return;
                    const confirmDelete = await Swal.fire({
                      title: 'Are you sure?',
                      text: `This will delete the role "${selectedRole.name}" and cannot be undone.`,
                      icon: 'warning',
                      showCancelButton: true,
                      confirmButtonColor: '#dc3545',
                      cancelButtonColor: '#6c757d',
                      confirmButtonText: 'Yes, delete it!'
                    });
                    if ( confirmDelete.isConfirmed) {
                      try {
                        const response = await fetch(`${baseCRUDUrl}`, {
                          method: 'DELETE',
                          headers: {
                            'Content-Type': 'application/json'
                          },
                          body: JSON.stringify({ roleId: selectedRole.id })
                        });
                        
                        if (response.ok) {
                          setRoles((prev) => prev.filter((r) => r.id !== selectedRole.id));
                          setSelectedRole(null);
                          Toast({success:true, msg: `Role "${selectedRole.name}" deleted successfully.`, duration:5000});
                        } else {
                          const result = await response.json();
                          throw new Error(result.message || 'Failed to delete role');
                        }
                    } catch (error) {
                        console.error('Error deleting role:', error);
                        Swal.fire('Error', `Failed to delete role: ${error}`, 'error');
                      }
                    }
                  }} >
                    Delete Role
                  </button>
                </div>
                )}
              </div>
              <p className="text-muted-slate small mb-0">{selectedRole?.description}</p>
            </div>

            <div
              className="text-muted-slate fw-bold mb-3"
              style={{ fontSize: '0.72rem', letterSpacing: '0.05em' }}
            >
              PERMISSIONS ({permissions.filter((p) => p.enabled).length} enabled)
            </div>

            <div className="d-flex flex-column gap-3">
              {permissions.map((perm) => (
                <div
                  key={perm.id}
                  onClick={() => togglePermission(perm.id)}
                  className={`p-3 d-flex justify-content-between align-items-center ${
                    perm.enabled ? 'app-card-active' : 'app-card border'
                  }`}
                  style={{ cursor: 'pointer',  }}
                >
                  <div>
                    <div className="fw-bold small mb-1">{perm.name}</div>
                    <div className="text-muted-slate" style={{ fontSize: '0.78rem' }}>
                      {perm.description}
                    </div>
                  </div>

                  <span
                    className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                    style={{
                      width: 24,
                      height: 24,
                      backgroundColor: perm.enabled ? '#16a34a' : '#1462e0',
                    }}
                  >
                    {perm.enabled && <i className="bi bi-check text-white small" />}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

       {/* Create Role Modal */}
      {createRole && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-panel border border-subtle text-light rounded-4">
              <div className="modal-header border-subtle">
                <h2 className="modal-title h5 fw-bold">Create a New Role</h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setCreateRole(null)}
                />
              </div>
              <form onSubmit={handleCreateRole}>
                <div className="modal-body">
                  <label className="form-label small text-muted-slate">Name </label>
                  <input 
                    required  placeholder="name ie Cashier"
                    className="form-control search-input-dark small"
                  />
                
                  <label className="form-label small text-muted-slate mt-2">Description </label>
                  <input 
                    required  placeholder="Short description"
                    className="form-control search-input-dark small"
                  />
                  
                </div>
                <div className="modal-footer border-subtle">
                  <button
                    type="button"
                    onClick={() => setCreateRole(null)}
                    className="btn btn-dark-outline px-3 small"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary px-4 small">
                    Create Now
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
    </div>
  );
}