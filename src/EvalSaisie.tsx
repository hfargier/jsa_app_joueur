import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend 
} from 'recharts';

import './Evaluation.css';

interface EvalStatsProps {
  user: any;
  formId: number;
  formName: string;
  API: string;
  onBack: () => void;
}

export default function EvalStats({ user, formId, formName, API, onBack }: EvalStatsProps) {
  const [stats, setStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Fonction de couleur dynamique JSA pour les points du graphique
  const getValColor = (val: number) => {
    const hue = val * 12;
    return `hsl(${hue}, 100%, 50%)`;
  };

  useEffect(() => {
    // Utilisation du Cache Buster pour éviter les données fantômes
    fetch(`${API}?action=get_eval_stats&player_id=${user.id}&form_id=${formId}&cb=${Date.now()}`)
      .then(r => r.json())
      .then(data => {
        // --- PROTECTION CONTRE LE CRASH .SLICE ---
        // On vérifie que data est bien un tableau avant de l'injecter dans Recharts
        if (Array.isArray(data)) {
          setStats(data);
        } else {
          console.error("Données reçues invalides (Attendu: Array) :", data);
          setStats([]); // Évite que le graphique ne plante
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Erreur API Stats:", err);
        setStats([]);
        setLoading(false);
      });
  }, [formId, API, user.id]);

  if (loading) return <div className="loader" style={{textAlign: 'center', padding: '50px', color: 'var(--jsa-yellow)'}}>Analyse des données...</div>;

  return (
    <div className="container view-fade">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px', gap: '15px' }}>
          <button onClick={onBack} className="btn-back-circle">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--jsa-yellow)' }}>Progrès : {formName}</h2>
        </div>

        {/* --- PROTECTION CONTRE L'ERREUR DE WIDTH/HEIGHT ---
            On force une hauteur de 350px sur le conteneur pour que Recharts puisse se dessiner. */}
        <div className="chart-container" style={{ width: '100%', height: '350px', marginTop: '20px' }}>
          {stats.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                <XAxis 
                  dataKey="date_note" 
                  stroke="#555" 
                  fontSize={10}
                  tickFormatter={(val) => new Date(val).toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit'})}
                />
                <YAxis stroke="#555" domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} />
                <Tooltip 
                  contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: '8px', fontSize: '12px' }}
                  itemStyle={{ fontWeight: 'bold' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                
                {/* Ligne de progression principale */}
                <Line 
                  type="monotone" 
                  dataKey="note" 
                  name="Score" 
                  stroke="var(--jsa-yellow)" 
                  strokeWidth={4} 
                  dot={{ r: 4, fill: 'var(--jsa-yellow)', strokeWidth: 2 }}
                  activeDot={{ r: 7, stroke: '#000', strokeWidth: 2 }}
                  animationDuration={1500}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-stats" style={{ textAlign: 'center', color: '#666', paddingTop: '100px' }}>
              <p>Aucune donnée pour le moment.</p>
              <p style={{ fontSize: '0.8rem' }}>Tes évaluations apparaîtront ici après tes premières saisies.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}