import React, { useState, useEffect } from 'react';
import {
  RefreshCw, Filter, User, Activity,
  Calendar, ShieldCheck, ShieldAlert, Database, CheckCircle,
} from 'lucide-react';
import './Admin.css';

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

const AdminLogs: React.FC<{ API: string; onBack: () => void }> = ({ API, onBack }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterUser, setFilterUser] = useState('all');
  const [filterAction, setFilterAction] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}?action=get_admin_logs&t=${Date.now()}`);
      const data = await res.json();
      if (Array.isArray(data)) setLogs(data);
    } catch {
      console.error('Erreur API logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, []);

  const filteredLogs = logs.filter(log => {
    const userName = log.prenom ? `${log.prenom} ${log.nom}` : 'Système/Inconnu';
    const logDateOnly = log.created_at.split(' ')[0];
    return (
      (filterUser === 'all' || userName === filterUser) &&
      (filterAction === 'all' || log.action_name === filterAction) &&
      (filterDate === '' || logDateOnly === filterDate) &&
      (filterStatus === 'all' || log.status === filterStatus)
    );
  });

  const uniqueUsers = Array.from(new Set(
    logs.map(l => l.prenom ? `${l.prenom} ${l.nom}` : 'Système/Inconnu')
  )).sort();

  const uniqueActions = Array.from(new Set(logs.map(l => l.action_name))).sort();

  return (
    <div className="admin-logs-wrapper view-fade">

      {/* HEADER */}
      <div className="logs-header">
        <button onClick={onBack} className="btn-back">← Retour</button>
        <div className="logs-header-right">
          <h2 className="logs-title"><Activity size={16} /> Supervision JSA</h2>
          <span className="logs-count">{filteredLogs.length} résultat(s) sur {logs.length}</span>
        </div>
      </div>

      {/* FILTRES */}
      <div className="filters-card">
        <div className="filter-group">
          <label><User size={10} /> Joueur</label>
          <select value={filterUser} onChange={e => setFilterUser(e.target.value)}>
            <option value="all">Tous</option>
            {uniqueUsers.map(u => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>

        <div className="filter-group">
          <label><Filter size={10} /> Action</label>
          <select value={filterAction} onChange={e => setFilterAction(e.target.value)}>
            <option value="all">Toutes</option>
            {uniqueActions.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <div className="filter-group">
          <label><Calendar size={10} /> Date</label>
          <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
        </div>

        <div className="filter-group">
          <label><CheckCircle size={10} /> Statut</label>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className={filterStatus === 'OK' ? 'filter-status-ok' : filterStatus === 'KO' ? 'filter-status-ko' : ''}
          >
            <option value="all">Tous</option>
            <option value="OK">✅ Succès</option>
            <option value="KO">❌ Erreurs</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
        <button onClick={fetchLogs} className="btn-refresh" disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {/* LISTE DES LOGS */}
      <div className="logs-list-container">
        {filteredLogs.length === 0 ? (
          <div className="logs-empty">Aucun log ne correspond à cette recherche.</div>
        ) : (
          filteredLogs.map(log => (
            <div key={log.id} className={`log-card ${log.status === 'KO' ? 'border-err' : 'border-ok'}`}>
              <div className="log-card-header">
                <div className="log-type-tag">
                  {log.status === 'OK'
                    ? <ShieldCheck size={13} color="#22c55e" />
                    : <ShieldAlert size={13} color="#ef4444" />}
                  <span className="action-name" style={{ color: log.status === 'KO' ? '#ef4444' : '#888' }}>
                    {log.action_name}
                  </span>
                </div>
                <span className="log-time">
                  {new Date(log.created_at).toLocaleString('fr-FR', {
                    day: '2-digit', month: '2-digit',
                    hour: '2-digit', minute: '2-digit', second: '2-digit',
                  })}
                </span>
              </div>

              <div className="log-card-body">
                <div className="user-info">
                  <span className="user-name">{log.prenom} {log.nom}</span>
                  <span className="ip-badge">{log.ip_address}</span>
                </div>
                <p className="log-msg">{log.message}</p>

                {log.payload && log.payload !== 'null' && (
                  <div className="payload-box">
                    <div className="payload-header"><Database size={9} /> DATA JSON</div>
                    <pre>{log.payload}</pre>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AdminLogs;
