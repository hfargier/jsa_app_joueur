import React from 'react';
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
}

export default function Navigation({
  user, activeTeam, setActiveTeam, mainView, setMainView, setEvalStep,
  deferredPrompt, handleInstallClick, handleLogout, hasNotification, showToast
}: NavigationProps) {
  return (
    <header className="main-header">
      <div className="header-top-row">
        <div className="nav-brand">
          <img src="./logo_jsa_tigre.png" alt="Logo" className="nav-logo" />
          <div className="nav-user-meta">
            <span className="nav-user-name">{user.prenom} {user.nom}</span>
            <div className="team-switcher">
              {user.all_teams && user.all_teams.length > 0 ? (
                <select
                  className="nav-team-select"
                  value={activeTeam?.id || ''}
                  onChange={(e) => {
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
                <span className="nav-user-team" style={{ color: '#ff4444' }}>Sans équipe</span>
              )}
            </div>
          </div>
        </div>
        <div className="header-right-actions">
          {deferredPrompt && (
            <button className="btn-install-pwa" onClick={handleInstallClick}>INSTALLER</button>
          )}
          <button className="btn-deconnexion" onClick={handleLogout}>DÉCONNEXION</button>
        </div>
      </div>

      <nav className="header-nav-bar">
        <button className={mainView === 'home' ? 'nav-link active' : 'nav-link'} onClick={() => setMainView('home')}>
          MA SÉANCE
        </button>
        <button className={mainView === 'evaluation' ? 'nav-link active' : 'nav-link'} onClick={() => { setMainView('evaluation'); setEvalStep('hub'); }}>
          AUTO-EVAL
        </button>
        <button className={mainView === 'events' ? 'nav-link active' : 'nav-link'} onClick={() => setMainView('events')} style={{ position: 'relative' }}>
          MES ÉVÉNEMENTS
          {hasNotification && <span className="nav-badge-notify">!</span>}
        </button>
        {(user.role === 'admin' || user.pseudo === 'coach') && (
          <button className={mainView === 'admin' ? 'nav-link admin active' : 'nav-link admin'} onClick={() => setMainView('admin')}>
            ⚙️ ADMIN
          </button>
        )}
      </nav>
    </header>
  );
}