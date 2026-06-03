import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import logoUrl from './assets/logo_jsa_tigre.png';
import './Login.css';

declare const __APP_VERSION__: string;

interface LoginProps {
  API: string;
  onLogin: (user: any) => void;
  teams: any[];
  showNotification: (message: string, type?: 'success' | 'error') => void;
}

export default function Login({ API, onLogin, showNotification }: LoginProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [registered, setRegistered]       = useState<string | null>(null); // prénom du nouveau joueur
  const [loading, setLoading]             = useState(false);

  const [loginData, setLoginData] = useState({ pseudo: '', password: '' });
  const [regData, setRegData]     = useState({ prenom: '', nom: '', pseudo: '', password: '', telephone: '' });

  // Confetti au montage de l'écran de bienvenue
  useEffect(() => {
    if (!registered) return;
    confetti({ particleCount: 180, spread: 80, origin: { y: 0.5 }, colors: ['#ffcc00', '#ffffff', '#000000'] });
  }, [registered]);

  // ── Connexion ──────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res  = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'login', ...loginData }) });
      const data = await res.json();
      if (data.status === 'success') {
        showNotification(`Bienvenue ${data.user.prenom} !`, 'success');
        onLogin(data.user);
      } else {
        showNotification(data.message || 'Identifiants incorrects', 'error');
      }
    } catch {
      showNotification('Impossible de contacter le serveur', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Inscription ────────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res  = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'register_player', ...regData }) });
      const data = await res.json();
      if (data.status === 'success') {
        setRegistered(regData.prenom);
      } else {
        showNotification(data.message || 'Échec inscription', 'error');
      }
    } catch {
      showNotification('Impossible de contacter le serveur', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Écran de bienvenue post-inscription ───────────────────
  if (registered) {
    return (
      <div className="login-wrapper view-fade">
        <div className="login-card welcome-card">
          <div className="welcome-logo-wrap">
            <img src={logoUrl} alt="JSA" className="welcome-logo" />
          </div>

          <div className="welcome-emoji">🏐</div>

          <h2 className="welcome-title">
            Bienvenue<br />
            <span className="welcome-name">{registered} !</span>
          </h2>

          <p className="welcome-msg">
            Ton compte a bien été créé.<br />
            Ton coach va t'affecter à ton équipe très prochainement.<br />
            Tu recevras un accès complet dès validation.
          </p>

          <div className="welcome-badge">
            <span>✅ Compte en attente de validation</span>
          </div>

          <button
            className="btn-submit"
            onClick={() => { setRegistered(null); setIsRegistering(false); setRegData({ prenom: '', nom: '', pseudo: '', password: '', telephone: '' }); }}
          >
            SE CONNECTER
          </button>
        </div>
      </div>
    );
  }

  // ── Formulaires connexion / inscription ───────────────────
  return (
    <div className="login-wrapper view-fade">
      <div className="login-card">
        <div className="login-logo-wrap">
          <img src={logoUrl} alt="Logo JSA" className="login-logo" />
          <span className="login-version">{__APP_VERSION__}</span>
        </div>

        {!isRegistering ? (
          /* CONNEXION */
          <form onSubmit={handleLogin}>
            <h2 className="login-title">Connexion</h2>

            <input
              className="input-field"
              name="username"
              placeholder="Pseudo"
              autoComplete="username"
              value={loginData.pseudo}
              onChange={e => setLoginData({ ...loginData, pseudo: e.target.value })}
              required
            />
            <input
              className="input-field"
              type="password"
              name="password"
              placeholder="Mot de passe"
              autoComplete="current-password"
              value={loginData.password}
              onChange={e => setLoginData({ ...loginData, password: e.target.value })}
              required
            />

            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Connexion…' : 'SE CONNECTER'}
            </button>

            <p className="switch-auth">
              Pas encore de compte ?{' '}
              <button type="button" className="switch-link" onClick={() => setIsRegistering(true)}>
                S'inscrire
              </button>
            </p>
          </form>
        ) : (
          /* INSCRIPTION */
          <form onSubmit={handleRegister}>
            <h2 className="login-title">Créer un compte</h2>

            <div className="input-row-2">
              <input
                className="input-field"
                placeholder="Prénom"
                value={regData.prenom}
                onChange={e => setRegData({ ...regData, prenom: e.target.value })}
                required
              />
              <input
                className="input-field"
                placeholder="Nom"
                value={regData.nom}
                onChange={e => setRegData({ ...regData, nom: e.target.value })}
                required
              />
            </div>

            <input
              className="input-field"
              placeholder="Pseudo (identifiant de connexion)"
              value={regData.pseudo}
              onChange={e => setRegData({ ...regData, pseudo: e.target.value })}
              required
            />
            <input
              className="input-field"
              type="password"
              placeholder="Mot de passe"
              autoComplete="new-password"
              value={regData.password}
              onChange={e => setRegData({ ...regData, password: e.target.value })}
              required
            />
            <input
              className="input-field"
              type="tel"
              placeholder="Téléphone"
              value={regData.telephone}
              onChange={e => setRegData({ ...regData, telephone: e.target.value })}
            />

            <p className="register-hint">
              Ton équipe te sera attribuée par ton coach après validation de ton compte.
            </p>

            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Création…' : 'CRÉER MON COMPTE'}
            </button>

            <p className="switch-auth">
              Déjà un compte ?{' '}
              <button type="button" className="switch-link" onClick={() => setIsRegistering(false)}>
                Se connecter
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
