import { headCss } from "./bootstrap.heads";

  export function receiptNotePdfHtml():string {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        ${headCss('Received Note')}
    </head>
    <body>

<div class="page-content container">
    

    <div class="container px-0">
        <div class="row mt-4">
            <div class="col-12 col-lg-12">
                <h1 class='text-center'>{{company_name}}</h1>
                
                <!-- .row -->
                <hr class="row brc-default-l1 mx-n1 mb-4" />

                <div class="row">
                    <div class="col-sm-6">
                        <div>
                            <span class="text-sm text-grey-m2 align-middle">Supplier:</span>
                            <span class="text-600 text-110 text-blue align-middle">{{supplier_name}}</span>
                        </div>
                        <div class="text-grey-m2">
                            <div class="my-1">
                                {{supplier_address}}
                            </div>
                            <!--
                            <div class="my-1">
                                State, Country
                            </div>-->
                            <div class="my-1"> <b class="text-600">{{supplier_phone}}</b></div>
                        </div>
                    </div>
                    <!-- /.col --> 
                    <div class="text-95 col-sm-6 align-self-start d-sm-flex justify-content-end">
                        <hr class="d-sm-none" />
                        <div class="text-grey-m2">
                            <div class="mt-1 mb-2 text-secondary-m1 text-600 text-125">
                                Goods Received
                            </div>

                            <div class="my-2"><i class="fa fa-circle text-blue-m2 text-xs mr-1"></i> <span class="text-600 text-90">ID:</span> {{invoice_no}}</div> 
                            <div class="my-2"><i class="fa fa-circle text-blue-m2 text-xs mr-1"></i> <span class="text-600 text-90">Date:</span>{{due_date}}</div> 
                            <div class="my-2"><i class="fa fa-circle text-blue-m2 text-xs mr-1"></i> <span class="text-600 text-90">Status:</span> <span class="badge badge-warning badge-pill px-25">{{payment_status}}</span></div>
                            <div class="my-2"><i class="fa fa-circle text-blue-m2 text-xs mr-1"></i> <span class="text-600 text-90">Total Pieces:</span> <span class="badge badge-warning badge-pill px-25">{{pieces_received}}</span></div>
                        </div>
                    </div>
                    <!-- /.col -->
                </div>

                <div class="mt-4">
                <!-------------- titles ------------------>
                    <div class="row text-600 text-white bgc-default-tp1 py-25">
                        <div class="d-none d-sm-block col-md-1">#</div>
                        <div class="col-md-3">Description</div>
                        <div class="d-none d-sm-block col-md-2">Qty</div>
                        <div class="d-none d-sm-block col-md-2">Units</div>
                        <div class="d-none d-sm-block col-md-2">Unit Price</div>
                        <div class="col-md-2">Amount</div>
                    </div> 
                    <div class="text-95 text-secondary-d3">  <!--
                        <table class="table table-bordered  ">
                            <thead>
                                <th>#</th>
                                <th>Description</th>
                                <th>Qty</th>
                                <th>Units</th>
                                <th>Unit Price</th>
                                <th>Amount</th>
                            </thead>
                            <tbody>
                            {{body}}
                            </tbody>
                        </table>-->
                        {{body}}
                        
                    </div> 
                    <div class="row border-b-2 brc-default-l2"></div> 
                    <div class="row mt-3">
                        <div class="col-12 col-sm-7 text-grey-d2 text-95 mt-2 mt-lg-0">
                            {{comentary_notes}}
                        </div>

                        <div class="col-12 col-sm-5 text-grey text-90 order-first order-sm-last">
                            <div class="row my-2">
                                <div class="col-7 text-right">
                                    SubTotal
                                </div>
                                <div class="col-5">
                                    <span class="text-120 text-secondary-d1">KES {{subtotal}}</span>
                                </div>
                            </div>

                            <div class="row my-2">
                                <div class="col-7 text-right">
                                    Tax 
                                </div>
                                <div class="col-5">
                                    <span class="text-110xtext-secondary-d1" style="color:red;font-size:10px">KES {{tax}}</span>
                                </div>
                            </div>

                            <div class="row my-2 align-items-center bgc-primary-l3 p-2">
                                <div class="col-7 text-right">
                                    Total Amount
                                </div>
                                <div class="col-5">
                                    <span class="text-120 text-success-d3 opacity-2">KES {{grandtotal}}</span>
                                </div>
                            </div>
                        </div>
                    </div> 
                    <hr />

                    <div>
                        <span class="text-secondary-d1 text-105"></span>
                        <a href="#" class="btn btn-info btn-bold px-4 float-right mt-3 mt-lg-0">Served by: <span>{{served_by}}</spaa></a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
</body>
</html>
    
    `;
  }