import { useState, useEffect, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { ArrowLeft, Plus, TrendingUp, X, Phone, Pencil, Check, Bell, BellOff, BellRing } from 'lucide-react';
import './ProfilPerf.css';

// ─── TYPES ────────────────────────────────────────────────
interface Metrique {
  id: number;
  key_name: string;
  label: string;
  unit: string;
  icon: string;
  step: number;
  placeholder: string;
}

interface PerfValue {
  id: number;
  metrique_id: number;
  valeur: number;
  date_mesure: string;
}

interface ProfilPerfProps {
  user: any;
  API: string;
  onBack: () => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
  onUserUpdate: (updatedUser: any) => void;
}

// Clés fixes pour le calcul des détentes
const KEY_REACH   = 'reach';
const KEY_ATT     = 'hauteur_attaque';
const KEY_BLOC    = 'hauteur_bloc';

// ─── COMPOSANT ────────────────────────────────────────────
export default function ProfilPerf({ user, API, onBack, showToast, onUserUpdate }: ProfilPerfProps) {
  const [metriques, setMetriques]   = useState<Metrique[]>([]);
  const [values, setValues]         = useState<PerfValue[]>([]);
  const [loading, setLoading]       = useState(false);
  const [editingId, setEditingId]   = useState<number | null>(null);
  const [chartId, setChartId]       = useState<number | null>(null);
  const [editValue, setEditValue]   = useState('');
  const [editDate, setEditDate]     = useState(new Date().toISOString().split('T')[0]);

  // Téléphone
  const [phoneEditing, setPhoneEditing] = useState(false);
  const [phoneValue, setPhoneValue]     = useState<string>(user.telephone ?? '');

  // OneSignal
  type NotifStatus = 'loading' | 'unavailable' | 'blocked' | 'inactive' | 'active';
  const [notifStatus, setNotifStatus]   = useState<NotifStatus>('loading');
  const [notifLoading, setNotifLoading] = useState(false);
  const [syncLog, setSyncLog]           = useState<string | null>(null);

  // ── Chargement ───────────────────────────────────────────
  const loadAll = async () => {
    setLoading(true);
    try {
      const [mRes, vRes] = await Promise.all([
        fetch(`${API}?action=get_perf_metriques&actif=1&t=${Date.now()}`),
        fetch(`${API}?action=get_player_perf&player_id=${user.id}&t=${Date.now()}`),
      ]);
      const mData = await mRes.json();
      const vData = await vRes.json();
      if (Array.isArray(mData)) setMetriques(mData);
      if (Array.isArray(vData)) {
        setValues(vData.sort((a: PerfValue, b: PerfValue) =>
          new Date(a.date_mesure).getTime() - new Date(b.date_mesure).getTime()
        ));
      }
    } catch { showToast('Erreur de chargement', 'error'); }
    finally   { setLoading(false); }
  };

  useEffect(() => { loadAll(); checkNotifStatus(); }, [user.id]);

  // ── OneSignal : re-sync manuel (debug) ───────────────────
  const resyncOnesignal = () => {
    setSyncLog('Recherche de l\'ID OneSignal…');
    const win = window as any;
    win.OneSignalDeferred = win.OneSignalDeferred || [];
    win.OneSignalDeferred.push(async (OS: any) => {
      const subId = OS.User?.PushSubscription?.id;
      const optIn = OS.User?.PushSubscription?.optedIn;
      const perm  = OS.Notifications?.permission;
      if (!subId) {
        setSyncLog(`❌ Aucun ID trouvé (permission=${perm}, optedIn=${optIn})`);
        return;
      }
      setSyncLog(`ID trouvé : ${subId.substring(0, 16)}… — Envoi en cours…`);
      try {
        const res    = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_onesignal_id', player_id: user.id, onesignal_id: subId }),
        });
        const result = await res.json();
        if (result.status === 'success') {
          setSyncLog(`✅ Sauvegardé ! (${subId.substring(0, 16)}…)`);
          checkNotifStatus();
        } else {
          setSyncLog(`❌ Erreur API : ${result.message}`);
        }
      } catch (e: any) {
        setSyncLog(`❌ Erreur réseau : ${e.message}`);
      }
    });
    setTimeout(() => {
      setSyncLog(prev => prev === 'Recherche de l\'ID OneSignal…' ? '❌ SDK non chargé' : prev);
    }, 4000);
  };

  // ── OneSignal : lecture du statut (via queue) ────────────
  const checkNotifStatus = () => {
    const win = window as any;
    win.OneSignalDeferred = win.OneSignalDeferred || [];
    win.OneSignalDeferred.push((OS: any) => {
      try {
        const permission = OS.Notifications?.permission;
        const optedIn    = OS.User?.PushSubscription?.optedIn;
        if (permission === 'denied')  setNotifStatus('blocked');
        else if (optedIn === true)    setNotifStatus('active');
        else                          setNotifStatus('inactive');
      } catch { setNotifStatus('unavailable'); }
    });
    // Fallback si SDK non chargé après 3s
    setTimeout(() => {
      if (!(window as any).OneSignal) setNotifStatus('unavailable');
    }, 3000);
  };

  // ── OneSignal : activer / désactiver ─────────────────────
  const toggleNotif = () => {
    if (notifStatus === 'unavailable' || notifStatus === 'blocked') return;
    setNotifLoading(true);
    const win = window as any;
    win.OneSignalDeferred = win.OneSignalDeferred || [];
    win.OneSignalDeferred.push(async (OS: any) => {
      try {
        if (notifStatus === 'active') {
          await OS.User?.PushSubscription?.optOut();
          setNotifStatus('inactive');
          showToast('Notifications désactivées');
        } else {
          if (OS.Notifications?.permission !== 'granted') {
            await OS.Slidedown?.promptPush();
          }
          await OS.User?.PushSubscription?.optIn();
          const subId = OS.User?.PushSubscription?.id;
          if (subId) {
            await fetch(API, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'save_onesignal_id', player_id: user.id, onesignal_id: subId }),
            });
          }
          setNotifStatus('active');
          showToast('Notifications activées !');
        }
      } catch { showToast('Erreur notifications', 'error'); }
      finally  { setNotifLoading(false); }
    });
  };

  // ── Sauvegarde téléphone ──────────────────────────────────
  const savePhone = async () => {
    setLoading(true);
    try {
      const res    = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_player_phone', player_id: user.id, telephone: phoneValue }),
      });
      const result = await res.json();
      if (result.status === 'success') {
        showToast('Numéro mis à jour !');
        setPhoneEditing(false);
        const updated = { ...user, telephone: phoneValue };
        localStorage.setItem('jsa_user', JSON.stringify(updated));
        onUserUpdate(updated);
      } else {
        showToast('Erreur de mise à jour', 'error');
      }
    } catch {
      showToast('Erreur de connexion', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Dernière valeur par métrique ─────────────────────────
  const latestPer = useMemo(() => {
    const map = new Map<number, { value: number; date: string }>();
    for (const v of values) {
      map.set(v.metrique_id, { value: v.valeur, date: v.date_mesure });
    }
    return map;
  }, [values]);

  // ── Détentes calculées (si métriques reach/att/bloc présentes) ──
  const detentes = useMemo(() => {
    const mReach = metriques.find(m => m.key_name === KEY_REACH);
    const mAtt   = metriques.find(m => m.key_name === KEY_ATT);
    const mBloc  = metriques.find(m => m.key_name === KEY_BLOC);
    const reach  = mReach ? latestPer.get(mReach.id)?.value : undefined;
    const att    = mAtt   ? latestPer.get(mAtt.id)?.value   : undefined;
    const bloc   = mBloc  ? latestPer.get(mBloc.id)?.value  : undefined;
    return {
      attaque: reach !== undefined && att  !== undefined ? att  - reach : null,
      bloc:    reach !== undefined && bloc !== undefined ? bloc - reach : null,
    };
  }, [metriques, latestPer]);

  // ── Données graph pour une métrique ──────────────────────
  const chartDataFor = (metriqueId: number) =>
    values
      .filter(v => v.metrique_id === metriqueId)
      .map(v => ({
        date: new Date(v.date_mesure).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
        val:  v.valeur,
      }));

  // ── Ouvrir édition ────────────────────────────────────────
  const openEdit = (m: Metrique) => {
    if (editingId === m.id) { setEditingId(null); return; }
    setEditingId(m.id);
    setChartId(null);
    setEditValue(latestPer.get(m.id)?.value.toString() ?? '');
    setEditDate(new Date().toISOString().split('T')[0]);
  };

  // ── Toggle graph ──────────────────────────────────────────
  const toggleChart = (m: Metrique) => {
    setChartId(prev => prev === m.id ? null : m.id);
    if (editingId === m.id) setEditingId(null);
  };

  // ── Sauvegarde ────────────────────────────────────────────
  const handleSave = async (m: Metrique) => {
    if (!editValue) { showToast('Valeur vide', 'error'); return; }
    setLoading(true);
    try {
      const res    = await fetch(API, {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_player_perf',
          player_id: user.id,
          metrique_id: m.id,
          valeur: parseFloat(editValue),
          date_mesure: editDate,
        }),
      });
      const result = await res.json();
      if (result.status === 'success') {
        showToast('Valeur enregistrée !');
        setEditingId(null);
        await loadAll();
      } else { showToast('Erreur enregistrement', 'error'); }
    } catch { showToast('Erreur de connexion', 'error'); }
    finally   { setLoading(false); }
  };

  // ── Reach courant (pour calcul détente inline) ────────────
  const reachMetrique  = metriques.find(m => m.key_name === KEY_REACH);
  const currentReach   = reachMetrique ? latestPer.get(reachMetrique.id)?.value : undefined;

  // ─── RENDER ───────────────────────────────────────────────
  return (
    <div className={`profil-wrapper view-fade ${loading ? 'is-loading' : ''}`}>

      {/* BACK */}
      <button className="btn-back" onClick={onBack}>
        <ArrowLeft size={15} /> Retour
      </button>

      {/* IDENTITÉ */}
      <div className="profil-identity-card card">
        <div className="profil-avatar">{user.prenom?.[0]}{user.nom?.[0]}</div>
        <div className="profil-identity-info">
          <h2 className="profil-fullname">{user.prenom} {user.nom.toUpperCase()}</h2>
          <span className="profil-pseudo">@{user.pseudo}</span>
          {user.all_teams?.length > 0 && (
            <div className="profil-teams">
              {user.all_teams.map((t: any) => (
                <span key={t.id} className="profil-team-badge">{t.nom_equipe}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TÉLÉPHONE */}
      <div className="phone-row card">
        <div className="phone-icon"><Phone size={16} /></div>
        <div className="phone-content">
          {phoneEditing ? (
            <div className="phone-edit-wrap">
              <input
                type="tel"
                className="phone-input"
                value={phoneValue}
                placeholder="06 XX XX XX XX"
                onChange={e => setPhoneValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && savePhone()}
                autoFocus
              />
              <button className="phone-btn phone-btn--save" onClick={savePhone} disabled={loading}>
                <Check size={14} />
              </button>
              <button className="phone-btn phone-btn--cancel" onClick={() => { setPhoneEditing(false); setPhoneValue(user.telephone ?? ''); }}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="phone-display-wrap">
              <span className="phone-value">
                {phoneValue || <span className="phone-empty">Non renseigné</span>}
              </span>
              <button className="phone-btn phone-btn--edit" onClick={() => setPhoneEditing(true)}>
                <Pencil size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* NOTIFICATIONS */}
      {notifStatus !== 'unavailable' && (
        <><div className="notif-row card">
          <div className={`notif-icon notif-icon--${notifStatus}`}>
            {notifStatus === 'active'   && <BellRing size={16} />}
            {notifStatus === 'inactive' && <Bell size={16} />}
            {notifStatus === 'blocked'  && <BellOff size={16} />}
            {notifStatus === 'loading'  && <Bell size={16} />}
          </div>
          <div className="notif-content">
            <span className="notif-label">Notifications push</span>
            <span className={`notif-status notif-status--${notifStatus}`}>
              {notifStatus === 'active'   && 'Activées ✓'}
              {notifStatus === 'inactive' && 'Non activées'}
              {notifStatus === 'blocked'  && 'Bloquées par le navigateur'}
              {notifStatus === 'loading'  && '…'}
            </span>
          </div>
          {notifStatus === 'blocked' ? (
            <span className="notif-hint">Autorise dans les réglages</span>
          ) : (
            <button
              className={`notif-toggle ${notifStatus === 'active' ? 'notif-toggle--on' : 'notif-toggle--off'}`}
              onClick={toggleNotif}
              disabled={notifLoading || notifStatus === 'loading'}
            >
              {notifStatus === 'active' ? 'Désactiver' : 'Activer'}
            </button>
          )}
        </div>

        {/* BOUTON RE-SYNC + LOG */}
        <button className="notif-resync-btn" onClick={resyncOnesignal}>
          🔄 Re-synchroniser l'appareil
        </button>
        {syncLog && <p className="notif-sync-log">{syncLog}</p>}
        </>
      )}

      {/* DÉTENTES CALCULÉES */}
      {(detentes.attaque !== null || detentes.bloc !== null) && (
        <div className="detente-row">
          {detentes.attaque !== null && (
            <div className="detente-chip">
              <span className="detente-val">{detentes.attaque} cm</span>
              <span className="detente-lbl">🚀 Détente attaque</span>
            </div>
          )}
          {detentes.bloc !== null && (
            <div className="detente-chip">
              <span className="detente-val">{detentes.bloc} cm</span>
              <span className="detente-lbl">🛡️ Détente bloc</span>
            </div>
          )}
        </div>
      )}

      {/* LISTE DES MÉTRIQUES */}
      {metriques.length === 0 && !loading && (
        <div className="card" style={{ textAlign: 'center', padding: '30px', color: '#444' }}>
          <p>Aucune métrique configurée.<br />Un admin peut en ajouter depuis l'onglet Admin.</p>
        </div>
      )}

      <div className="metrics-list">
        {metriques.map(m => {
          const latest    = latestPer.get(m.id);
          const isEditing = editingId === m.id;
          const isChart   = chartId === m.id;
          const chartData = isChart ? chartDataFor(m.id) : [];
          const isHauteur = m.key_name === KEY_ATT || m.key_name === KEY_BLOC;

          return (
            <div key={m.id} className={`metric-card ${isEditing || isChart ? 'metric-card--active' : ''}`}>

              {/* LIGNE PRINCIPALE */}
              <div className="metric-main-row">
                <span className="metric-icon">{m.icon}</span>
                <span className="metric-label">{m.label}</span>

                <div className="metric-right">
                  {latest ? (
                    <div className="metric-value-wrap">
                      <span className="metric-value">{latest.value.toLocaleString('fr-FR')}</span>
                      <span className="metric-unit">{m.unit}</span>
                    </div>
                  ) : (
                    <span className="metric-empty">—</span>
                  )}

                  {/* BOUTON GRAPH */}
                  <button
                    className={`metric-btn metric-btn--chart ${isChart ? 'active' : ''}`}
                    onClick={() => toggleChart(m)}
                    title="Voir l'historique"
                    disabled={!latest}
                  >
                    <TrendingUp size={14} />
                  </button>

                  {/* BOUTON EDIT */}
                  <button
                    className={`metric-btn metric-btn--edit ${isEditing ? 'active' : ''}`}
                    onClick={() => openEdit(m)}
                    title="Saisir une nouvelle valeur"
                  >
                    {isEditing ? <X size={14} /> : <Plus size={14} />}
                  </button>
                </div>
              </div>

              {/* DATE DERNIÈRE MESURE */}
              {latest && !isEditing && !isChart && (
                <span className="metric-date">
                  Mesuré le {new Date(latest.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
              )}

              {/* FORMULAIRE INLINE */}
              {isEditing && (
                <div className="metric-inline-form">
                  <input
                    type="date"
                    className="metric-inline-date"
                    value={editDate}
                    onChange={e => setEditDate(e.target.value)}
                  />
                  <div className="metric-inline-input-row">
                    <input
                      type="number"
                      inputMode="decimal"
                      step={m.step}
                      className="metric-inline-input"
                      placeholder={m.placeholder}
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      autoFocus
                      onKeyDown={e => e.key === 'Enter' && handleSave(m)}
                    />
                    <span className="metric-inline-unit">{m.unit}</span>
                    <button
                      className="metric-inline-save"
                      onClick={() => handleSave(m)}
                      disabled={loading}
                    >
                      ✓
                    </button>
                  </div>
                  {/* Calcul détente à la volée */}
                  {isHauteur && currentReach !== undefined && editValue && (
                    <p className="metric-calc-hint">
                      ➤ Détente : <strong>{Math.round(parseFloat(editValue) - currentReach)} cm</strong>
                    </p>
                  )}
                </div>
              )}

              {/* HISTORIQUE / GRAPH */}
              {isChart && (
                <div className="metric-chart-area">
                  {chartData.length === 1 ? (
                    /* Une seule mesure — afficher le récap */
                    <div className="metric-single-entry">
                      <span className="metric-single-val">
                        {chartData[0].val.toLocaleString('fr-FR')}
                        <small> {m.unit}</small>
                      </span>
                      <span className="metric-single-date">Première mesure · {chartData[0].date}</span>
                      <p className="metric-chart-empty" style={{ marginTop: 8 }}>
                        Ajoute une deuxième mesure pour voir ta progression 📈
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={110}>
                      <LineChart data={chartData} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                        <XAxis dataKey="date" tick={{ fill: '#555', fontSize: 9 }} />
                        <YAxis tick={{ fill: '#555', fontSize: 9 }} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', fontSize: '0.75rem', color: '#fff' }}
                          formatter={(v: number | string | undefined) => [`${v ?? ''} ${m.unit}`, m.label]}
                        />
                        <Line
                          type="monotone"
                          dataKey="val"
                          stroke="#ffcc00"
                          strokeWidth={2}
                          dot={{ fill: '#ffcc00', r: 3, strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: '#ffcc00' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* VERSION */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <p className="app-version-tag">🏐 JSA Tigres · v{__APP_VERSION__}</p>
      </div>

    </div>
  );
}
