import { useState, useEffect, useMemo } from 'react';
import { Users, Search, Trash2, ArrowRight, ShieldAlert } from 'lucide-react';

interface AdminPlayersProps {
  API: string;
  teams: any[];
  showNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function AdminPlayers({ API, teams, showNotification }: AdminPlayersProps) {
  const [players, setPlayers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const fetchPlayers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}?action=get_all_players&cb=${Date.now()}`);
      const data = await res.json();
      setPlayers(data);
    } catch (err) {
      showNotification("Erreur de chargement", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPlayers(); }, []);

  const handleUpdateTeams = async (playerId: number, teamIds: number[]) => {
    setLoading(true);
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_player_teams', player_id: playerId, team_ids: teamIds })
      });
      const data = await res.json();
      if (data.status === 'success') {
        showNotification("Modifications enregistrées", "success");
        await fetchPlayers();
      }
    } catch (err) {
      showNotification("Erreur serveur", "error");
    } finally {
      setLoading(false);
    }
  };

  // --- LOGIQUE POUR LES JOUEURS EN ATTENTE (LISTE DÉROULANTE) ---
  const addTeamToPlayer = (player: any, teamId: number) => {
    const currentIds = player.teams.map((t: any) => t.id);
    if (!currentIds.includes(teamId)) {
      handleUpdateTeams(player.id, [...currentIds, teamId]);
    }
  };

  // --- LOGIQUE DRAG & DROP (WORKSPACE) ---
  const onDragStart = (e: React.DragEvent, playerId: number) => {
    e.dataTransfer.setData("playerId", playerId.toString());
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!selectedTeamId) return;
    const playerId = parseInt(e.dataTransfer.getData("playerId"));
    const player = players.find(p => p.id === playerId);
    
    if (player && !player.teams.some((t: any) => t.id === selectedTeamId)) {
      addTeamToPlayer(player, selectedTeamId);
    }
  };

  const removePlayerFromTeam = (player: any) => {
    const newTeamIds = player.teams.map((t: any) => t.id).filter((id: number) => id !== selectedTeamId);
    handleUpdateTeams(player.id, newTeamIds);
  };

  // Filtrages
  const unassigned = players.filter(p => p.teams.length === 0);
  
  const vivier = useMemo(() => {
    return players.filter(p => {
      const matchesSearch = `${p.prenom} ${p.nom}`.toLowerCase().includes(searchTerm.toLowerCase());
      const alreadyInTeam = selectedTeamId && p.teams.some((t: any) => t.id === selectedTeamId);
      return matchesSearch && !alreadyInTeam;
    });
  }, [players, searchTerm, selectedTeamId]);

  const teamMembers = useMemo(() => {
    if (!selectedTeamId) return [];
    return players.filter(p => p.teams.some((t: any) => t.id === selectedTeamId));
  }, [players, selectedTeamId]);

  return (
    <div className={`admin-management-container view-fade ${loading ? 'is-loading' : ''}`}>
      
      {/* 1. SECTION EN ATTENTE (CARTES + LISTE DÉROULANTE) */}
      {unassigned.length > 0 && (
        <section className="waiting-room-section">
          <h3 className="section-title warning">
            <ShieldAlert size={20} /> JOUEURS EN ATTENTE ({unassigned.length})
          </h3>
          <div className="waiting-grid">
            {unassigned.map(p => (
              <div key={p.id} className="player-card alert">
                <div className="p-header">
                  <div className="p-name">
                    <strong>{p.prenom} {p.nom.toUpperCase()}</strong>
                    <span className="p-pseudo">@{p.pseudo}</span>
                  </div>
                </div>
                <select 
                  className="quick-add-select" 
                  value="" 
                  onChange={(e) => e.target.value && addTeamToPlayer(p, parseInt(e.target.value))}
                >
                  <option value="">+ Affecter à...</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.nom_equipe}</option>)}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. SECTION WORKSPACE (DRAG & DROP) */}
      <section className="transfer-workspace">
        <div className="workspace-flex">
          
          {/* COLONNE VIVIER */}
          <div className="col-panel">
            <div className="col-head">
              <div className="head-title"><Users size={16} /> Joueurs</div>
              <div className="search-box">
                <Search size={14} />
                <input 
                  placeholder="Filtrer le vivier..." 
                  value={searchTerm} 
                  onChange={e => setSearchTerm(e.target.value)} 
                />
              </div>
            </div>
            <div className="scroll-container">
              {vivier.map(p => (
                <div 
                  key={p.id} 
                  className={`draggable-item ${p.teams.length === 0 ? 'new-recruit' : ''}`}
                  draggable
                  onDragStart={(e) => onDragStart(e, p.id)}
                >
                  <div className="info">
                    <span className="name">{p.prenom} {p.nom}</span>
                    <span className="teams-tag">{p.teams.length} équipe(s)</span>
                  </div>
                  <ArrowRight size={14} className="icon-move" />
                </div>
              ))}
            </div>
          </div>

          {/* COLONNE ÉQUIPE CIBLE */}
          <div className="col-panel target" onDragOver={e => e.preventDefault()} onDrop={onDrop}>
            <div className="col-head">
              <select 
                className="team-selector-nav"
                value={selectedTeamId || ""} 
                onChange={e => setSelectedTeamId(parseInt(e.target.value))}
              >
                <option value="">-- VOIR UNE ÉQUIPE --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.nom_equipe}</option>)}
              </select>
            </div>

            <div className={`drop-box ${!selectedTeamId ? 'disabled' : ''}`}>
              {!selectedTeamId ? (
                <div className="msg-center">Sélectionnez une équipe pour gérer l'effectif</div>
              ) : teamMembers.length === 0 ? (
                <div className="msg-center">Aucun membre.<br/>Glissez des joueurs ici.</div>
              ) : (
                <div className="scroll-container">
                  {teamMembers.map(p => (
                    <div key={p.id} className="member-row">
                      <span className="name">{p.prenom} {p.nom}</span>
                      <Trash2 size={16} className="btn-del" onClick={() => removePlayerFromTeam(p)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </section>

      <style>{`
        .admin-management-container { display: flex; flex-direction: column; gap: 30px; }
        .is-loading { opacity: 0.6; pointer-events: none; }

        /* Section Attente */
        .waiting-room-section { background: rgba(255, 68, 68, 0.03); padding: 15px; border-radius: 12px; border: 1px solid #ff444433; }
        .section-title { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; margin-bottom: 15px; }
        .section-title.warning { color: #ff4444; }
        
        .waiting-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
        .player-card { background: #1a1a1a; border: 1px solid #333; border-radius: 8px; padding: 15px; border-left: 4px solid #ff4444; }
        .p-name { display: flex; flex-direction: column; margin-bottom: 10px; }
        .p-pseudo { color: #666; font-size: 0.75rem; }
        .quick-add-select { width: 100%; background: #222; color: #ffcc00; border: 1px solid #444; padding: 8px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; font-weight: bold; }

        /* Workspace */
        .workspace-flex { display: flex; gap: 20px; height: 550px; }
        .col-panel { flex: 1; background: #111; border: 1px solid #333; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
        .col-head { padding: 15px; border-bottom: 1px solid #333; background: #1a1a1a; }
        .head-title { color: #ffcc00; font-size: 0.8rem; font-weight: bold; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
        
        .search-box { display: flex; align-items: center; gap: 8px; background: #222; padding: 6px 12px; border-radius: 4px; border: 1px solid #444; }
        .search-box input { background: transparent; border: none; color: white; outline: none; font-size: 0.85rem; width: 100%; }

        .scroll-container { flex: 1; overflow-y: auto; padding: 10px; }
        .draggable-item { background: #1c1c1c; padding: 10px; border-radius: 6px; margin-bottom: 8px; cursor: grab; display: flex; justify-content: space-between; align-items: center; border: 1px solid #222; transition: 0.2s; }
        .draggable-item:hover { background: #252525; border-color: #ffcc00; }
        .draggable-item.new-recruit { border-left: 3px solid #ff4444; }
        
        .info { display: flex; flex-direction: column; }
        .name { font-size: 0.9rem; font-weight: 500; }
        .teams-tag { font-size: 0.7rem; color: #555; }
        .icon-move { color: #333; }

        .team-selector-nav { width: 100%; padding: 10px; background: #ffcc00; color: black; border: none; border-radius: 4px; font-weight: bold; cursor: pointer; }
        .drop-box { flex: 1; display: flex; flex-direction: column; position: relative; }
        .drop-box.disabled { opacity: 0.3; background: #000; }
        .msg-center { margin: auto; color: #444; font-style: italic; font-size: 0.85rem; text-align: center; }

        .member-row { background: #1a1a1a; padding: 10px; border-radius: 6px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; border: 1px solid #333; }
        .btn-del { color: #444; cursor: pointer; transition: 0.2s; }
        .btn-del:hover { color: #ff4444; }

        .scroll-container::-webkit-scrollbar { width: 5px; }
        .scroll-container::-webkit-scrollbar-thumb { background: #333; border-radius: 10px; }
      `}</style>
    </div>
  );
}