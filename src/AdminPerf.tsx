import { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Check, X, ChevronUp, ChevronDown, ToggleLeft, ToggleRight } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import './Admin.css';
import './AdminPerf.css';

// ─── TYPES ────────────────────────────────────────────────
interface Metrique {
  id: number;
  key_name: string;
  label: string;
  unit: string;
  icon: string;
  step: number;
  placeholder: string;
  ordre: number;
  actif: number;
}

type FormState = Omit<Metrique, 'id' | 'ordre' | 'actif'>;

const EMPTY: FormState = {
  key_name: '', label: '', unit: 'cm', icon: '📊', step: 1, placeholder: '',
};

// ─── ICÔNES DISPONIBLES ───────────────────────────────────
const ICON_LIST = [
  // Corps & anatomie
  '💪', '🦵', '🦶', '🤚', '🧠', '❤️', '🫁', '🫀', '🦴', '👁️',
  // Sport & volley
  '🏐', '🏀', '⚽', '🎾', '🏋️', '🤸', '🏃', '🤾', '🏊', '🚴',
  // Mesures & performance
  '📏', '📐', '⚖️', '⏱️', '🔢', '📊', '📈', '📉', '🎯', '🔬',
  // Vitesse & puissance
  '⚡', '🔥', '💨', '💥', '🚀', '🌪️', '⚔️', '🛡️', '🎖️', '🏆',
  // Directions & géométrie
  '↔️', '↕️', '⬆️', '⬇️', '🔄', '📍', '🧭', '📌', '🔺', '🔻',
];

// ─── FORMULAIRE (hors composant = stable entre les renders) ──
interface FormFieldsProps {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  iconPickerOpen: boolean;
  setIconPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

function FormFields({ form, setForm, iconPickerOpen, setIconPickerOpen }: FormFieldsProps) {
  return (
    <div className="perf-admin-form">
      <div className="perf-form-row-2">

        {/* ICON PICKER */}
        <div className="perf-form-field">
          <label className="admin-form-label">Icône</label>
          <button
            type="button"
            className="icon-picker-trigger"
            onClick={() => setIconPickerOpen(v => !v)}
          >
            <span className="icon-picker-current">{form.icon}</span>
            <span className="icon-picker-arrow">{iconPickerOpen ? '▲' : '▼'}</span>
          </button>
          {iconPickerOpen && (
            <div className="icon-picker-grid">
              {ICON_LIST.map(ic => (
                <button
                  key={ic}
                  type="button"
                  className={`icon-picker-item ${form.icon === ic ? 'selected' : ''}`}
                  onClick={() => { setForm(f => ({ ...f, icon: ic })); setIconPickerOpen(false); }}
                >
                  {ic}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="perf-form-field" style={{ flex: 3 }}>
          <label className="admin-form-label">Nom affiché *</label>
          <input
            className="input-field"
            value={form.label}
            placeholder="ex: Hauteur attaque"
            onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
          />
        </div>
      </div>

      <div className="perf-form-row-2">
        <div className="perf-form-field">
          <label className="admin-form-label">Clé unique *</label>
          <input
            className="input-field"
            value={form.key_name}
            placeholder="hauteur_attaque"
            onChange={e => setForm(f => ({ ...f, key_name: e.target.value.toLowerCase().replace(/\s/g, '_') }))}
          />
        </div>
        <div className="perf-form-field">
          <label className="admin-form-label">Unité</label>
          <input
            className="input-field"
            value={form.unit}
            placeholder="cm"
            onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
          />
        </div>
      </div>

      <div className="perf-form-row-2">
        <div className="perf-form-field">
          <label className="admin-form-label">Pas (décimales)</label>
          <input
            className="input-field"
            type="number"
            value={form.step}
            step="0.01"
            min="0.001"
            onChange={e => setForm(f => ({ ...f, step: parseFloat(e.target.value) }))}
          />
        </div>
        <div className="perf-form-field">
          <label className="admin-form-label">Exemple (placeholder)</label>
          <input
            className="input-field"
            value={form.placeholder}
            placeholder="280"
            onChange={e => setForm(f => ({ ...f, placeholder: e.target.value }))}
          />
        </div>
      </div>
    </div>
  );
}

// ─── HELPER POST ─────────────────────────────────────────
async function apiPost(url: string, payload: object): Promise<{ status: string; message?: string }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  // Si le serveur renvoie du HTML (erreur PHP 500), éviter le crash JSON
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Réponse serveur invalide : ${text.slice(0, 120)}`);
  }
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────
interface AdminPerfProps {
  API: string;
  showNotification: (msg: string, type?: 'success' | 'error') => void;
}

export default function AdminPerf({ API, showNotification }: AdminPerfProps) {
  const [metriques, setMetriques]           = useState<Metrique[]>([]);
  const [loading, setLoading]               = useState(false);
  const [addOpen, setAddOpen]               = useState(false);
  const [editingId, setEditingId]           = useState<number | null>(null);
  const [form, setForm]                     = useState<FormState>({ ...EMPTY });
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API}?action=get_perf_metriques&t=${Date.now()}`);
      const data = await res.json();
      if (Array.isArray(data)) setMetriques(data);
    } catch { showNotification('Erreur de chargement', 'error'); }
    finally   { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  // ── Ajout ─────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!form.label.trim() || !form.key_name.trim()) {
      showNotification('Nom et clé obligatoires', 'error'); return;
    }
    setLoading(true);
    try {
      const result = await apiPost(API, { action: 'add_perf_metrique', ...form });
      if (result.status === 'success') {
        showNotification('Métrique ajoutée !');
        setAddOpen(false);
        setForm({ ...EMPTY });
        load();
      } else {
        showNotification(result.message || 'Erreur serveur', 'error');
      }
    } catch (e: any) {
      showNotification(e.message ?? 'Erreur connexion', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Modification ──────────────────────────────────────────
  const openEdit = (m: Metrique) => {
    setEditingId(m.id);
    setAddOpen(false);
    setIconPickerOpen(false);
    setForm({ key_name: m.key_name, label: m.label, unit: m.unit, icon: m.icon, step: m.step, placeholder: m.placeholder });
  };

  const handleUpdate = async (m: Metrique) => {
    if (!form.label.trim() || !form.key_name.trim()) {
      showNotification('Nom et clé obligatoires', 'error'); return;
    }
    setLoading(true);
    try {
      const result = await apiPost(API, { action: 'update_perf_metrique', id: m.id, ...form, ordre: m.ordre, actif: m.actif });
      if (result.status === 'success') {
        showNotification('Métrique mise à jour !');
        setEditingId(null);
        load();
      } else {
        showNotification(result.message || 'Erreur serveur', 'error');
      }
    } catch (e: any) {
      showNotification(e.message ?? 'Erreur connexion', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Suppression ───────────────────────────────────────────
  const handleDelete = (m: Metrique) => {
    setConfirm({
      title: `Supprimer "${m.label}" ?`,
      message: 'Toutes les valeurs enregistrées pour cette métrique seront perdues.',
      onConfirm: async () => {
        setConfirm(null);
        setLoading(true);
        try {
          const result = await apiPost(API, { action: 'delete_perf_metrique', id: m.id });
          if (result.status === 'success') { showNotification('Métrique supprimée'); load(); }
          else { showNotification(result.message || 'Erreur serveur', 'error'); }
        } catch (e: any) {
          showNotification(e.message ?? 'Erreur connexion', 'error');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // ── Toggle actif ──────────────────────────────────────────
  const toggleActif = async (m: Metrique) => {
    try {
      await apiPost(API, {
        action: 'update_perf_metrique', id: m.id,
        key_name: m.key_name, label: m.label, unit: m.unit,
        icon: m.icon, step: m.step, placeholder: m.placeholder,
        ordre: m.ordre, actif: m.actif ? 0 : 1,
      });
    } catch { /* silencieux */ }
    load();
  };

  // ── Réordonner ────────────────────────────────────────────
  const moveOrdre = async (m: Metrique, dir: -1 | 1) => {
    const idx  = metriques.findIndex(x => x.id === m.id);
    const swap = metriques[idx + dir];
    if (!swap) return;
    try {
      await Promise.all([
        apiPost(API, { action: 'update_perf_metrique', id: m.id,    key_name: m.key_name,    label: m.label,    unit: m.unit,    icon: m.icon,    step: m.step,    placeholder: m.placeholder,    ordre: swap.ordre, actif: m.actif }),
        apiPost(API, { action: 'update_perf_metrique', id: swap.id, key_name: swap.key_name, label: swap.label, unit: swap.unit, icon: swap.icon, step: swap.step, placeholder: swap.placeholder, ordre: m.ordre,    actif: swap.actif }),
      ]);
    } catch { /* silencieux */ }
    load();
  };

  const sharedFieldProps = { form, setForm, iconPickerOpen, setIconPickerOpen };

  // ─── RENDER ───────────────────────────────────────────────
  return (
    <div className={`view-fade ${loading ? 'is-loading' : ''}`}>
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

      {/* BOUTON AJOUTER */}
      <button
        className="perf-admin-add-btn"
        onClick={() => { setAddOpen(v => !v); setEditingId(null); setForm({ ...EMPTY }); setIconPickerOpen(false); }}
      >
        {addOpen ? <X size={15} /> : <Plus size={15} />}
        {addOpen ? 'Annuler' : 'Ajouter une métrique'}
      </button>

      {/* FORMULAIRE AJOUT */}
      {addOpen && (
        <div className="card view-fade" style={{ marginBottom: 8 }}>
          <h3 className="admin-section-title" style={{ marginBottom: 16 }}>Nouvelle métrique</h3>
          <FormFields {...sharedFieldProps} />
          <button className="btn-submit" onClick={handleAdd} disabled={loading}>
            Créer la métrique
          </button>
        </div>
      )}

      {/* LISTE */}
      <div className="perf-admin-list">
        {metriques.length === 0 && !loading && (
          <p style={{ color: '#444', textAlign: 'center', padding: '20px 0', fontSize: '0.85rem' }}>
            Aucune métrique définie.
          </p>
        )}

        {metriques.map((m, idx) => (
          <div key={m.id} className={`perf-admin-row ${!m.actif ? 'perf-row--inactive' : ''}`}>

            {editingId === m.id ? (
              /* ── MODE ÉDITION ── */
              <div className="perf-edit-block">
                <FormFields {...sharedFieldProps} />
                <div className="perf-edit-actions">
                  <button className="btn-submit" style={{ flex: 1 }} onClick={() => handleUpdate(m)} disabled={loading}>
                    <Check size={14} /> Enregistrer
                  </button>
                  <button className="perf-btn-cancel" onClick={() => { setEditingId(null); setIconPickerOpen(false); }}>
                    <X size={14} /> Annuler
                  </button>
                </div>
              </div>
            ) : (
              /* ── MODE LECTURE ── */
              <>
                <div className="perf-ordre-btns">
                  <button className="perf-ordre-btn" onClick={() => moveOrdre(m, -1)} disabled={idx === 0}><ChevronUp size={12} /></button>
                  <button className="perf-ordre-btn" onClick={() => moveOrdre(m, 1)}  disabled={idx === metriques.length - 1}><ChevronDown size={12} /></button>
                </div>

                <span className="perf-row-icon">{m.icon}</span>
                <div className="perf-row-info">
                  <span className="perf-row-label">{m.label}</span>
                  <span className="perf-row-meta">{m.unit} · pas {m.step} · <code>{m.key_name}</code></span>
                </div>

                <div className="perf-row-actions">
                  <button className="perf-action-btn" onClick={() => toggleActif(m)} title={m.actif ? 'Désactiver' : 'Activer'}>
                    {m.actif ? <ToggleRight size={18} color="#22c55e" /> : <ToggleLeft size={18} color="#444" />}
                  </button>
                  <button className="perf-action-btn" onClick={() => openEdit(m)} title="Modifier">
                    <Pencil size={14} />
                  </button>
                  <button className="perf-action-btn perf-action-btn--del" onClick={() => handleDelete(m)} title="Supprimer">
                    <Trash2 size={14} />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
