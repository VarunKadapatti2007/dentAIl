import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { ErrorBoundary } from './ErrorBoundary';

export function AppShell() {
  const location = useLocation();
  const isViewer = /^\/viewer\//.test(location.pathname);

  return (
    <div className="flex min-h-screen h-screen overflow-hidden bg-bg-primary">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 min-h-0">
        <TopBar />
        <main
          className={isViewer ? 'flex-1 min-h-0 overflow-hidden p-0' : 'flex-1 min-h-0 overflow-x-hidden overflow-y-auto p-6 sm:p-8 lg:p-10'}
        >
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
