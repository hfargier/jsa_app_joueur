import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import confetti from 'canvas-confetti';

const SECTEURS = ["Service", "Réception", "Passe", "Attaque", "Bloc", "Défense"];

export default function AutoEvaluation({ user, API }: { user: any, API: string }) {
  const [secteur, setSecteur] = useState(SECTEURS[0]);
  const [note, setNote] = useState(5);
  const [comment, setComment] = useState("");
  const [history, setHistory] = useState<any[]>([]);

  // Cache Buster pour éviter les données obsolètes
  const loadSecteurHistory = async () => {
    const cb = Date.now();
    const res = await fetch(`${API}?action=get_eval_history&player_id=${user.id}&secteur=${secteur}&cb=${cb}`);
    const data = await res.json();
    setHistory(data);
  };

  useEffect(() => { loadSecteurHistory(); }, [secteur]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(API, {
      method: 'POST',
      body: JSON.stringify({
        action: 'save_auto_eval',
        player_id: user.id,
        secteur,
        note,
        commentaire: comment,
        date_eval: new Date().toISOString().split('T')[0]
      })
    });
    const result = await res.json();
    if (result.status === "success") {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      setComment("");
      loadSecteurHistory();
    }
  };

  return (
    <div className="container">
      <div className="card">
        <h2>AUTO-ÉVALUATION TECHNIQUE</h2>
        <form onSubmit={handleSubmit}>
          <label>SECTEUR DE JEU :</label>
          <select className="input-select" value={secteur} onChange={(e) => setSecteur(e.target.value)}>
            {SECTEURS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <label>TA NOTE (1-10) : <span>{note}/10</span></label>
          <input type="range" min="1" max="10" value={note} onChange={(e) => setNote(parseInt(e.target.value))} />

          <label>COMMENTAIRE / RESSENTI :</label>
          <textarea className="input-field" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Qu'est-ce qui a bien fonctionné ?" />

          <button type="submit" className="btn-submit">ENREGISTRER MA PROGRESSION</button>
        </form>
      </div>

      <div className="card chart-card">
        <h3>ÉVOLUTION : {secteur.toUpperCase()}</h3>
        <div style={{ width: '100%', height: 250 }}>
          <ResponsiveContainer>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="date_eval" hide />
              <YAxis domain={[0, 10]} stroke="#888" />
              <Tooltip contentStyle={{ backgroundColor: '#1e1e1e', border: '1px solid #ffcc00' }} />
              <Line type="monotone" dataKey="note" stroke="#ffcc00" strokeWidth={3} dot={{ fill: '#ffcc00' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}