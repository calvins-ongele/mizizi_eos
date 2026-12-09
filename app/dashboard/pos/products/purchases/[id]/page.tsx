import { getCurrentUser } from "@/app/lib/getCurrentUser"; 

export default async function PurchaseReceiverNote({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return <p>Unauthorized</p>; 
  const prms = await params;

  const res = await fetch(`${process.env.APP_URL}/api/pos/products/purchases/receiver-note/${prms.id}`, {
    cache: "no-store",
    headers: { cookie: `token=${user.token ?? ""}` },
  }); 

  let url = '';
  let ifr = false;
   const type = res.headers.get("x-response-type") || res.headers.get("content-type") || ""; 
    if (type === 'pdf' || (type === 'application/pdf')) { 
      const blob = await res.blob(); 
      url = `/api/pos/products/purchases/receiver-note/${prms.id}`; //URL.createObjectURL(blob); 
      ifr = true; 
       
    } else { 
        url = ""; 
        const data = (await res.json())?.data;
        
    }

  return (
    <div className="container-fluid px-3 pt-2">
      <div className="row">
        <div className="col-md-1 mb-3"></div>

        <div className="col-md-10 mb-3">
          <div className="card">
            <div className="card-body" style={{height:"100%"}}>
              
       
        {ifr && (
            <iframe
                    src={url}
                    width="100%"
                    height="400"
                    title="Receipt PDF"
                    style={{ border: 'none' }}
                    loading="eager"
                    />
               
        )}
        {!ifr && (
            <div className="alert alert-warning mt-3 mb-2">Check out your printer</div>
            )}
 
              
            
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
