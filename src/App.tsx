import { useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './App.css';

// Components
import Login from './Login';
import Navigation from './Navigation';
import HomeView from './HomeView';
import EvalSelector from './EvalSelector';
import EvalSaisie from './EvalSaisie';
import EvalStats from './EvalStats';
import MesEvenements from './MesEvenements';
import AdminLogs from './AdminLogs';
import AdminPlayers from './AdminPlayers';
import AdminPerf from './AdminPerf';
import ProfilPerf from './ProfilPerf';

const API = 'https://seme-et-tisse.fr/API/api_volley.php';

export default function PlayerApp() {
  const [user, setUser] = useState<any>(null);
  const [activeTeam, setActiveTeam] = useState<any>(null);
  const [mainView, setMainView] = useState<'home' | 'evaluation' | 'events' | 'admin' | 'profil'>('home');
  const [prevView, setPrevView] = useState<typeof mainView>('home');

  const navigateTo = (view: typeof mainView) => {
    setPrevView(mainView);
    setMainView(view);
  };
  const [adminSubView, setAdminSubView] = useState<'players' | 'logs' | 'perf'>('players');
  const [evalStep, setEvalStep] = useState<'hub' | 'saisie' | 'stats'>('hub');

  const [history, setHistory] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [domaines, setDomaines] = useState<string[]>([]);
  const [selectedForm, setSelectedForm] = useState<{ id: number; name: string; } | null>(null);
  const [toast, setToast] = useState<any>(null);
  const [hasNotification, setHasNotification] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  // ── Mise à jour automatique du service worker ──────────────
  useRegisterSW({
    onNeedRefresh() {
      // Nouvelle version détectée → toast puis rechargement automatique
      setToast({ message: '⬆️ Mise à jour en cours…', type: 'success' });
      setTimeout(() => window.location.reload(), 2500);
    },
    onOfflineReady() {
      setToast({ message: '✅ App disponible hors-ligne', type: 'success' });
      setTimeout(() => setToast(null), 3000);
    },
  });

  // --- LOGIQUE GLOBALE ---
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2000);
  };

  const loadHistory = async (id: number) => {
    try {
      const res = await fetch(`${API}?action=get_player_history&player_id=${id}&t=${Date.now()}`);
      const data = await res.json();
      if (Array.isArray(data)) setHistory(data);
    } catch (err) { console.error('Erreur historique', err); }
  };

  const handleLogout = () => {
    localStorage.removeItem('jsa_user');
    setUser(null);
    setMainView('home');
  };

  // ── OneSignal : demande permission + sauvegarde Player ID ──
  const saveOsId = async (userId: number, subId: string) => {
    try {
      await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_onesignal_id', player_id: userId, onesignal_id: subId }),
      });
    } catch { /* silencieux */ }
  };

  const initOneSignalForUser = (userId: number) => {
    const win = window as any;
    win.OneSignalDeferred = win.OneSignalDeferred || [];
    win.OneSignalDeferred.push(async (OS: any) => {
      try {
        // Demande la permission si nécessaire
        if (!OS.Notifications?.permission) {
          await OS.Slidedown?.promptPush();
        }
        // Sauvegarder l'ID dès qu'il est disponible
        const subId = OS.User?.PushSubscription?.id;
        if (subId) await saveOsId(userId, subId);

        // Écouter les changements (acceptation différée)
        OS.User?.PushSubscription?.addEventListener('change', async () => {
          const id = OS.User?.PushSubscription?.id;
          if (id) await saveOsId(userId, id);
        });

        // 🔥 ÉCOUTER LES CLICS SUR LES NOTIFICATIONS
        if (OS.Notifications?.addEventListener) {
          OS.Notifications.addEventListener('click', (event: any) => {
            const notification = event.notification;
            console.log('[OneSignal Notification Click]', notification);

            // Les données sont dans notification.data (object)
            const dataObj = notification?.data || {};
            const type = dataObj.type || dataObj['type']; // essayer les deux formats

            console.log('[OneSignal Data]', { type, dataObj });

            // Rediriger selon le type de notification
            if (type === 'event') {
              setMainView('events');
              showToast('Événement ouvert 📍', 'success');
            } else if (type === 'evaluation') {
              setMainView('evaluation');
              setEvalStep('hub');
              showToast('Évaluations ouvertes 📊', 'success');
            } else if (type === 'bilan') {
              setMainView('events');
              showToast('Bilan de séance 📋', 'success');
            } else {
              // Par défaut, aller à l'accueil
              setMainView('home');
            }
          });
        }
      } catch (e) { console.warn('OneSignal:', e); }
    });
  };

  const registerOneSignalId = (userId: number) => initOneSignalForUser(userId);

  useEffect(() => {
    // Initialisation
    fetch(`${API}?action=get_teams`).then(r => r.json()).then(setTeams);
    fetch(`${API}?action=get_options`).then(r => r.json()).then(setDomaines);

    const saved = localStorage.getItem('jsa_user');
    if (saved) {
      const u = JSON.parse(saved);
      setUser(u);
      if (u.all_teams?.length > 0) setActiveTeam(u.all_teams[0]);
      loadHistory(u.id);
      registerOneSignalId(u.id);
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  // --- RENDU CONDITIONNEL ---
  const renderMainContent = () => {
    switch (mainView) {
      case 'home':
        return <HomeView API={API} user={user} activeTeam={activeTeam} history={history} domaines={domaines} showToast={showToast} loadHistory={loadHistory} />;
      
      case 'evaluation':
        if (evalStep === 'hub') return (
          <EvalSelector API={API} user={user}
            onSelect={(id, name) => { setSelectedForm({ id, name }); setEvalStep('saisie'); }}
            onViewStats={(id, name) => { setSelectedForm({ id, name }); setEvalStep('stats'); }}
          />
        );
        if (evalStep === 'saisie' && selectedForm) return (
          <EvalSaisie user={user} formId={selectedForm.id} formName={selectedForm.name} API={API} onBack={() => setEvalStep('hub')} />
        );
        if (evalStep === 'stats' && selectedForm) return (
          <EvalStats user={user} formId={selectedForm.id} formName={selectedForm.name} API={API} onBack={() => setEvalStep('hub')} />
        );
        return null;

      case 'events':
        return <MesEvenements user={user} API={API} onNotificationChange={setHasNotification} />;

      case 'profil':
        return <ProfilPerf user={user} API={API} onBack={() => setMainView(prevView)} showToast={showToast}
          onUserUpdate={(u) => { setUser(u); localStorage.setItem('jsa_user', JSON.stringify(u)); }} />;

      case 'admin':
        return (
          <div className="view-fade">
            <div className="admin-tabs">
              <button className={adminSubView === 'players' ? 'btn-tab active' : 'btn-tab'} onClick={() => setAdminSubView('players')}>👥 Joueurs</button>
              <button className={adminSubView === 'perf'    ? 'btn-tab active' : 'btn-tab'} onClick={() => setAdminSubView('perf')}>📊 Métriques</button>
              <button className={adminSubView === 'logs'    ? 'btn-tab active' : 'btn-tab'} onClick={() => setAdminSubView('logs')}>📜 Logs</button>
            </div>
            {adminSubView === 'logs'    && <AdminLogs API={API} onBack={() => setMainView('home')} />}
            {adminSubView === 'perf'    && <AdminPerf API={API} showNotification={showToast} />}
            {adminSubView === 'players' && <AdminPlayers API={API} teams={teams} showNotification={showToast} />}
          </div>
        );
      default: return null;
    }
  };

  if (!user) return <Login API={API} onLogin={(u) => {
    localStorage.setItem('jsa_user', JSON.stringify(u)); // persister la session
    setUser(u);
    if (u.all_teams?.length) setActiveTeam(u.all_teams[0]);
    loadHistory(u.id);
    registerOneSignalId(u.id);
  }} teams={teams} showNotification={showToast} />;

  return (
    <div className="app-main">
      <Navigation 
        user={user} activeTeam={activeTeam} setActiveTeam={setActiveTeam} 
        mainView={mainView} setMainView={setMainView} setEvalStep={setEvalStep}
        deferredPrompt={deferredPrompt} handleInstallClick={() => deferredPrompt?.prompt()}
        handleLogout={handleLogout} hasNotification={hasNotification} showToast={showToast}
        onOpenProfil={() => navigateTo('profil')}
      />

      <main className="content-container">
        {renderMainContent()}
      </main>

      {toast && (
        <div className={`jsa-toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>
          <div className="toast-content">{toast.message}</div>
          <div className="toast-progress-bar"></div>
        </div>
      )}
    </div>
  );
}