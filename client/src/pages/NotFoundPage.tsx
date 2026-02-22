import { useNavigate } from 'react-router-dom';
import { Home } from 'lucide-react';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-center h-screen bg-bg-primary">
      <div className="text-center">
        <h1 className="font-heading text-6xl font-bold text-text-muted mb-4">404</h1>
        <p className="text-text-secondary text-lg mb-6">Page not found</p>
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 px-5 py-2.5 bg-accent-teal text-bg-primary font-semibold text-sm rounded-lg hover:opacity-90 transition-opacity duration-150 mx-auto"
        >
          <Home className="w-4 h-4" />
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}
