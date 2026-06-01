import React, { useState } from 'react';
import Calendar from 'react-calendar';
import BilanSaisie from './BilanSaisie';
import './HomeView.css';

interface HomeViewProps {
  API: string;
  user: any;
  activeTeam: any;
  history: any[];
  domaines: string[];
  showToast: (m: string, t: any) => void;
  loadHistory: (id: number) => void;
}

export default function HomeView({ API, user, activeTeam, history, domaines, showToast, loadHistory }: HomeViewProps) {
  const [selectedDateItem, setSelectedDateItem] = useState<any>(null);

  const getSessionForDate = (date: Date) => {
    if (!activeTeam) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const searchStr = `${year}-${month}-${day}`;

    return history.find((h) => {
      const sessionDateOnly = h.date_session.split(' ')[0];
      return sessionDateOnly === searchStr && parseInt(h.team_id) === parseInt(activeTeam.id);
    });
  };

  const getValColor = (val: number) => `hsl(${val * 12}, 100%, 50%)`;

  return (
    <div className="view-fade">
      <h2 className="section-title">🟡 BILAN DE SÉANCE 🟡</h2>
      {activeTeam ? (
        <>
          <BilanSaisie 
            API={API} user={user} activeTeam={activeTeam} domaines={domaines} 
            showToast={showToast} existingData={selectedDateItem} 
            onSuccess={() => { loadHistory(user.id); setSelectedDateItem(null); }} 
          />

          <h2 className="section-title" style={{ marginTop: '40px' }}>🟡 HISTORIQUE 🟡</h2>
          <div className="calendar-card">
            <Calendar 
              locale="fr-FR" 
              tileContent={({ date, view }) => view === 'month' && getSessionForDate(date) ? <div className="dot-indicator"></div> : null} 
              onClickDay={(d) => setSelectedDateItem(getSessionForDate(d) || null)} 
            />
          </div>

          {selectedDateItem && (
            <div className="history-card active-session">
              <h3 className="h-date-yellow">
                SÉANCE "{activeTeam.nom_equipe.toUpperCase()}" DU {new Date(selectedDateItem.date_session).toLocaleDateString('fr-FR')}
              </h3>
              <div className="h-list">
                {[
                  { label: 'SATISFACTION', key: 'satisfaction', icon: '❤️' },
                  { label: 'FATIGUE', key: 'rpe', icon: '🤪' },
                  { label: 'TECHNIQUE', key: 'auto_technique', icon: '🏐' },
                  { label: 'PHYSIQUE', key: 'auto_physique', icon: '⚡' },
                  { label: 'MENTAL', key: 'auto_mental', icon: '🧠' }
                ].map((item) => (
                  <div className="h-item" key={item.key}>
                    <span className="h-label">{item.label}</span>
                    <span className="h-val" style={{ color: getValColor(selectedDateItem[item.key]), fontWeight: 'bold' }}>
                      {item.icon} {selectedDateItem[item.key]}/10
                    </span>
                  </div>
                ))}
                <div className="h-item">
                  <span className="h-label">PROGRÈS RESSENTI</span>
                  <span className="h-val-yellow">{selectedDateItem.domaine_progres || 'aucun'}</span>
                </div>
              </div>
              {selectedDateItem.commentaire && (
                <div className="h-comment-box" style={{ borderLeft: '3px solid var(--jsa-yellow)' }}>
                  <strong>Note :</strong> {selectedDateItem.commentaire}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <p>⚠️ Sélectionnez une équipe pour voir votre historique.</p>
        </div>
      )}
    </div>
  );
}