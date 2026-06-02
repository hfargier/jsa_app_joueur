import { Home, BarChart2, CalendarDays, Settings } from 'lucide-react';
import './Navigation.css';

interface NavigationProps {
  user: any;
  activeTeam: any;
  setActiveTeam: (team: any) => void;
  mainView: string;
  setMainView: (view: any) => void;
  setEvalStep: (step: any) => void;
  deferredPrompt: any;
  handleInstallClick: () => void;
  handleLogout: () => void;
  hasNotification: boolean;
  showToast: (m: string, t: any) => void;
  onOpenProfil: () => void;
}

const NAV_TABS = [
  { id: 'home',       label: 'Séance',   Icon: Home },
  { id: 'evaluation', label: 'Auto-éval', Icon: BarChart2 },
  { id: 'events',     label: 'Planning',  Icon: CalendarDays },
] as const;

export default function Navigation({
  user, activeTeam, setActiveTeam, mainView, setMainView, setEvalStep,
  deferredPrompt, handleInstallClick, handleLogout, hasNotification, showToast,
  onOpenProfil,
}: NavigationProps) {

  const isAdmin = user.role === 'admin' || user.pseudo === 'coach';

  const handleTab = (id: string) => {
    setMainView(id);
    if (id === 'evaluation') setEvalStep('hub');
  };

  return (
    <>
      {/* ─── HEADER MINIMALISTE ─── */}
      <header className="main-header">
        <div className="nav-brand">
          <img src="./logo_jsa_tigre.png" alt="JSA" className="nav-logo" />
          <div className="nav-user-meta">
            <button className="nav-user-name nav-user-btn" onClick={onOpenProfil}>
              {user.prenom} {user.nom.toUpperCase()}
            </button>
            {user.all_teams?.length > 0 ? (
              <select
                className="nav-team-select"
                value={activeTeam?.id || ''}
                onChange={e => {
                  const selected = user.all_teams.find((t: any) => t.id === parseInt(e.target.value));
                  setActiveTeam(selected);
                  showToast(`Équipe : ${selected.nom_equipe}`, 'success');
                }}
              >
                {user.all_teams.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.nom_equipe}</option>
                ))}
              </select>
            ) : (
              <span className="nav-no-team">Sans équipe</span>
            )}
          </div>
        </div>

        <div className="nav-header-actions">
          {deferredPrompt && (
            <button className="btn-install-pwa" onClick={handleInstallClick}>
              ⬇ App
            </button>
          )}
          <button className="btn-deconnexion" onClick={handleLogout}>
            Quitter
          </button>
        </div>
      </header>

      {/* ─── BOTTOM TAB BAR ─── */}
      <nav className="bottom-tab-bar">
        {NAV_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`tab-item ${mainView === id ? 'active' : ''}`}
            onClick={() => handleTab(id)}
          >
            <span className="tab-icon-wrap">
              <Icon size={22} strokeWidth={mainView === id ? 2.5 : 1.8} />
              {id === 'events' && hasNotification && <span className="tab-badge" />}
            </span>
            <span className="tab-label">{label}</span>
          </button>
        ))}

        {isAdmin && (
          <button
            className={`tab-item ${mainView === 'admin' ? 'active' : ''}`}
            onClick={() => handleTab('admin')}
          >
            <span className="tab-icon-wrap">
              <Settings size={22} strokeWidth={mainView === 'admin' ? 2.5 : 1.8} />
            </span>
            <span className="tab-label">Admin</span>
          </button>
        )}
      </nav>
    </>
  );
}
