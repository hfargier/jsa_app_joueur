import { useState, useEffect, useMemo } from 'react';
import { Users, Search, Trash2, ArrowRight, ShieldAlert, Eye, EyeOff, Plus, X } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import './Admin.css';

interface AdminPlayersProps {
  API: string;
  teams: any[];
  showNotification: (msg: string, type?: 'success' | 'error') => void;
}

async function apiPost(url: string, payload: object) {
  const res  = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error(text.slice(0, 120)); }
}

export default function AdminPlayers({ API, showNotification }: AdminPlayersProps) {
  const [players, setPlayers]           = useState<any[]>([]);
  const [localTeams, setLocalTeams]     = useState<any[]>([]);
  const [loading, setLoading]           = useState(false);
  const [searchTerm, setSearchTerm]     = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  // Mots de passe visibles (Set d'IDs)
  const [revealedPwd, setRevealedPwd]   = useState<Set<number>>(new Set());

  // Modal de confirmation
  const [confirm, setConfirm] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  // Création d'équipe
  const [newTeamOpen, setNewTeamOpen]   = useState(false);
  const [newTeamName, setNewTeamName]   = useState('');

  // ── Chargement ─────────────────────────────────────────────
  const fetchPlayers = async () => {
    setLoading(true);
    try {
      const data = await fetch(`${API}?action=get_all_players&cb=${Date.now()}`).then(r => r.json());
      setPlayers(data);
    } catch { showNotification('Erreur de chargement', 'error'); }
    finally   { setLoading(false); }
  };

  const fetchTeams = async () => {
    const data = await fetch(`${API}?action=get_teams`).then(r => r.json());
    if (Array.isArray(data)) setLocalTeams(data);
  };

  useEffect(() => { fetchPlayers(); fetchTeams(); }, []);

  // ── Affectation équipes ────────────────────────────────────
  const handleUpdateTeams = async (playerId: number, teamIds: number[]) => {
    setLoading(true);
    try {
      const res = await apiPost(API, { action: 'update_player_teams', player_id: playerId, team_ids: teamIds });
      if (res.status === 'success') { showNotification('Modifications enregistrées'); await fetchPlayers(); }
      else showNotification(res.message || 'Erreur', 'error');
    } catch (e: any) { showNotification(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const addTeamToPlayer = (player: any, teamId: number) => {
    const ids = player.teams.map((t: any) => t.id);
    if (!ids.includes(teamId)) handleUpdateTeams(player.id, [...ids, teamId]);
  };

  const removePlayerFromTeam = (player: any) => {
    const ids = player.teams.map((t: any) => t.id).filter((id: number) => id !== selectedTeamId);
    handleUpdateTeams(player.id, ids);
  };

  // ── Suppression joueur ────────────────────────────────────
  const confirmDeletePlayer = (player: any) => {
    setConfirm({
      title: `Supprimer ${player.prenom} ${player.nom.toUpperCase()} ?`,
      message: 'Toutes ses données seront supprimées définitivement.',
      onConfirm: async () => {
        setConfirm(null);
        setLoading(true);
        try {
          const res = await apiPost(API, { action: 'delete_player', player_id: player.id });
          if (res.status === 'success') { showNotification('Joueur supprimé'); fetchPlayers(); }
          else showNotification(res.message || 'Erreur', 'error');
        } catch (e: any) { showNotification(e.message, 'error'); }
        finally { setLoading(false); }
      },
    });
  };

  // ── Toggle mot de passe ───────────────────────────────────
  const togglePwd = (id: number) => {
    setRevealedPwd(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ── Création équipe ───────────────────────────────────────
  const handleCreateTeam = async () => {
    if (!newTeamName.trim()) { showNotification('Nom vide', 'error'); return; }
    setLoading(true);
    try {
      const res = await apiPost(API, { action: 'create_team', nom_equipe: newTeamName.trim() });
      if (res.status === 'success') {
        showNotification(`Équipe "${newTeamName}" créée !`);
        setNewTeamName('');
        setNewTeamOpen(false);
        fetchTeams();
      } else showNotification(res.message || 'Erreur', 'error');
    } catch (e: any) { showNotification(e.message, 'error'); }
    finally { setLoading(false); }
  };

  // ── Drag & drop ───────────────────────────────────────────
  const onDragStart = (e: React.DragEvent, playerId: number) => e.dataTransfer.setData('playerId', playerId.toString());

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!selectedTeamId) return;
    const playerId = parseInt(e.dataTransfer.getData('playerId'));
    const player   = players.find(p => p.id === playerId);
    if (player && !player.teams.some((t: any) => t.id === selectedTeamId)) addTeamToPlayer(player, selectedTeamId);
  };

  // ── Filtres ───────────────────────────────────────────────
  const unassigned = players.filter(p => p.teams.length === 0);

  const vivier = useMemo(() => players.filter(p => {
    const matchSearch   = `${p.prenom} ${p.nom}`.toLowerCase().includes(searchTerm.toLowerCase());
    const alreadyInTeam = selectedTeamId && p.teams.some((t: any) => t.id === selectedTeamId);
    return matchSearch && !alreadyInTeam;
  }), [players, searchTerm, selectedTeamId]);

  const teamMembers = useMemo(() => {
    if (!selectedTeamId) return [];
    return players.filter(p => p.teams.some((t: any) => t.id === selectedTeamId));
  }, [players, selectedTeamId]);

  // ─── RENDER ───────────────────────────────────────────────
  return (
    <div className={`admin-management-container view-fade ${loading ? 'is-loading' : ''}`}>
      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel="Supprimer"
          danger
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* CRÉER UNE ÉQUIPE */}
      <section className="create-team-section">
        <button className="btn-create-team" onClick={() => { setNewTeamOpen(v => !v); setNewTeamName(''); }}>
          {newTeamOpen ? <X size={14} /> : <Plus size={14} />}
          {newTeamOpen ? 'Annuler' : 'Créer une nouvelle équipe'}
        </button>
        {newTeamOpen && (
          <div className="create-team-form view-fade">
            <input
              className="input-field"
              placeholder="Nom de l'équipe…"
              value={newTeamName}
              onChange={e => setNewTeamName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateTeam()}
              autoFocus
            />
            <button className="btn-submit btn-create-team-submit" onClick={handleCreateTeam} disabled={loading}>
              Créer
            </button>
          </div>
        )}
      </section>

      {/* JOUEURS EN ATTENTE */}
      {unassigned.length > 0 && (
        <section className="waiting-room-section">
          <h3 className="admin-section-title warning">
            <ShieldAlert size={18} /> Joueurs en attente ({unassigned.length})
          </h3>
          <div className="waiting-grid">
            {unassigned.map(p => (
              <div key={p.id} className="player-card">
                <div className="p-header-row">
                  <div className="p-name">
                    <strong>{p.prenom} {p.nom.toUpperCase()}</strong>
                    <span className="p-pseudo">@{p.pseudo}</span>
                  </div>
                  <div className="p-actions">
                    <button className="p-btn p-btn--eye" onClick={() => togglePwd(p.id)} title="Voir le mot de passe">
                      {revealedPwd.has(p.id) ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                    <button className="p-btn p-btn--del" onClick={() => confirmDeletePlayer(p)} title="Supprimer">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {revealedPwd.has(p.id) && (
                  <div className="p-password-reveal">🔑 {p.password}</div>
                )}
                <select
                  className="quick-add-select"
                  value=""
                  onChange={e => e.target.value && addTeamToPlayer(p, parseInt(e.target.value))}
                >
                  <option value="">+ Affecter à une équipe…</option>
                  {localTeams.map(t => <option key={t.id} value={t.id}>{t.nom_equipe}</option>)}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* WORKSPACE DRAG & DROP */}
      <section className="transfer-workspace">
        <div className="workspace-flex">

          {/* VIVIER */}
          <div className="col-panel">
            <div className="col-head">
              <div className="head-title"><Users size={15} /> Joueurs</div>
              <div className="search-box">
                <Search size={13} />
                <input placeholder="Filtrer…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
            </div>
            <div className="scroll-container">
              {vivier.map(p => (
                <div
                  key={p.id}
                  className={`draggable-item ${p.teams.length === 0 ? 'new-recruit' : ''}`}
                  draggable
                  onDragStart={e => onDragStart(e, p.id)}
                >
                  <div className="info">
                    <span className="name">{p.prenom} {p.nom}</span>
                    {revealedPwd.has(p.id)
                      ? <span className="player-pwd-inline">🔑 {p.password}</span>
                      : <span className="teams-tag">{p.teams.length} équipe(s)</span>
                    }
                  </div>
                  <div className="vivier-actions" onMouseDown={e => e.stopPropagation()}>
                    <button className="p-btn p-btn--eye" onClick={e => { e.stopPropagation(); togglePwd(p.id); }}>
                      {revealedPwd.has(p.id) ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                    <button className="p-btn p-btn--del" onClick={e => { e.stopPropagation(); confirmDeletePlayer(p); }}>
                      <Trash2 size={12} />
                    </button>
                    <ArrowRight size={13} className="icon-move" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ÉQUIPE CIBLE */}
          <div className="col-panel target" onDragOver={e => e.preventDefault()} onDrop={onDrop}>
            <div className="col-head">
              <select
                className="team-selector-nav"
                value={selectedTeamId || ''}
                onChange={e => setSelectedTeamId(parseInt(e.target.value))}
              >
                <option value="">— Voir une équipe —</option>
                {localTeams.map(t => <option key={t.id} value={t.id}>{t.nom_equipe}</option>)}
              </select>
            </div>
            <div className={`drop-box ${!selectedTeamId ? 'disabled' : ''}`}>
              {!selectedTeamId ? (
                <div className="msg-center">Sélectionnez une équipe pour gérer l'effectif</div>
              ) : teamMembers.length === 0 ? (
                <div className="msg-center">Aucun membre.<br />Glissez des joueurs ici.</div>
              ) : (
                <div className="scroll-container">
                  {teamMembers.map(p => (
                    <div key={p.id} className="member-row">
                      <span className="name">{p.prenom} {p.nom}</span>
                      <Trash2 size={15} className="btn-del" onClick={() => removePlayerFromTeam(p)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </section>
    </div>
  );
}
