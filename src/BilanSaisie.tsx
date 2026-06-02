import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import './BilanSaisie.css';

interface BilanSaisieProps {
  API: string;
  user: any;
  activeTeam: any;
  domaines: string[];
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onSuccess: () => void;
  existingData: any; 
}

export default function BilanSaisie({ API, user, activeTeam, domaines, showToast, onSuccess, existingData }: BilanSaisieProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDomaines, setSelectedDomaines] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [form, setForm] = useState({
    date_session: todayStr,
    satisfaction: 5,
    rpe: 5,
    auto_physique: 5,
    auto_technique: 5,
    auto_mental: 5,
    commentaire: '',
  });

  /**
   * LOGIQUE DE COULEUR DYNAMIQUE
   * 1-3 : Dégradé Rouge / Orange
   * 4-6 : Dégradé Orange / Jaune
   * 7-10 : Dégradé Jaune / Vert
   */
// Fonction de calcul de couleur dynamique
const getSliderColor = (val: number) => {
  // 0-3: Rouge | 4-6: Orange/Jaune | 7-10: Vert
  const hue = val * 12; 
  return `hsl(${hue}, 100%, 50%)`;
};

  const isEditing = existingData && existingData.date_session.split(' ')[0] === form.date_session;

  // Effet pour charger les données existantes lors d'un clic sur l'historique
  useEffect(() => {
    if (existingData) {
      setForm({
        date_session: existingData.date_session.split(' ')[0],
        satisfaction: parseInt(existingData.satisfaction) || 5,
        rpe: parseInt(existingData.rpe) || 5,
        auto_physique: parseInt(existingData.auto_physique) || 5,
        auto_technique: parseInt(existingData.auto_technique) || 5,
        auto_mental: parseInt(existingData.auto_mental) || 5,
        commentaire: existingData.commentaire || '',
      });
      
      if (existingData.domaine_progres) {
        setSelectedDomaines(existingData.domaine_progres.split(', '));
      } else {
        setSelectedDomaines([]);
      }
    }
  }, [existingData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeTeam) {
      showToast("Sélectionnez une équipe avant de valider.", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(API, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          action: 'submit_bilan_session',
          player_id: user.id,
          team_id: activeTeam.id,
          domaine_progres: selectedDomaines.join(', ')
        })
      });

      const result = await res.json();
      if (result.status === 'success') {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#ffcc00', '#ffffff', '#000000'] });
        showToast(isEditing ? 'Bilan mis à jour !' : 'Bilan enregistré !');
        
        // Reset après succès
        setForm({
            date_session: todayStr,
            satisfaction: 5,
            rpe: 5,
            auto_physique: 5,
            auto_technique: 5,
            auto_mental: 5,
            commentaire: '',
        });
        setSelectedDomaines([]);
        onSuccess(); 
      } else {
        showToast("Erreur lors de l'enregistrement", "error");
      }
    } catch (err) {
      showToast("Erreur de connexion", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={`card view-fade ${loading ? 'interface-busy' : ''}`} onSubmit={handleSubmit}>
      <h2 className="section-title-light" style={{color: '#ffcc00', marginBottom: '20px'}}>
        {isEditing ? 'MODIFIER LE BILAN' : 'NOUVEAU BILAN'} POUR "{activeTeam?.nom_equipe || '...'}"
      </h2>

      <label className="form-title-light">DATE DE LA SÉANCE :</label>
      <input 
        type="date" 
        value={form.date_session} 
        className="input-date" 
        onChange={e => setForm({ ...form, date_session: e.target.value })} 
      />

      {/* CURSEURS COLORÉS */}
      {[
  { id: 'satisfaction', label: 'Satisfaction globale', icon: '❤️', val: form.satisfaction },
  { id: 'rpe', label: 'Niveau de fatigue (RPE)', icon: '🤪', val: form.rpe },
  { id: 'auto_technique', label: 'Application technique', icon: '🏐', val: form.auto_technique },
  { id: 'auto_physique', label: 'Engagement physique', icon: '⚡', val: form.auto_physique },
  { id: 'auto_mental', label: 'Concentration / Détermination', icon: '🧠', val: form.auto_mental },
].map((field) => (
  <div key={field.id} className="slider-row">
    <div className="slider-header">
      <label className="form-title-light" style={{ margin: 0 }}>
        {field.icon} {field.label}
      </label>
      <span className="slider-score" style={{ color: getSliderColor(field.val) }}>
        {field.val}<span style={{ fontSize: '0.65rem', color: '#666', fontWeight: 600 }}>/10</span>
      </span>
    </div>
    <input
      type="range"
      min="1" max="10"
      value={field.val}
      style={{ '--thumb-color': getSliderColor(field.val) } as React.CSSProperties}
      onChange={e => setForm({ ...form, [field.id]: parseInt(e.target.value) })}
    />
  </div>
))}

      <label className="section-title-light">Secteurs de progrès :</label>
      <div className="checkbox-grid">
        {domaines.map((d, i) => (
          <label key={i} className="checkbox-item">
            <input
              type="checkbox"
              checked={selectedDomaines.includes(d)}
              onChange={() => setSelectedDomaines(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
            />
            <span>{d}</span>
          </label>
        ))}
      </div>

      <textarea 
        placeholder="Commentaire libre (frustrations ou réussites)..." 
        value={form.commentaire} 
        onChange={e => setForm({ ...form, commentaire: e.target.value })} 
      />
      
      <button className="btn-submit" type="submit" disabled={loading}>
        {loading ? 'ENVOI EN COURS...' : (isEditing ? 'METTRE À JOUR LA SÉANCE' : 'VALIDER LA SÉANCE')}
      </button>
      
      {(existingData || form.date_session !== todayStr) && (
        <button 
          type="button" 
          className="btn-submit" 
          style={{marginTop: '10px', background: '#444'}} 
          onClick={() => {
            setForm({
                date_session: todayStr,
                satisfaction: 5,
                rpe: 5,
                auto_physique: 5,
                auto_technique: 5,
                auto_mental: 5,
                commentaire: '',
            });
            setSelectedDomaines([]);
            onSuccess(); 
          }}
        >
          ANNULER / NOUVELLE SAISIE
        </button>
      )}
    </form>
  );
}