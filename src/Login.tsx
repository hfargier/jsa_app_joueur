import { useState } from 'react';
import './App.css';

// Interface pour le typage et le lien avec App.tsx
interface LoginProps {
  API: string;
  onLogin: (user: any) => void;
  teams: any[];
  showNotification: (message: string, type?: 'success' | 'error') => void;
}

/**
 * Composant de gestion de l'accès (Connexion / Inscription)
 * Les actions sont logguées côté serveur dans la table JSA_LOGS
 */
export default function Login({ API, onLogin, showNotification }: LoginProps) {
  const [isRegistering, setIsRegistering] = useState(false);

  // États pour la connexion et l'inscription
  const [loginData, setLoginData] = useState({ pseudo: '', password: '' });
  const [regData, setRegData] = useState({
    prenom: '',
    nom: '',
    pseudo: '',
    password: '',
    telephone: '',
  });

  // Gestion de la Connexion
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', ...loginData }),
      });

      if (!res.ok) throw new Error(`Erreur serveur: ${res.status}`);

      const data = await res.json();

      if (data.status === 'success') {
        showNotification(`Bienvenue ${data.user.prenom} !`, 'success');
        onLogin(data.user);
      } else {
        showNotification('Erreur : ' + data.message, 'error');
      }
    } catch (err) {
      showNotification('Erreur de connexion au serveur', 'error');
      console.error('Login Error:', err);
    }
  };

  // Gestion de l'Inscription
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // On envoie les données sans team_id. Côté PHP, le joueur sera créé sans équipe (ou équipe par défaut)
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register_player', ...regData }),
      });

      if (!res.ok) throw new Error(`Erreur serveur: ${res.status}`);

      const data = await res.json();

      if (data.status === 'success') {
        showNotification(
          'Compte créé ! Ton coach validera ton équipe prochainement.',
          'success'
        );

        setTimeout(() => {
          setIsRegistering(false);
        }, 300);
      } else {
        showNotification(
          'Erreur : ' + (data.message || 'Échec inscription'),
          'error'
        );
      }
    } catch (err) {
      showNotification('Impossible de contacter le serveur', 'error');
      console.error('Register Error:', err);
    }
  };

  return (
    <div className="container view-fade">
      <div className="card login-card">
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <img src="./logo_jsa_tigre.png" alt="Logo" className="nav-logo" />
        </div>

        {!isRegistering ? (
          /* FORMULAIRE DE CONNEXION */
          <form onSubmit={handleLogin}>
            <h2 className="yellow">CONNEXION</h2>
            <input
              className="input-field"
              placeholder="Pseudo"
              autoComplete="username"
              value={loginData.pseudo}
              onChange={(e) =>
                setLoginData({ ...loginData, pseudo: e.target.value })
              }
              required
            />
            <input
              className="input-field"
              type="password"
              placeholder="Mot de passe"
              autoComplete="current-password"
              value={loginData.password}
              onChange={(e) =>
                setLoginData({ ...loginData, password: e.target.value })
              }
              required
            />
            <button type="submit" className="btn-submit">
              SE CONNECTER
            </button>
            <p className="switch-auth" onClick={() => setIsRegistering(true)}>
              Pas de compte ?{' '}
              <span className="yellow" style={{ cursor: 'pointer' }}>
                S'inscrire
              </span>
            </p>
          </form>
        ) : (
          /* FORMULAIRE D'INSCRIPTION */
          <form onSubmit={handleRegister}>
            <h2 className="yellow">INSCRIPTION</h2>
            <div className="input-row" style={{ display: 'flex', gap: '10px' }}>
              <input
                className="input-field"
                placeholder="Prénom"
                value={regData.prenom}
                onChange={(e) =>
                  setRegData({ ...regData, prenom: e.target.value })
                }
                required
              />
              <input
                className="input-field"
                placeholder="Nom"
                value={regData.nom}
                onChange={(e) =>
                  setRegData({ ...regData, nom: e.target.value })
                }
                required
              />
            </div>
            <input
              className="input-field"
              placeholder="Pseudo"
              value={regData.pseudo}
              onChange={(e) =>
                setRegData({ ...regData, pseudo: e.target.value })
              }
              required
            />
            <input
              className="input-field"
              type="password"
              placeholder="Mot de passe"
              autoComplete="new-password"
              value={regData.password}
              onChange={(e) =>
                setRegData({ ...regData, password: e.target.value })
              }
              required
            />
            <input
              className="input-field"
              type="tel"
              placeholder="Téléphone"
              value={regData.telephone}
              onChange={(e) =>
                setRegData({ ...regData, telephone: e.target.value })
              }
            />

            <p
              style={{
                fontSize: '0.75rem',
                color: '#888',
                fontStyle: 'italic',
                marginBottom: '15px',
                textAlign: 'center',
              }}
            >
              Ton équipe te sera attribuée par l'administrateur après validation
              de ton compte.
            </p>

            <button type="submit" className="btn-submit">
              CRÉER MON COMPTE
            </button>
            <p className="switch-auth" onClick={() => setIsRegistering(false)}>
              Déjà un compte ?{' '}
              <span className="yellow" style={{ cursor: 'pointer' }}>
                Se connecter
              </span>
            </p>
          </form>
        )}
      </div>

      <style>{`
        .switch-auth { margin-top: 15px; font-size: 0.8rem; color: #888; text-align: center; }
        .yellow { color: #ffcc00; }
        .input-field { 
          width: 100%; 
          padding: 10px; 
          margin-bottom: 10px; 
          background: #222; 
          border: 1px solid #444; 
          color: white; 
          border-radius: 5px; 
          box-sizing: border-box; 
          font-family: inherit;
        }
        .input-field:focus {
          border-color: #ffcc00;
          outline: none;
        }
        .btn-submit { 
          width: 100%; 
          padding: 12px; 
          background: #ffcc00; 
          color: black; 
          font-weight: bold; 
          border: none; 
          border-radius: 5px; 
          cursor: pointer; 
          transition: transform 0.1s;
        }
        .btn-submit:active {
          transform: scale(0.98);
        }
      `}</style>
    </div>
  );
}
