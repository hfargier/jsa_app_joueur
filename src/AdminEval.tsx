import { useState, useEffect } from 'react';
import { Trash2, Plus, ArrowLeft } from 'lucide-react';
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

  useEffect(() => {
    fetch(`${API}?action=get_all_forms&t=${Date.now()}`)
      .then(r => r.json())
      .then(setForms);
  }, [API]);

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
          Choisir le domaine :
        </label>
        <select
          className="input-select"
          value={selectedForm}
          onChange={e => setSelectedForm(Number(e.target.value))}
        >
          {forms.map(f => (
            <option key={f.id} value={f.id}>{f.nom_formulaire}</option>
          ))}
        </select>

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
