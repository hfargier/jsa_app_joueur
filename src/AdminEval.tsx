import { useState, useEffect } from 'react';
import { Trash2, Plus, ArrowLeft } from 'lucide-react';

// --- INTERFACE ---
interface AdminEvalProps {
  API: string;
  onBack: () => void;
}

export default function AdminEval({ API, onBack }: AdminEvalProps) {
  const [forms, setForms] = useState<any[]>([]);
  const [selectedForm, setSelectedForm] = useState<number>(1);
  const [criteria, setCriteria] = useState<any[]>([]);
  const [newCrit, setNewCrit] = useState({ nom: '', cat: 'Technique' });

  // Chargement initial des formulaires
  useEffect(() => {
    fetch(`${API}?action=get_all_forms&t=${Date.now()}`)
      .then((r) => r.json())
      .then(setForms);
  }, [API]);

  // Chargement des critères au changement de formulaire
  useEffect(() => {
    if (selectedForm) loadCriteria();
  }, [selectedForm, API]);

  const loadCriteria = () => {
    fetch(
      `${API}?action=get_form_criteria&form_id=${selectedForm}&t=${Date.now()}`
    )
      .then((r) => r.json())
      .then(setCriteria);
  };

  const handleAdd = async () => {
    if (!newCrit.nom) return;
    const res = await fetch(API, {
      method: 'POST',
      body: JSON.stringify({
        action: 'add_criterion',
        form_id: selectedForm,
        nom_critere: newCrit.nom,
        categorie: newCrit.cat,
      }),
    });
    const result = await res.json();
    if (result.status === 'success') {
      setNewCrit({ ...newCrit, nom: '' });
      loadCriteria();
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Supprimer ce critère ?')) return;
    await fetch(API, {
      method: 'POST',
      body: JSON.stringify({ action: 'delete_criterion', id }),
    });
    loadCriteria();
  };

  return (
    <div className="container view-fade">
      <div className="card">
        <button
          className="btn-back"
          onClick={onBack}
          style={{
            marginBottom: '15px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <ArrowLeft size={16} /> RETOUR
        </button>

        <h2 style={{ color: 'var(--jsa-yellow)', marginBottom: '20px' }}>
          ⚙️ CONFIGURATION DES FORMULAIRES
        </h2>

        <label style={{ fontSize: '0.8rem', color: '#888' }}>
          CHOISIR LE DOMAINE :
        </label>
        <select
          className="input-select"
          value={selectedForm}
          onChange={(e) => setSelectedForm(Number(e.target.value))}
        >
          {forms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nom_formulaire}
            </option>
          ))}
        </select>

        <div
          className="admin-add-box"
          style={{
            marginTop: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              className="input-field"
              placeholder="Nom du nouveau critère..."
              value={newCrit.nom}
              onChange={(e) => setNewCrit({ ...newCrit, nom: e.target.value })}
              style={{ flex: 1 }}
            />
            <button
              className="btn-submit"
              onClick={handleAdd}
              style={{ padding: '0 20px' }}
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        <div className="criteria-list" style={{ marginTop: '25px' }}>
          {criteria.map((c) => (
            <div
              key={c.id}
              className="critere-card-unit"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px',
                marginBottom: '8px',
              }}
            >
              <div>
                <span style={{ fontWeight: 'bold', color: '#eee' }}>
                  {c.nom_critere}
                </span>
                <div
                  style={{
                    fontSize: '0.7rem',
                    color: 'var(--jsa-yellow)',
                    textTransform: 'uppercase',
                  }}
                >
                  {c.categorie}
                </div>
              </div>
              <button
                onClick={() => handleDelete(c.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ff4444',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
