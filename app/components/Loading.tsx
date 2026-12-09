interface ComponentProps {
  height?: number; // The '?' makes this prop optional
}

export function MiniLoading({ height = 200 }: ComponentProps) {
  return (
    <div className="center-container">
      <div className="centered-div">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    </div>
  );
}
 
export default function Loading({ height = 200 }: ComponentProps) {
  return(
    <main className="d-flex justify-content-center align-items-center vh-100">
      <div className="spinner-border text-primary" role="status">
        <span className="visually-hidden">Loading...</span>
      </div>
    </main>
  );
  return (
    <main className="page-container" role="status" aria-busy="true" aria-label="Loading content">
    
    <div className="skeleton-header shimmer"></div>
 
    <div className="grid-cards">
      <div className="shimmer-card">
        <div className="shimmer-card-image shimmer"></div>
        <div className="card-profile">
          <div className="avatar shimmer"></div>
          <div className="text-group">
            <div className="line medium shimmer"></div>
            <div className="line short shimmer"></div>
          </div>
        </div>
        <div className="line shimmer"></div>
        <div className="line short shimmer"></div>
      </div>

      <div className="card">
        <div className="card-image shimmer"></div>
        <div className="card-profile">
          <div className="avatar shimmer"></div>
          <div className="text-group">
            <div className="line medium shimmer"></div>
            <div className="line short shimmer"></div>
          </div>
        </div>
        <div className="line shimmer"></div>
        <div className="line short shimmer"></div>
      </div>

      <div className="card">
        <div className="card-image shimmer"></div>
        <div className="card-profile">
          <div className="avatar shimmer"></div>
          <div className="text-group">
            <div className="line medium shimmer"></div>
            <div className="line short shimmer"></div>
          </div>
        </div>
        <div className="line shimmer"></div>
        <div className="line short shimmer"></div>
      </div>
    </div>
  </main>
  );
}
