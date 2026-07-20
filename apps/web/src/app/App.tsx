import { BarChart3, Database, Hammer, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { DatasetLoader } from '../features/datasets/DatasetLoader';
import { ProfileView } from '../features/profiling/ProfileView';
import { VisualBuilder } from '../features/visual-builder/VisualBuilder';
import { useWorkspace } from '../state/workspace';

type View = 'profile' | 'builder';

export function App() {
  const [view, setView] = useState<View>('profile');
  const { dataset, sourceStatus, error, reset } = useWorkspace();
  if (!dataset)
    return (
      <div>
        {sourceStatus === 'error' && (
          <div className="fixed inset-x-0 top-4 z-20 mx-auto max-w-xl px-4">
            <div className="error-banner shadow-panel" role="alert">
              {error}
            </div>
          </div>
        )}
        <DatasetLoader />
      </div>
    );
  return (
    <div className="flex h-screen min-w-[1050px] overflow-hidden bg-slate-100">
      <aside className="flex w-[78px] shrink-0 flex-col items-center bg-ink py-4 text-slate-300">
        <div
          className="grid h-11 w-11 place-items-center rounded-xl bg-forge-500 text-white shadow-lg shadow-teal-950/30"
          aria-label="MetricForge"
        >
          <Hammer size={22} />
        </div>
        <nav
          className="mt-8 flex w-full flex-col items-center gap-2"
          aria-label="Workspace navigation"
        >
          <NavButton label="Profile" active={view === 'profile'} onClick={() => setView('profile')}>
            <Database size={20} />
          </NavButton>
          <NavButton label="Build" active={view === 'builder'} onClick={() => setView('builder')}>
            <BarChart3 size={20} />
          </NavButton>
        </nav>
        <div className="mt-auto flex flex-col items-center gap-3">
          <div
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5"
            title="Browser-local privacy"
          >
            <ShieldCheck size={18} />
          </div>
          <button
            className="nav-button"
            aria-label="Close dataset"
            title="Close dataset"
            onClick={() => {
              reset();
              setView('profile');
            }}
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>
      {view === 'profile' ? <ProfileView /> : <VisualBuilder />}
    </div>
  );
}

function NavButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className={`nav-button ${active ? 'nav-button-active' : ''}`}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      title={label}
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}
