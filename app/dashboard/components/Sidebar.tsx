import Link from "next/link";
import { IconLogoutBtn } from "@/app/dashboard/components/Logout";
import { headers } from "next/headers";


export async function Sidebar() { 

const headersList = await headers();
const pathname = headersList.get("x-pathname") || ''; 

  return (
    <aside className="w-56 dashbsidebar">
      {/* <!-- Sidebar wrapper starts --> */}
      <nav id="sidebar" className="sidebar-wrapper">
        {/* <!-- Sidebar menu starts --> */}
        <div className="sidebarMenuScroll">
          <ul className="sidebar-menu">
             
             <li className="sidebar-title">
              <h6 className="m-0 text-truncate small text-uppercase">Overview</h6>
            </li>
            <li className={`${pathname === "/dashboard" ? "current-page " : ""}`}>
              <a href="/dashboard">
                <i className="bi bi-pie-chart"></i>
                <span className="menu-text">Dashboard</span>
              </a>
            </li>


            <li className="sidebar-title">
              <h6 className="m-0 text-truncate small">POS</h6>
            </li>
            <li className={`${pathname === "/dashboard/pos" ? "current-page " : ""} mt-3`}>
              <a href="/dashboard/pos">
                <img src="/system/mizizi-pos.png" alt="pos" style={{ width: '20px', height: '20px' }} />
                <span className="menu-text mx-2">POS</span>
              </a>
            </li> 
            <li className={`${pathname === "/dashboard/pos/sales" ? "current-page " : ""}`}>
              <a href="/dashboard/pos/sales">
                <i className="bi bi-graph-up"></i>
                <span className="menu-text">Sales</span>
              </a>
            </li>
            <li className={`${pathname === "/dashboard/pos/orders" ? "current-page " : ""}`}>
              <a href="/dashboard/pos/suspended-cart">
                <i className="bi bi-minecart-loaded"></i>
                <span className="menu-text">Suspended Cart</span>
              </a>
            </li>
            
            <li className={ `treeview ${pathname.startsWith("/dashboard/pos/products") ? "active current-page " : ""} ` }>
              <a href="#!">
                <i className="bi bi-cart"></i>
                <span className="menu-text">Products</span>
              </a>
              <ul className="treeview-menu">
                <li><a href="/dashboard/pos/products/categories">Categories</a></li>
                <li><a href="/dashboard/pos/products/units">Units</a></li>
                <li><a href="/dashboard/pos/products/stock-count">Stock Count</a></li>
                <li>
                  <a href="#!">
                    Product Definitions
                    <i className="bi bi-chevron-right"></i>
                  </a>
                  <ul className="treeview-menu">
                    <li><a href="/dashboard/pos/products/definitions/create">Create</a></li> 
                    <li><a href="/dashboard/pos/products/definitions">View</a></li> 

                    <li>
                      <a href="#!">
                        Return Items
                        <i className="bi bi-chevron-right"></i>
                      </a>
                      <ul className="treeview-menu">
                        <li>
                          <a href="/dashboard/pos/products/definitions/return-reasons">Manage Reasons</a>
                        </li> 
                      </ul>
                    </li> 
                  </ul>
                </li>
                <li>
                  <a href="/dashboard/pos/products/purchases"> Purchases  </a> 
                </li>
                <li>
                  <a href="/dashboard/pos/products/suppliers">Suppliers</a>
                </li>
                <li>
                  <a href="/dashboard/pos/products/labels">Labels</a>
                </li>
              </ul>
            </li>
            
         
             <li className="sidebar-title">
              <h6 className="m-0 text-truncate small text-uppercase">MANAGEMENT</h6>
            </li> 
            <li className={ ` ${pathname.startsWith("/dashboard/management/roles") ? "active current-page " : ""} ` }>
              <a href="/dashboard/management/roles">
                <i className="bi bi-shield"></i>
                <span className="menu-text">Roles</span>
              </a> 
            </li>
            <li className={ `${pathname.startsWith("/dashboard/management/staff") ? "active current-page " : ""} ` }>
              <a href="/dashboard/management/staff">
                <i className="bi bi-shield-check"></i>
                <span className="menu-text">Staff</span>
              </a> 
            </li>
            <li className={ `${pathname.startsWith("/dashboard/management/teams") ? "active current-page " : ""} ` }>
              <a href="/dashboard/management/teams">
                <i className="bi bi-building"></i>
                <span className="menu-text">Teams</span>
              </a> 
            </li>
            <li className={ `${pathname.startsWith("/dashboard/management/activity-log") ? "active current-page " : ""} ` }>
              <a href="/dashboard/management/activity-log">
                <i className="bi bi-activity"></i>
                <span className="menu-text">Activity Log</span>
              </a> 
            </li>
            <li className={ `${pathname.startsWith("/dashboard/management/refund-queue") ? "active current-page " : ""} ` }>
              <a href="/dashboard/management/refund-queue">
                <i className="bi bi-arrow-return-right"></i>
                <span className="menu-text">Refund Queue</span>
              </a> 
            </li>




             <li className="sidebar-title">
              <h6 className="m-0 text-truncate small text-uppercase">business</h6>
            </li> 
            <li className={`${pathname === "/dashboard/customers" ? "current-page " : ""}`}>
              <a href="/dashboard/customers">
                <i className="bi bi-people"></i>
                <span className="menu-text">Customers</span>
              </a>
            </li> 
            <li className={`${pathname === "/dashboard/expenses" ? "current-page " : ""}`}>
              <a href="/dashboard/expenses">
                <i className="bi bi-arrow-up-right-circle"></i>
                <span className="menu-text">Expenses</span>
              </a>
            </li> 
            <li className={ ` ${pathname.startsWith("/dashboard/invoices") ? "active current-page " : ""} ` }>
              <a href="/dashboard/invoices">
                <i className="bi bi-window-sidebar"></i>
                <span className="menu-text">Invoices</span>
              </a> 
            </li> 
            <li className={ ` ${pathname.startsWith("/dashboard/billing") ? "active current-page " : ""} ` }>
              <a href="/dashboard/billing">
                <i className="bi bi-credit-card"></i>
                <span className="menu-text">Billing</span>
              </a> 
            </li>




             <li className="sidebar-title">
              <h6 className="m-0 text-truncate small text-uppercase">basic apps</h6>
            </li> 
            <li className={ `${pathname.startsWith("/dashboard/calendar") ? "active current-page " : ""} ` }>
              <a href="/dashboard/calendar">
                <i className="bi bi-calendar"></i>
                <span className="menu-text">Calendar</span>
              </a> 
            </li> 
            <li className={ ` ${pathname.startsWith("/dashboard/inbox") ? "active current-page " : ""} ` }>
              <a href="/dashboard/inbox">
                <i className="bi bi-inbox"></i>
                <span className="menu-text">Inbox</span>
              </a> 
            </li>
            <li className={ ` ${pathname.startsWith("/dashboard/chat") ? "active current-page " : ""} ` }>
              <a href="/dashboard/chat">
                <i className="bi bi-chat"></i>
                <span className="menu-text">Chat</span>
              </a> 
            </li>
            <li className={ ` ${pathname.startsWith("/dashboard/notes") ? "active current-page " : ""} ` }>
              <a href="/dashboard/notes">
                <i className="bi bi-card-text"></i>
                <span className="menu-text">Notes</span>
              </a> 
            </li>
            <li className={ ` ${pathname.startsWith("/dashboard/kanban") ? "active current-page " : ""} ` }>
              <a href="/dashboard/kanban">
                <i className="bi bi-file-check-fill"></i>
                <span className="menu-text">Kanban</span>
              </a> 
            </li>
            <li className={ ` ${pathname.startsWith("/dashboard/files") ? "active current-page " : ""} ` }>
              <a href="/dashboard/files">
                <i className="bi bi-folder"></i>
                <span className="menu-text">Files</span>
              </a> 
            </li>

            
             <li className="sidebar-title">
              <h6 className="m-0 text-truncate small text-uppercase">general settings</h6>
            </li> 
            <li className={ ` ${pathname.startsWith("/dashboard/general/integrations") ? "active current-page " : ""} ` }>
              <a href="/dashboard/general/integrations">
                <i className="bi bi-plug"></i>  
                <span className="menu-text">Integrations</span>
              </a> 
            </li>
         
            <li className={ ` ${pathname.startsWith("/dashboard/general/content") ? "active current-page " : ""} ` }>
              <a href="/dashboard/general/content/edit">
                <i className="bi bi-file-check-fill"></i>
                <span className="menu-text">Edit Landing Page</span>
              </a> 
            </li>

            {/* <li>
              <a href="support.html">
                <i className="bi bi-chat-text"></i>
                <span className="menu-text">Support</span>
              </a>
            </li>
            <li>
              <a href="contacts.html">
                <i className="bi bi-buildings"></i>
                <span className="menu-text">Contacts</span>
              </a>
            </li> */}
          </ul>
        </div>
        {/* <!-- Sidebar menu ends -->

          <!-- Sidebar settings starts --> */}
        <div className="sidebar-settings gap-1 d-lg-flex d-none">
          <a
            href="/dashboard/profile"
            className="settings-icon"
            data-bs-toggle="tooltip"
            data-bs-placement="top"
            title="Profile"
          >
            <i className="bi bi-person"></i>
          </a>
          <a
            href="/dashboard/settings"
            className="settings-icon"
            data-bs-toggle="tooltip"
            data-bs-placement="top"
            title="Settings"
          >
            <i className="bi bi-gear"></i>
          </a>

          <IconLogoutBtn />
        </div>
        {/* <!-- Sidebar settings ends --> */}
      </nav>
      {/* <!-- Sidebar wrapper ends -->*/}
    </aside>
  );
}
