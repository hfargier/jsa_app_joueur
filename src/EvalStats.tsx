import { useState, useEffect, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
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
  const [allCriteria, setAllCriteria] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('Toutes');
  const [selectedCritId, setSelectedCritId] = useState<number | '强制'>(0);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Chargement initial de tous les critères du formulaire
  useEffect(() => {
    setLoading(true);
    fetch(`${API}?action=get_form_criteria&form_id=${formId}&cb=${Date.now()}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllCriteria(data);
          if (data.length > 0) {
            setSelectedCritId(data[0].id);
          }
        }
      })
      .catch(err => console.error("Erreur critères:", err))
      .finally(() => setLoading(false));
  }, [formId, API]);

  // 2. Extraire les catégories uniques présentes dans les critères
  const categories = useMemo(() => {
    const cats = allCriteria.map(c => c.categorie).filter(Boolean);
    return ['Toutes', ...Array.from(new Set(cats))];
  }, [allCriteria]);

  // 3. Filtrer les critères affichés dans le second select selon la catégorie
  const filteredCriteria = useMemo(() => {
    if (selectedCat === 'Toutes') return allCriteria;
    return allCriteria.filter(c => c.categorie === selectedCat);
  }, [selectedCat, allCriteria]);

  // 4. Reset du critère sélectionné si on change de catégorie
  useEffect(() => {
    if (filteredCriteria.length > 0) {
      // Si le critère actuel n'est plus dans la liste filtrée, on prend le premier
      const isStillVisible = filteredCriteria.find(c => c.id === selectedCritId);
      if (!isStillVisible) {
        setSelectedCritId(filteredCriteria[0].id);
      }
    }
  }, [filteredCriteria, selectedCritId]);

  // 5. Chargement de l'historique au changement du critère final
  useEffect(() => {
    if (selectedCritId) {
      fetch(`${API}?action=get_history_by_criterion&player_id=${user.id}&critere_id=${selectedCritId}&cb=${Date.now()}`)
        .then((r) => r.json())
        .then((data) => {
          let historyData = Array.isArray(data) ? data : [];
          // Dédupliquer par date_saisie (garder le dernier enregistrement du même jour)
          const uniqueByDate = new Map();
          historyData.forEach(item => {
            const date = (item.date_saisie ?? '').split(' ')[0]; // Récupérer juste la date
            if (date) uniqueByDate.set(date, item);
          });
          historyData = Array.from(uniqueByDate.values()).sort((a, b) =>
            new Date(a.date_saisie).getTime() - new Date(b.date_saisie).getTime()
          );
          console.log(`[DEBUG] Historique pour critère ${selectedCritId} (${historyData.length} points):`, historyData);
          setHistory(historyData);
        })
        .catch((err) => {
          console.error(`[DEBUG] Erreur chargement historique:`, err);
          setHistory([]);
        });
    }
  }, [selectedCritId, user.id, API]);

  if (loading) return <div className="loader">Analyse des performances...</div>;

  return (
    <div className="container view-fade">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px', gap: '15px' }}>
          <button className="btn-back-circle" onClick={onBack}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--jsa-yellow)' }}>PROGRÈS : {formName}</h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '20px' }}>
          {/* FILTRE 1 : CATÉGORIE */}
          <div>
            <label style={{ fontSize: '0.75rem', color: '#888', display: 'block', marginBottom: '5px' }}>CATÉGORIE :</label>
            <select
              className="input-select"
              style={{ width: '100%', fontSize: '0.85rem' }}
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* FILTRE 2 : NOM DU CRITÈRE */}
          <div>
            <label style={{ fontSize: '0.75rem', color: '#888', display: 'block', marginBottom: '5px' }}>CRITÈRE :</label>
            <select
              className="input-select"
              style={{ width: '100%', fontSize: '0.85rem' }}
              value={selectedCritId}
              onChange={(e) => setSelectedCritId(Number(e.target.value))}
            >
              {filteredCriteria.map((c) => (
                <option key={c.id} value={c.id}>{c.nom_critere}</option>
              ))}
            </select>
          </div>
        </div>

        <div
          className="chart-container"
          style={{
            width: '100%',
            height: 300,
            marginTop: '30px',
            background: '#0a0a0a',
            borderRadius: '12px',
            padding: '10px',
            border: '1px solid #222'
          }}
        >
          {history.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#444', fontSize: '0.8rem' }}>
              Aucune donnée pour ce critère.
            </div>
          ) : history.length === 1 ? (
            /* Un seul point → afficher la valeur sans graphique */
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8 }}>
              <span style={{ fontSize: '3rem', fontWeight: 900, color: 'var(--jsa-yellow)', lineHeight: 1 }}>
                {history[0].note}<small style={{ fontSize: '1rem', color: '#666' }}>/10</small>
              </span>
              <span style={{ fontSize: '0.7rem', color: '#555', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {(() => { const dateStr = history[0].date_saisie ?? ''; const p = dateStr.split(' ')[0].split('-'); return p.length > 2 ? `${p[2]}/${p[1]}/${p[0]}` : ''; })()}
              </span>
              <span style={{ fontSize: '0.72rem', color: '#333', fontStyle: 'italic', marginTop: 8 }}>
                Évalue-toi une deuxième fois pour voir ta progression 📈
              </span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                <XAxis
                  dataKey="date_saisie"
                  stroke="#555"
                  fontSize={10}
                  tickFormatter={(str) => {
                    if (!str) return '';
                    const parts = str.split(' ')[0].split('-');
                    return parts.length > 2 ? `${parts[2]}/${parts[1]}` : str;
                  }}
                />
                <YAxis domain={[0, 10]} stroke="#555" fontSize={10} ticks={[0, 5, 10]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#000', border: '1px solid #444', borderRadius: '8px' }}
                  itemStyle={{ color: 'var(--jsa-yellow)', fontWeight: 'bold' }}
                />
                <Line
                  type="monotone"
                  dataKey="note"
                  stroke="var(--jsa-yellow)"
                  strokeWidth={4}
                  dot={{ fill: 'var(--jsa-yellow)', r: 5, strokeWidth: 2, stroke: '#000' }}
                  activeDot={{ r: 8, stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}