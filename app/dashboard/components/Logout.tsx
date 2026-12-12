"use client";


  export function BroadCastAndLocate() { 
    //notify all open tabs
    const authChannel = new BroadcastChannel('auth_channel');
    authChannel.postMessage('LOGOUT');
    authChannel.close(); 
    window.location.href = "/";
  }
  async function handleLogout(e:any, devices = '') {
    e.preventDefault();
    await fetch("/api/auth/logout", { method: "POST", body:JSON.stringify({
      devices
    }) });
    BroadCastAndLocate();

  }

export function LogoutButton() {  

  return ( 
    <a
      href="/logout" onClick={(e)=> { handleLogout(e); return false;}}
      className="btn btn-primary d-flex align-items-center justify-content-center"
    >
      <i className="bi bi-box-arrow-right me-2"></i>Logout
    </a>
  );
}

export function IconLogoutBtn() {
  return (
    <a
        href="/dashboard/profile/logout?devices=all" 
        // onClick={(e)=> { handleLogout(e, 'all'); return false;}}
        className="settings-icon"
        data-bs-toggle="tooltip"
        data-bs-placement="top"
        title="Logout"
      >
        <i className="bi bi-power"></i>
      </a>
  );
}
