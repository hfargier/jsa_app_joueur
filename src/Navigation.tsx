import { useState } from 'react';
import { Home, BarChart2, CalendarDays, Settings, X } from 'lucide-react';
import logoUrl from './assets/logo_jsa_tigre.png';
import './Navigation.css';

declare const __APP_VERSION__: string;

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

// ── Détection plateforme ──────────────────────────────────
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isAndroidChrome = () =>
  /android/i.test(navigator.userAgent) && /chrome/i.test(navigator.userAgent);

const isStandalone = () =>
  ('standalone' in navigator && (navigator as any).standalone === true) ||
  window.matchMedia('(display-mode: standalone)').matches;

// ── Sheet instructions Android ────────────────────────────
function AndroidInstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="ios-overlay" onClick={onClose}>
      <div className="ios-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-sheet-handle" />
        <button className="ios-close" onClick={onClose}><X size={16} /></button>
        <p className="ios-title">Installer l'app JSA</p>
        <p className="ios-subtitle">La fenêtre d'installation automatique n'est plus disponible. Installe l'app manuellement en 2 secondes :</p>
        <ol className="ios-steps">
          <li>
            <span className="ios-step-icon">1</span>
            <span>Appuie sur le menu <strong>⋮</strong> en haut à droite de Chrome</span>
          </li>
          <li>
            <span className="ios-step-icon">2</span>
            <span>Appuie sur <strong>"Ajouter à l'écran d'accueil"</strong> ou <strong>"Installer l'application"</strong></span>
          </li>
          <li>
            <span className="ios-step-icon">3</span>
            <span>Appuie sur <strong>"Installer"</strong> pour confirmer</span>
          </li>
        </ol>
        <div className="ios-arrow-hint">↑ Regarde le menu en haut à droite</div>
      </div>
    </div>
  );
}

// ── Composant instructions iOS ────────────────────────────
function IosInstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="ios-overlay" onClick={onClose}>
      <div className="ios-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-sheet-handle" />
        <button className="ios-close" onClick={onClose}><X size={16} /></button>

        <p className="ios-title">Installer l'app JSA</p>
        <p className="ios-subtitle">Ajoute l'application sur ton écran d'accueil pour un accès rapide, même sans connexion.</p>

        <ol className="ios-steps">
          <li>
            <span className="ios-step-icon">1</span>
            <span>Appuie sur <strong>Partager</strong> <span className="ios-share-icon">⎋</span> en bas de Safari</span>
          </li>
          <li>
            <span className="ios-step-icon">2</span>
            <span>Fais défiler et appuie sur <strong>"Sur l'écran d'accueil"</strong></span>
          </li>
          <li>
            <span className="ios-step-icon">3</span>
            <span>Appuie sur <strong>"Ajouter"</strong> en haut à droite</span>
          </li>
        </ol>

        <div className="ios-arrow-hint">↓ Regarde en bas de ton écran</div>
      </div>
    </div>
  );
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────
export default function Navigation({
  user, activeTeam, setActiveTeam, mainView, setMainView, setEvalStep,
  deferredPrompt, handleInstallClick, handleLogout, hasNotification, showToast,
  onOpenProfil,
}: NavigationProps) {

  const isAdmin = user.role === 'admin' || user.pseudo === 'coach';
  const [iosSheetOpen, setIosSheetOpen]         = useState(false);
  const [androidSheetOpen, setAndroidSheetOpen] = useState(false);

  const standalone         = isStandalone();
  const showIosInstall     = isIos() && !standalone;
  const showAndroidInstall = isAndroidChrome() && !standalone; // toujours visible sur Android

  const handleTab = (id: string) => {
    setMainView(id);
    if (id === 'evaluation') setEvalStep('hub');
  };

  return (
    <>
      {/* ─── HEADER ─── */}
      <header className="main-header">
        <div className="nav-brand">
          <div className="nav-logo-wrap">
            <img src={logoUrl} alt="JSA" className="nav-logo" />
            <span className="nav-version">v{__APP_VERSION__}</span>
          </div>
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
          {/* Android Chrome */}
          {showAndroidInstall && (
            deferredPrompt ? (
              <button className="btn-install-pwa" onClick={handleInstallClick}>⬇ App</button>
            ) : (
              <button className="btn-install-pwa" onClick={() => setAndroidSheetOpen(true)}>⬇ App</button>
            )
          )}
          {/* iOS Safari */}
          {showIosInstall && (
            <button className="btn-install-pwa" onClick={() => setIosSheetOpen(true)}>⬇ App</button>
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

      {/* ─── SHEETS INSTALL ─── */}
      {iosSheetOpen     && <IosInstallSheet     onClose={() => setIosSheetOpen(false)} />}
      {androidSheetOpen && <AndroidInstallSheet onClose={() => setAndroidSheetOpen(false)} />}
    </>
  );
}
