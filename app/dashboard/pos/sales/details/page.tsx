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
import { useSearchParams } from "next/navigation";
import { receiptDate } from "@/engine/utils/dates";


const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function SalesPage() {
  const searchParams = useSearchParams();
  const saleId = searchParams.get('sale_id'); 

  const { data, mutate, isLoading } = useSWR(
    `/api/pos/sales/${saleId}`,
    fetcher
  );
 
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

  

  if (isLoading) return Loading({});

    return (
        <div className="container-fluid px-3 pt-3">
            <div className="app-body">

           
            {/* <!-- Row end --> */}

            {/* <!-- Row start --> */}
            <div className="row">
              <div className="col-12">
                {/* <!-- Card starts --> */}
                <div className="card">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h5 className="card-title">Sales #{saleId} Details</h5>
                    <div>
                      <a href="/dashboard/pos/sales" className="btn btn-primary">
                        <i className="bi bi-arrow-90deg-left me-1"></i>Sales List
                      </a>
                    </div>
                  </div>
                  <div className="card-body">
                    <div>
                      <p><span className="fw-bold">Date:</span> { receiptDate(new Date(data.data[0].created_at)) }</p>
                      <p><span className="fw-bold">Total:</span> KES { data.data[0].total }</p>
                      <p><span className="fw-bold">Status:</span> KES { statusBadge(data.data[0].status) }</p>
                    </div>

                 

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
                                    <th scope="col">Product</th>
                                    <th scope="col">Qty</th> 
                                    <th scope="col">Buying Price</th> 
                                    <th scope="col">Unit Price</th>
                                    <th scope="col">Total</th>
                                    <th scope="col">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>

                                  { data.data.map((row: any, i: number) => (
                                                               
                                  <tr key={row.uuid || row.id}>
                                    
                                    <td>
                                      {`${i + 1} `}
                                    </td>
                                    <td>
                                      {`${row.product_name} ${row.product_size}`}
                                    </td>
                                    <td>
                                      {row.quantity}
                                    </td>
                                    <td> {row.buying_price} </td> 
                                    <td> {row.selling_price} </td> 
                                    <td className="fw-semibold">{row.total}</td> 
                                    <td>
                                      <div className="d-flex gap-1">
                                        <a className="btn btn-sm btn-danger" href={`/dashboard/pos/sales/return-items?barcode=${row.product_barcode}&sale_id=${saleId}`}>Return?</a>
                                        
                                          
                                      </div>
                                    </td>
                                  </tr>
                                  ))}

                                   
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
 
                        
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
 
          
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
        </div>
    );
}


