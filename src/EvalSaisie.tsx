import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import './Evaluation.css';
import './BilanSaisie.css'; // réutilise les styles de sliders

interface EvalSaisieProps {
  user: any;
  formId: number;
  formName: string;
  API: string;
  onBack: () => void;
}

interface Critere {
  id: number;
  nom_critere: string;
  categorie: string;
}

const getSliderColor = (val: number) => `hsl(${val * 12}, 100%, 50%)`;

export default function EvalSaisie({ user, formId, formName, API, onBack }: EvalSaisieProps) {
  const [criteria, setCriteria] = useState<Critere[]>([]);
  const [notes, setNotes]       = useState<Record<number, number>>({});
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);

  // Charger les critères du formulaire
  useEffect(() => {
    setLoading(true);
    fetch(`${API}?action=get_form_criteria&form_id=${formId}&cb=${Date.now()}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setCriteria(data);
          // Initialiser tous les curseurs à 5
          const init: Record<number, number> = {};
          data.forEach((c: Critere) => { init[c.id] = 5; });
          setNotes(init);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [formId, API]);

  const handleSubmit = async () => {
    if (criteria.length === 0) return;
    setSaving(true);
    try {
      const payload = {
        action:    'save_multiple_notes',
        player_id: user.id,
        notes:     Object.entries(notes).map(([critere_id, note]) => ({
          critere_id: parseInt(critere_id),
          note,
        })),
      };
      const res    = await fetch(API, { method: 'POST', body: JSON.stringify(payload) });
      const result = await res.json();
      if (result.status === 'success') {
        confetti({ particleCount: 120, spread: 65, origin: { y: 0.6 }, colors: ['#ffcc00', '#fff', '#000'] });
        onBack();
      }
    } catch { /* silencieux */ }
    finally  { setSaving(false); }
  };

  if (loading) return (
    <div className="loader" style={{ textAlign: 'center', padding: '60px', color: 'var(--jsa-yellow)' }}>
      Chargement du formulaire…
    </div>
  );

  if (criteria.length === 0) return (
    <div className="container view-fade">
      <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
        <p style={{ color: '#555' }}>Aucun critère dans ce formulaire.</p>
        <button className="btn-submit" style={{ marginTop: 20 }} onClick={onBack}>Retour</button>
      </div>
    </div>
  );

  // Grouper les critères par catégorie
  const grouped = criteria.reduce<Record<string, Critere[]>>((acc, c) => {
    const cat = c.categorie || 'Général';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(c);
    return acc;
  }, {});

  return (
    <div className={`container view-fade ${saving ? 'interface-busy' : ''}`}>
      <div className="card">
        {/* HEADER */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
          <button className="btn-back-circle" onClick={onBack}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </button>
          <h2 style={{ margin: 0, fontSize: '1rem', color: 'var(--jsa-yellow)', textTransform: 'uppercase', fontWeight: 900 }}>
            {formName}
          </h2>
        </div>

        {/* CRITÈRES GROUPÉS PAR CATÉGORIE */}
        {Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} style={{ marginBottom: 28 }}>
            <p className="section-title-light" style={{ marginBottom: 16 }}>{cat}</p>

            {items.map(c => (
              <div key={c.id} className="slider-row">
                <div className="slider-header">
                  <label className="form-title-light" style={{ margin: 0 }}>
                    {c.nom_critere}
                  </label>
                  <span className="slider-score" style={{ color: getSliderColor(notes[c.id] ?? 5) }}>
                    {notes[c.id] ?? 5}
                    <span style={{ fontSize: '0.65rem', color: '#666', fontWeight: 600 }}>/10</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={notes[c.id] ?? 5}
                  style={{ '--thumb-color': getSliderColor(notes[c.id] ?? 5) } as React.CSSProperties}
                  onChange={e => setNotes(prev => ({ ...prev, [c.id]: parseInt(e.target.value) }))}
                />
              </div>
            ))}
          </div>
        ))}

        <button className="btn-submit" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Enregistrement…' : '✓ Valider mon auto-évaluation'}
        </button>
      </div>
    </div>
  );
}
