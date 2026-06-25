import { useState, useEffect } from 'react';
import './Evaluation.css';

interface Formulaire {
  id: number;
  nom_formulaire: string;
}

interface EvalSelectorProps {
  API: string;
  user: any;
  onSelect: (id: number, name: string) => void;
  onViewStats: (id: number, name: string) => void;
}

export default function EvalSelector({ API, user, onSelect, onViewStats }: EvalSelectorProps) {
  const [forms, setForms] = useState<Formulaire[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const teamIds = (user?.all_teams ?? []).map((t: any) => t.id).join(',');
    fetch(`${API}?action=get_team_forms&team_ids=${teamIds}&cb=${Date.now()}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setForms(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [API, user]);

  if (loading) return <div className="loader" style={{color: '#ffcc00', textAlign: 'center', marginTop: '50px'}}>Chargement des thèmes...</div>;

  return (
    <div className="container view-fade">
      <div className="header-clean" style={{ marginBottom: '30px' }}>
        <h2 style={{ textAlign: 'center', color: '#ffcc00', textTransform: 'uppercase', letterSpacing: '1px' }}>
          Auto-Évaluations
        </h2>
        <p style={{ textAlign: 'center', color: '#888', fontSize: '0.85rem' }}>
          Mesure tes performances par domaine
        </p>
      </div>

      <div className="grid-selector" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        {forms.map(f => (
          <div key={f.id} className="card" style={{ 
            background: '#111', 
            border: '1px solid #333', 
            padding: '20px', 
            borderRadius: '15px',
            transition: 'transform 0.2s ease'
          }}>
            <div className="form-info" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center' }}>
              <div style={{ 
                background: 'rgba(255, 204, 0, 0.1)', 
                padding: '10px', 
                borderRadius: '10px', 
                color: '#ffcc00',
                fontSize: '1.2rem'
              }}>
                🏐
              </div>
              <h3 style={{ margin: '0 0 0 15px', fontSize: '1.1rem', color: '#fff' }}>
                {f.nom_formulaire.toUpperCase()}
              </h3>
            </div>
            
            <div className="btn-group-eval" style={{ display: 'flex', gap: '10px' }}>
              <button 
                className="btn-mini fill" 
                onClick={() => onSelect(f.id, f.nom_formulaire)}
                style={{ 
                  flex: 1, 
                  background: '#ffcc00', 
                  color: '#000', 
                  border: 'none', 
                  padding: '12px', 
                  borderRadius: '8px', 
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                S'ÉVALUER
              </button>
              <button 
                className="btn-mini outline" 
                onClick={() => onViewStats(f.id, f.nom_formulaire)}
                style={{ 
                  flex: 1, 
                  background: 'transparent', 
                  color: '#ffcc00', 
                  border: '1px solid #ffcc00', 
                  padding: '12px', 
                  borderRadius: '8px', 
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                PROGRÈS
              </button>
            </div>
          </div>
        ))}
      </div>

      {forms.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: '50px', color: '#666' }}>
          <p>Aucun questionnaire disponible pour le moment.</p>
        </div>
      )}
    </div>
  );
}