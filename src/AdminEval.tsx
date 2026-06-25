import { useState, useEffect } from 'react';
import { Trash2, Plus, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import './Admin.css';

interface AdminEvalProps {
  API: string;
  onBack: () => void;
}

export default function AdminEval({ API, onBack }: AdminEvalProps) {
  const [forms, setForms] = useState<any[]>([]);
  const [selectedForm, setSelectedForm] = useState<number>(1);
  const [criteria, setCriteria] = useState<any[]>([]);
  const [newCrit, setNewCrit] = useState({ nom: '', cat: 'Technique' });

  const loadForms = () => {
    fetch(`${API}?action=get_all_forms&t=${Date.now()}`)
      .then(r => r.json())
      .then(setForms);
  };

  useEffect(() => { loadForms(); }, [API]);

  const toggleVisible = async (form: any) => {
    await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_form_visible', id: form.id, visible: form.visible ? 0 : 1 }),
    });
    loadForms();
  };

  useEffect(() => {
    if (selectedForm) loadCriteria();
  }, [selectedForm, API]);

  const loadCriteria = () => {
    fetch(`${API}?action=get_form_criteria&form_id=${selectedForm}&t=${Date.now()}`)
      .then(r => r.json())
      .then(setCriteria);
  };

  const handleAdd = async () => {
    if (!newCrit.nom.trim()) return;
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
    <div className="view-fade">
      <div className="card">
        <button className="btn-back" onClick={onBack}>
          <ArrowLeft size={15} /> Retour
        </button>

        <h2 className="admin-eval-title">⚙️ Configuration des formulaires</h2>

        <label className="admin-form-label" style={{ marginTop: '16px' }}>
          Choisir le formulaire :
        </label>

        {/* Liste des formulaires avec toggle visibilité */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
          {forms.map(f => (
            <div
              key={f.id}
              onClick={() => setSelectedForm(f.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 14px',
                borderRadius: 10,
                border: `1.5px solid ${selectedForm === f.id ? 'var(--jsa-yellow)' : '#222'}`,
                background: selectedForm === f.id ? 'rgba(255,204,0,0.06)' : '#111',
                cursor: 'pointer', opacity: f.visible === 0 ? 0.45 : 1,
              }}
            >
              <span style={{ flex: 1, fontSize: '0.85rem', fontWeight: 600, color: '#ddd' }}>
                {f.nom_formulaire}
              </span>
              <button
                onClick={e => { e.stopPropagation(); toggleVisible(f); }}
                title={f.visible === 0 ? 'Rendre visible' : 'Masquer'}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: f.visible === 0 ? '#444' : '#22c55e', padding: 4 }}
              >
                {f.visible === 0 ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          ))}
        </div>

        <div className="admin-add-box">
          <input
            className="input-field"
            placeholder="Nom du nouveau critère…"
            value={newCrit.nom}
            onChange={e => setNewCrit({ ...newCrit, nom: e.target.value })}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
          />
          <button className="btn-submit" onClick={handleAdd}>
            <Plus size={17} />
          </button>
        </div>

        <div className="criteria-list">
          {criteria.map(c => (
            <div key={c.id} className="critere-row">
              <div>
                <div className="critere-row-name">{c.nom_critere}</div>
                <div className="critere-row-cat">{c.categorie}</div>
              </div>
              <button className="btn-del-crit" onClick={() => handleDelete(c.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
