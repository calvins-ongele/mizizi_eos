"use client"; 
import { useEffect, useRef, useState } from "react";
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";
import Loading from "@/app/components/Loading";
import useSWR from "swr";
import Swal from "sweetalert2";
import ReceiptModal from "../../dashboardmodals/receipt.dashboard.modal";
import { StatsSvgChart, StatPoint } from "../../components/StatsSVGChart";


const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function SalesPage() {

  const [loading, setLoading] = useState(false);  
  const [limit, setLimit ] = useState<string|undefined>(process.env.NEX_PUBLIC_DEFAULT_OFFSET);
  const [page, setPage] = useState(1);
  const [openReceiptModal, setOpenReceiptModal] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("paid");
  const [dateFilter, setDateFilter] = useState("last_7_days");
   
  const { data, mutate, isLoading } = useSWR(
    `/api/pos/sales?page=${page}&limit=${limit}&search=${searchTerm}&status=${statusFilter}&date=${dateFilter}`,
    fetcher
  );

  async function fetchSalesRecords() {
    
  }

  useEffect(() => {
    fetchSalesRecords();
  }, [page, limit, searchTerm, statusFilter, dateFilter]);

  function filterSales() {
    mutate();
  }
 
  function statusBadge(status:string):string {
    switch (status) {
      case 'pending':
          return "text-warning";
      case 'paid':
          return "text-success";
      case 'cancelled':
          return "text-danger"; 
      default:
          return "text-danger"; 
    }
  }

  
    async function printLastSlip(uid:string) {
      setLoading(true); 
      try {
        
      const response = await fetch("/api/pos/last-slip",{method:"POST", body:JSON.stringify({uid})});
      const type = response.headers.get("X-Response-Type")||""; 
      if (type === 'pdf') { 
        const blob = await response.blob(); 
        const url = URL.createObjectURL(blob);
        setOpenReceiptModal(url); 
        return;
      }
      const result = await response.json();
  
      Swal.fire({ 
          text: `${result.message || "An error occurred"}`,
          icon: "error", 
        });
  
      } catch(e) {}
      finally {
        setLoading(false);
      }
    }
  

  if (isLoading) return Loading({});

    return (
        <div className="container-fluid px-3 pt-3">
            <div className="app-body">
              <h1>Sales Records for {dateFilter.replaceAll('_', ' ').toUpperCase()}</h1>

            {/* <!-- Row start --> */}
            <div className=" "> 

            <div className="p-1 border rounded mb-3 "> 
              <StatsSvgChart stats={data.data.stats} valuePrefix="KES " />
            </div> 
                
            </div>
            {/* <!-- Row end --> */}

            {/* <!-- Row start --> */}
            <div className="row">
              <div className="col-12">
                {/* <!-- Card starts --> */}
                <div className="card">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h5 className="card-title">Sales List</h5>
                    <div>
                      <a href="/dashboard/pos" className="btn btn-primary">
                        <i className="bi bi-plus-circle me-1"></i>Create a Sale
                      </a>
                    </div>
                  </div>
                  <div className="card-body">

                    {/* <!-- Row start --> */}
                    <div className="row justify-content-between mb-4">
                      <div className="col-sm-4">
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-search text-muted"></i>
                          </span>
                          <input type="text" className="form-control" id="searchSales" placeholder="Search Sales..."  
                          onChange={(e) => setSearchTerm(e.target.value)} />
                        </div>
                      </div>
                      <div className="col-sm-6">
                        <div className="d-flex align-items-center gap-2">
                          <select className="form-select" id="statusFilter" aria-label="Filter by payment status" onChange={(e) => setStatusFilter(e.target.value)} defaultValue={statusFilter} >
                            <option  >Status</option>
                            <option value="paid">Paid</option>
                            <option value="pending">Pending</option>
                            <option value="overdue">Overdue</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                          <select className="form-select" id="dateFilter" aria-label="Filter by date range" onChange={(e) => setDateFilter(e.target.value)} defaultValue={dateFilter} >
                            <option hidden >Date</option>
                            <option value="today">Today</option>
                            <option value="yesterday">Yesterday</option>
                            <option value="last_7_days">Last 7 days</option>
                            <option value="last_30_days">Last 30 days</option>
                            <option value="last_90_days">Last 90 days</option> 
                            <option value="last_180_days">Last 180 days</option> 
                            <option value="last_365_days">Last 1 year</option> 
                          </select>
                          <button type="button" className="btn btn-primary" onClick={()=>filterSales()}>
                            Filter
                          </button>
                          <div className="dropdown">
                            <button className="btn btn-soft-primary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                              <i className="bi bi-three-dots"></i>
                            </button>
                            <ul className="dropdown-menu dropdown-menu-end" >
                              <li><a className="dropdown-item" href="#">Export to Excel</a></li>
                              <li><a className="dropdown-item" href="#">Export to PDF</a></li>
                              <li><a className="dropdown-item" href="#">Download Sales</a></li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* <!-- Row end --> */}

                    {/* <!-- Row start --> */}
                    <div className="row gx-4">
                      <div className="col-sm-12">
                        {/* <!-- Table responsive wrapper --> */}
                        <div className="invoice-table-container">
                          <div className="table-outer">
                            <div className="table-responsive">
                              <table className="table table-hover align-middle mb-1">
                                <thead className="table-light">
                                  <tr>
                                    
                                    <th scope="col">#</th>
                                    <th scope="col">Sale #</th>
                                    <th scope="col">Client</th>
                                    <th scope="col">Sale Date</th> 
                                    <th scope="col">Amount</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>

                                  { data.data.data.map((row: any, i: number) => (
                                                               
                                  <tr key={row.uuid || row.id}>
                                    <td>
                                      {i + 1}
                                    </td>
                                    <td> 
                                      <a href={ row.status=="pending" ? `/dashboard/pos?uid=${row.uuid}` :  `/dashboard/pos/sales/details?sale_id=${row.receipt_no}`} className="text-primary fw-semibold">#{row.receipt_no}</a>
                                      
                                    </td>
                                    <td>
                                      <div className="d-flex align-items-center"> 
                                        <span>{row.customer_name}</span>
                                      </div>
                                    </td>
                                    <td>{row.created_at.split('T')[0]}</td> 
                                    <td className="fw-semibold">KES {row.total}</td>
                                    <td><span className={`${statusBadge(row.status) ?? ""} text-capitalize`}>{row.status}</span></td>
                                    <td>
                                      <div className="d-flex gap-1">
                                        
                                        <a 
                                        onClick={()=>printLastSlip(row.uuid)}
                                        className="btn btn-sm btn-outline-primary"  data-bs-toggle="tooltip" aria-label="View profile" data-bs-original-title="Print Recipt">
                                          <i className="bi bi-printer"></i>
                                        </a>
                                          {
                                            row.status=="pending" && (
                                              <a href={`/dashboard/pos?uid=`+ row.uuid } className="btn btn-sm btn-outline-danger" data-bs-toggle="tooltip" aria-label="View profile" data-bs-original-title="Continue to Checkout">
                                                Continue
                                              </a>
                                            )
                                          }
                                      </div>
                                    </td>
                                  </tr>
                                  ))}

                                   
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>

                        {/* <!-- Pagination --> */} 
                        {data && (
                          <div className="d-flex justify-content-between align-items-center mt-2 p-2">
                            <select className="pagination-select"
                            onChange={(e)=>{setLimit(e.target.value);mutate();}} defaultValue={limit} >
                              <option value="10" >10 per page</option>
                              <option value="24"  >24 per page</option>
                              <option value="40" >40 per page</option>
                              <option value="60" >60 per page</option>
                              <option value="80" >80 per page</option>
                              <option value="100" >100 per page</option>
                            </select>
                            <small>
                              Page {data.data.page} of {data.data.totalPages} — Total {data.data.total}{" "}
                              items
                            </small>

                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page === 1}
                                onClick={() => setPage((p) => p - 1)}
                              >
                                Prev
                              </button>

                              <button
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page === data.data.totalPages}
                                onClick={() => setPage((p) => p + 1)}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    {/* <!-- Row end --> */}

                  </div>
                </div>
                {/* <!-- Card ends --> */}

              </div>
            </div>
            {/* <!-- Row end --> */}

    

          </div>

          
                  {openReceiptModal && (
                      <ReceiptModal
                      enquiry={openReceiptModal}
                      onClose={() => setOpenReceiptModal(null)} 
                      />
                  )}
          
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
        </div>
    );
}


