"use client"; 
import { useEffect, useRef, useState, useCallback  } from "react";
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
import { Toast } from "@/app/components/Toast"; 
  
type ProductDB = {
  barcode: string;
  product_name: string;
  price_per_unit: string; // DB string //selling price
  quantity_available: string; // DB string
  cost_price: string;
  product_definition_id: string;
};
 

const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function SubmitReturnsPage() {   
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);   
  const [barcode, setBarcode] = useState("");
  const [saleId, setSaleId] = useState("");
  const [suggestions, setSuggestions] = useState<ProductDB[]>([]); 
  const [showSuggestions, setShowSuggestions] = useState(false);  
  const [part2Active, setPart2Active] = useState<boolean>(false);

  // 1. Shared handler called by both the URL param and the input
  const processBarcode = useCallback((code: string, saleId:string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;
 
    // Add API call, state update, or cart lookup logic here
    searchProducts(cleanCode, saleId);
  }, []);

    // 2. Read '?barcode=123' 
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Checks both spellings just in case
    const queryBarcode = params.get("barcode");
    const querySaleId = params.get('sale_id') ?? ''; 

    if (queryBarcode) {
      setBarcode(queryBarcode);  
      setSaleId(querySaleId );
      update('saleId', querySaleId);
      processBarcode(queryBarcode, querySaleId); // Trigger the function directly
    }
  }, [processBarcode]);

  

    
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
 
 

  const [form, setForm] = useState({
    name: "", 
    barcode: barcode || "", 
    cost_price: "",
    selling_price: "", 
    quantity: 0,
    productid: "",
    supplier_id: 0,
    productQuantity:0,
    description:"",
    reason_id:'',
    saleId:'',
    method:'',
    customerName:'',
    customerPhone:'',
    customerEmail:''
  }); 
 

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) { 
    setForm((prev) => ({ ...prev, [key]: value }));
  } 

  function resetForm() {
     setForm({
        name: "", 
        barcode: "",  
        cost_price: "",
        selling_price: "", 
        productQuantity: 0,
        productid: '',
        supplier_id:0,
        quantity:0,
        description:"",
        reason_id:'',
        saleId:'',
        method:'',
        customerName:'',
        customerPhone:'',
        customerEmail:''
      });
      setBarcode("");
      inputRef.current?.focus();
  } 

  async function handleSubmit() { 
    setError(null);
    setSuccess(null);
    if (!form.reason_id) {
      setError("Please select a return reason");
      return;
    }
    if (!form.productid) {
      setError("Please select a product");
      return;
    }
    if (form.quantity <= 0) {
      setError("Quantity must be greater than zero");
      return;
    } 
    if (form.productQuantity < form.quantity) { 
      setError(`You can only return upto ${form.productQuantity} items of this item`);
      Toast({success:false, msg:`You can only return upto ${form.productQuantity} items of this item`});
      return;
    }
    if (form.barcode.length === 0) {
      form.barcode = barcode;
    }
    
    setSaving(true);

    const swalResult = await Swal.fire({
      title: "Confirm Return",
      text: `Are you sure you want to return ${form.quantity} of ${form.name}?`,    
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, return it!",
      });

    if (!swalResult.isConfirmed) {
      setSaving(false);
      return;
    }
      

    try { 

      const res = await fetch("/api/pos/products/return-items/create", {
        method: "POST",
        body: JSON.stringify(form),
      });

      const response = await res.json();

      if (!res.ok) {
        setError(response.message || "An error occurred while submitting the return.");
        return;
      }
      Swal.fire({
        icon:"success",
        text:response.message||"Return submitted successfully.", 
      });
      setSuccess("Return submitted successfully.");
      resetForm();  

    } catch (err) {
      setError("An error occurred while submitting the return.");
    } finally {
      setSaving(false);
      
    }

  }
  
    const { data, mutate, isLoading } = useSWR(
        "/api/pos/products/return-reasons",
        fetcher
    );

  async function searchProducts(q: string, sale_id = '') {

    if (!q.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    //at least 3chars
    if (q.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const res = await fetch("/api/pos/products", {
      method: "POST",
      body: JSON.stringify({ search: q, greater:1, purpose:'return', saleId:sale_id }),
    });

    const data = await res.json();

    const products: ProductDB[] = data.data || [];

    if (products.length === 0) {
      resetForm();
      Toast({success:false, msg: "No sales record was found!", duration:8000});  
      playAudio();
      return;
    }

    //  Auto-add if exactly one result
    if (products.length === 1) { 
      update("productid", products[0].product_definition_id || "0" );
      update("productQuantity", Number(products[0].quantity_available || "0") );
      populateFields(products[0]);
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setSuggestions(products);
    setShowSuggestions(products.length > 0);
  }
  //searchProducts(barcodeGet??''); ///////////
  
    function playAudio() {
      const audio = new Audio('/uploads/soundshelfstudio-ui-drop-error-521939.mp3');
      audio.currentTime = 0; // Rewind to the start if it was already playing
        audio.volume = 0.1;
        audio.play()
            .then(() => console.log('Audio playing successfully'))
            .catch(error => console.error('Audio playback failed:', error));
    }
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;

    if (suggestions.length === 1) {
      populateFields(suggestions[0]);
    } else if (suggestions.length > 1) {
      setShowSuggestions(true);
    } else {
      // no result ... error sound
    }
  }

  function populateFields(product: ProductDB) {
    setBarcode(product.barcode);
    update("name", product.product_name); 
    update("selling_price", product.price_per_unit);
   // update("quantity", Number(product.quantity_available || 0) );
    update("cost_price", product.cost_price);
    setShowSuggestions(false);
  }
 
    

 
    if (isLoading) return Loading({height:200});
    const alloweds = data?.data || [];
  return (
    <div className="container px-3 pt-3 mb-5">
      <div className="row justify-content-center">
        <div className="col-md-7">
          <div className="card shadow-sm">
            <div className="card-body">
              <h5 className="fw-semibold mb-3">Return an item</h5>
              

              <form onSubmit={handleSubmit}>
                <section className={`part-1 part-s ${part2Active ? 'd-none' :'active'}`}>
                <div className="row"> 

                <div className="col-md-12 position-relative mb-3"> 
                  <label className="form-label">Search Product</label>
                <input
                className="form-control"
                ref={inputRef}
                value={form.barcode ??''}
                autoFocus
                placeholder="Scan or type..."
                onChange={(e) => {
                    setBarcode(e.target.value); 
                    searchProducts(e.target.value, saleId);
                    setForm((prev) => ({ ...prev, barcode: e.target.value }));
                }}
                onKeyDown={handleKeyDown}
                />
                
                    {showSuggestions && suggestions.length > 1 && (
                    <div className="pos-suggestions">
                        {suggestions.map((p) => (
                        <div
                            key={p.barcode}
                            className="suggestion-item"
                            onClick={() => { 
                                populateFields(p);
                                setBarcode(p.barcode);
                                setShowSuggestions(false);
                                update("productid", p.product_definition_id || "0" );
                                update("productQuantity", Number(p.quantity_available || "0") );
                            }}
                        >
                            <strong>{p.product_name}</strong>
                            <span className="float-end">{p.price_per_unit}</span>
                        </div>
                        ))}
                    </div>
                    )}
                </div>
                
                <div className="col-md-12 mb-3">
                    <label>Quantity Returned</label>
                    <input required={true} type='number' name="quantity" className="form-control" 
                     defaultValue={form.quantity} onChange={(e) => update("quantity", Number(e.target.value))} />
                </div>

                
                <div className="col-md-12  mb-3">
                    <label className="d-flex justify-content-between">
                      Return Reason
                      <a className="text-primary" href="/dashboard/products/definitions/return-reasons">Modify Reasons</a>
                      </label>
                    <select required={true} name="reason_id" className="form-control" 
                    defaultValue={form.reason_id}
                    onChange={
                        (e) => update("reason_id", e.target.value)
                    }
                     >
                        <option hidden>Select return reason</option>
                        {
                            alloweds.map((row:any)=>{
                                return <option value={row.id}>{row.name}</option>
                            })
                        }
                    </select>
                </div>
              
                <div className="col-md-12     mb-3">
                    <label>Description</label>
                    <textarea required={true} name="description" className="form-control"  
                    defaultValue={form.description}
                        onChange={(e) => update("description", e.target.value)} />
                </div> 
                 </div>

                 
                {/* Submit */}
                 <div className="mb-3 col-md-6  d-flex justify-content-end">
                <button type="button" className="btn btn-outline-primary w-100" onClick={()=>{
                  setPart2Active(true);
                }} >
                  Continue 
                </button>
                </div>

                 </section>
                 <section className={`part-s part-2 ${part2Active ? 'active' :'d-none'}`}>
                  {/* Custom details */}
                  
            <div className="form-group mb-3">
              <label>Payment Method</label>
              <select name="method" className="form-control" required onChange={(e)=>update('method', e.target.value)}
              defaultValue={form.method} > 
                  <option value="mpesa" key="mpesa">M-pesa</option>
                  <option value="cash" key="cash">Cash</option>
                  <option value="bank"  key="bank" disabled>Bank</option>
                  <option value="paypal" key="pp" disabled>PayPal</option>
              </select>
            </div>
                   <div className="form-group mb-3">
              <label>Customer Name</label> 
              <input placeholder="ie John" required defaultValue={form.customerName} className="form-control" onChange={(e)=>update('customerName', e.target.value)} />
            </div>
            <div className="form-group mb-3">
              <label>Customer Phone</label>
              <input placeholder="" required defaultValue={form.customerPhone}  className="form-control" onChange={(e)=>update('customerPhone', e.target.value)} />
            </div>
            <div className="form-group mb-3">
              <label>Customer Email</label>
              <input placeholder={`Optional`} defaultValue={form.customerEmail} type="email" className="form-control" onChange={(e)=>update('customerEmail', e.target.value)} />
            </div> 
  

                  
                  <div className="d-flex justify-content-between gap-3">
                     
                    <button type="button" className="btn btn-outline-danger w-25" 
                    onClick={()=> setPart2Active(false) }
                    >Back </button>

                    <button type="button" className="btn btn-danger w-50" disabled={saving}
                    onClick={()=> handleSubmit() }
                    >
                      {saving ? "Saving…" : "Confirm & Submit"}
                    </button>
                 

                  </div>
                  
                 </section>
                <div className="col-md-12-mb-2">
                    {/* Messages */}
                    {error && <div className="text-danger small mb-2">{error}</div>}
                    {success && (
                    <div className="text-success small mb-2">{success}</div>
                    )}
                </div> 


               
              </form>


            </div>
          </div>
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


