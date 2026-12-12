interface ComponentProps {
  height?: number; 
  text?:string
}

export function MiniLoading({ text = '' }: ComponentProps) {
  return (
    <div className="center-container">
      <div className="centered-div">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <div className="mx-2">{text}</div>
      </div>
    </div>
  );
}
 
export default function Loading({  text = '' }: ComponentProps) {
  return(
    <main className="d-flex justify-content-center align-items-center vh-100">
      <div className="spinner-border text-primary" role="status">
        <span className="visually-hidden">Loading...</span>
      </div>
      <div className="mx-2">{text}</div>
    </main>
  );
  
}
