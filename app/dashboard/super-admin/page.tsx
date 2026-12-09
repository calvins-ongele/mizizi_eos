'use client';

import React, { useEffect, useMemo, useState } from 'react';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";  

 
 
export default function SuperAdminPage() { 

    const roles = [
        {
            title: 'Permissions',
            url: 'permissions'
        },
        {
            title: 'Integrations',
            url: 'integrations'
        },
        {
            title: 'Requested Integrations',
            url: 'requested-integrations'
        }
    ];
   

  return (
    <>
    <div className="container-fluid p-3 p-md-5 min-vh-100 bg-canvas ">
        <h1 className='mb-4'>Super Admin Roles</h1> 
        <div className='row'>
        {roles.map((role:any, i)=>( 
       
              <div key={i} className="col-12 col-md-6 col-xl-4 mb-3">
                <div className="app-card p-4 h-100 d-flex flex-column justify-content-between">
                  <div>
                    {/* Top Row: Avatar, Title/Subtitle, Action Menu */}
                    <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                      <div className="d-flex align-items-center gap-3 min-w-0">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                          style={{ width: 44, height: 44, backgroundColor: 'rgba(34, 197, 94, 0.14)', color: '#4ade80', fontSize: '0.95rem', }} >
                          {role.title.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h2 className="h5 fw-bold mb-0">{role.title}</h2> 
                        </div>
                      </div> 
                    </div>
 
                  </div>

                  {/* Footer Row: Status Pill & Invite Action */}
                  <div className="d-flex justify-content-end align-items-center pt-1"> 

                    <a  href={`/dashboard/super-admin/${role.url}`}
                      className="text-primary p-0 text-decoration-none small fw-semibold  "
                    > 
                      <span>Continue</span>
                    </a>
                  </div>
                </div>
              </div>
               ))}
            </div>
           
      
 
    </div>

    
    <JqueryMin />
    <BootstrapBundle />
    <MomentMin />
    <OverlayScrollbarsInit /> 
    <CustomMin />
    </>
  );
}