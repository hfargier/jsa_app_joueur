import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Filter,
  User,
  Activity,
  Calendar,
  ShieldCheck,
  ShieldAlert,
  Database,
  CheckCircle,
} from 'lucide-react';

interface LogEntry {
  id: string;
  user_id: string | null;
  prenom: string | null;
  nom: string | null;
  action_name: string;
  status: 'OK' | 'KO';
  message: string;
  payload: string | null;
  ip_address: string;
  browser_agent: string;
  created_at: string;
}

const AdminLogs: React.FC<{ API: string; onBack: () => void }> = ({
  API,
  onBack,
}) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // --- ÉTATS DES FILTRES ---
  const [filterUser, setFilterUser] = useState<string>('all');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('all'); // Nouveau filtre

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API}?action=get_admin_logs&t=${Date.now()}`
      );
      const data = await response.json();
      if (Array.isArray(data)) setLogs(data);
    } catch (err) {
      console.error('Erreur API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // --- LOGIQUE DE FILTRAGE CUMULATIVE ---
  const filteredLogs = logs.filter((log) => {
    const userName = log.prenom
      ? `${log.prenom} ${log.nom}`
      : 'Système/Inconnu';
    const logDateOnly = log.created_at.split(' ')[0];

    const matchUser = filterUser === 'all' || userName === filterUser;
    const matchAction =
      filterAction === 'all' || log.action_name === filterAction;
    const matchDate = filterDate === '' || logDateOnly === filterDate;
    const matchStatus = filterStatus === 'all' || log.status === filterStatus;

    return matchUser && matchAction && matchDate && matchStatus;
  });

  const uniqueUsers = Array.from(
    new Set(
      logs.map((l) => (l.prenom ? `${l.prenom} ${l.nom}` : 'Système/Inconnu'))
    )
  ).sort();
  const uniqueActions = Array.from(
    new Set(logs.map((l) => l.action_name))
  ).sort();

  return (
    <div
      className="admin-logs-wrapper"
      style={{
        maxWidth: '1000px',
        margin: '0 auto',
        color: '#e0e0e0',
        fontFamily: 'sans-serif',
        padding: '10px',
      }}
    >
      {/* HEADER */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <button onClick={onBack} className="btn-back-clean">
          ← Retour
        </button>
        <div style={{ textAlign: 'right' }}>
          <h2
            style={{
              color: '#ffcc00',
              margin: 0,
              fontSize: '1.2rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              justifyContent: 'flex-end',
            }}
          >
            <Activity size={18} /> SUPERVISION JSA
          </h2>
          <span style={{ fontSize: '0.75rem', color: '#666' }}>
            {filteredLogs.length} résultats sur {logs.length}
          </span>
        </div>
      </div>

      {/* BARRE DE FILTRES (4 COLONNES + REFRESH) */}
      <div className="filters-card">
        <div className="filter-group">
          <label>
            <User size={10} /> JOUEUR
          </label>
          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
          >
            <option value="all">Tous</option>
            {uniqueUsers.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>
            <Filter size={10} /> ACTION
          </label>
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
          >
            <option value="all">Toutes</option>
            {uniqueActions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>
            <Calendar size={10} /> DATE
          </label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <label>
            <CheckCircle size={10} /> STATUT
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              color:
                filterStatus === 'KO'
                  ? '#ff4444'
                  : filterStatus === 'OK'
                  ? '#00ff88'
                  : '#fff',
            }}
          >
            <option value="all">Tous les états</option>
            <option value="OK" style={{ color: '#00ff88' }}>
              ✅ Succès (OK)
            </option>
            <option value="KO" style={{ color: '#ff4444' }}>
              ❌ Erreurs (KO)
            </option>
          </select>
        </div>

        <button onClick={fetchLogs} className="btn-refresh" disabled={loading}>
          <RefreshCw size={18} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {/* TIMELINE DES LOGS */}
      <div className="logs-list-container">
        {filteredLogs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#444' }}>
            Aucun log ne correspond à cette recherche.
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className={`log-card ${
                log.status === 'KO' ? 'border-err' : 'border-ok'
              }`}
            >
              <div className="log-card-header">
                <div className="log-type-tag">
                  {log.status === 'OK' ? (
                    <ShieldCheck size={14} color="#00ff88" />
                  ) : (
                    <ShieldAlert size={14} color="#ff4444" />
                  )}
                  <span
                    className="action-name"
                    style={{ color: log.status === 'KO' ? '#ff4444' : '#aaa' }}
                  >
                    {log.action_name}
                  </span>
                </div>
                <div className="log-time">
                  {new Date(log.created_at).toLocaleString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </div>
              </div>

              <div className="log-card-body">
                <div className="user-info">
                  <strong style={{ color: '#ffcc00' }}>
                    {log.prenom} {log.nom}
                  </strong>
                  <span className="ip-badge">{log.ip_address}</span>
                </div>
                <p className="log-msg">{log.message}</p>

                {log.payload && log.payload !== 'null' && (
                  <div className="payload-box">
                    <div className="payload-header">
                      <Database size={10} /> DATA JSON
                    </div>
                    <pre>{log.payload}</pre>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .filters-card { background: #1e1e1e; padding: 12px; border-radius: 10px; display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 45px; gap: 10px; margin-bottom: 20px; border: 1px solid #333; }
        .filter-group { display: flex; flex-direction: column; gap: 4px; }
        .filter-group label { font-size: 0.6rem; font-weight: bold; color: #555; letter-spacing: 1px; display: flex; align-items: center; gap: 4px; }
        .filter-group select, .filter-group input { background: #121212; border: 1px solid #333; color: #fff; padding: 6px; border-radius: 5px; font-size: 0.8rem; outline: none; transition: 0.2s; }
        .filter-group select:focus, .filter-group input:focus { border-color: #ffcc00; background: #000; }
        
        .btn-refresh { background: #252525; border: 1px solid #333; border-radius: 6px; color: #ffcc00; cursor: pointer; display: flex; align-items: center; justify-content: center; height: 32px; align-self: flex-end; transition: 0.2s; }
        .btn-refresh:hover:not(:disabled) { background: #333; border-color: #444; }
        .btn-back-clean { background: transparent; border: 1px solid #333; color: #666; padding: 5px 12px; border-radius: 5px; cursor: pointer; font-size: 0.75rem; transition: 0.2s; }
        .btn-back-clean:hover { color: #fff; border-color: #555; }

        .log-card { background: #1a1a1a; border-radius: 8px; margin-bottom: 10px; border-left: 3px solid #333; padding: 10px; border-bottom: 1px solid #222; }
        .border-ok { border-left-color: #00ff8822; }
        .border-err { border-left-color: #ff4444; background: #251a1a; }

        .log-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .action-name { font-weight: 800; font-size: 0.7rem; text-transform: uppercase; }
        .log-time { font-size: 0.65rem; color: #444; font-family: monospace; }

        .user-info { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
        .ip-badge { font-size: 0.6rem; color: #444; font-family: monospace; }
        .log-msg { font-size: 0.85rem; color: #bbb; margin: 2px 0; line-height: 1.4; }

        .payload-box { margin-top: 8px; background: #000; padding: 8px; border-radius: 4px; border: 1px solid #222; }
        .payload-header { font-size: 0.55rem; color: #333; margin-bottom: 4px; font-weight: bold; display: flex; align-items: center; gap: 4px; }
        .payload-box pre { font-size: 0.7rem; color: #00ff41; margin: 0; white-space: pre-wrap; font-family: monospace; opacity: 0.8; }
        
        .spin { animation: rotation 1s infinite linear; }
        @keyframes rotation { from { transform: rotate(0deg); } to { transform: rotate(359deg); } }
        
        .logs-list-container { max-height: 700px; overflow-y: auto; padding-right: 5px; }
        .logs-list-container::-webkit-scrollbar { width: 3px; }
        .logs-list-container::-webkit-scrollbar-thumb { background: #333; }
      `}</style>
    </div>
  );
};

export default AdminLogs;
