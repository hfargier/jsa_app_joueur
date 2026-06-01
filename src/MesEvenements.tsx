import { useState, useEffect } from 'react';
import Calendar from 'react-calendar';
import { 
  Calendar as CalendarIcon, 
  CalendarDays, 
  CalendarCheck,
  Loader2,
  Clock,
  MapPin,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  Trophy,
  Dumbbell,
  X,
  Users // Import pour afficher l'icône d'équipe
} from 'lucide-react';

interface Event {
  id: number;
  type_event: 'Entraînement' | 'Match' | 'Tournoi' | 'Autre';
  date_event: string;
  heure_event: string;
  lieu: string;
  adversaire?: string;
  commentaire?: string;
  mon_statut: 'Présent' | 'Absent' | 'En attente';
  nom_equipe: string; // Ajout du nom de l'équipe pour le planning global
}

interface MesEvenementsProps {
  user: any;
  API: string;
  onNotificationChange: (hasPending: boolean) => void;
}

export default function MesEvenements({ user, API, onNotificationChange }: MesEvenementsProps) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedDayEvents, setSelectedDayEvents] = useState<Event[]>([]);
  const [thisWeek, setThisWeek] = useState<Event[]>([]);
  const [nextWeek, setNextWeek] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);

  // --- 1. LOGIQUE DE CALCUL DES SEMAINES ---
  const splitEventsByWeeks = (allEvents: Event[]) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const currentDay = today.getDay();
    const diffToSunday = currentDay === 0 ? 0 : 7 - currentDay;
    const endOfThisWeek = new Date(today);
    endOfThisWeek.setDate(today.getDate() + diffToSunday);
    
    const endOfNextWeek = new Date(endOfThisWeek);
    endOfNextWeek.setDate(endOfThisWeek.getDate() + 7);
    endOfNextWeek.setHours(23, 59, 59, 999);

    const hasPendingNear = allEvents.some(e => {
      const eventDate = new Date(e.date_event);
      const isPending = (e.mon_statut === 'En attente' || !e.mon_statut);
      const isNear = eventDate >= today && eventDate <= endOfNextWeek;
      return isPending && isNear;
    });

    onNotificationChange(hasPendingNear);

    setThisWeek(allEvents.filter(e => {
      const d = new Date(e.date_event);
      return d >= today && d <= endOfThisWeek;
    }));

    setNextWeek(allEvents.filter(e => {
      const d = new Date(e.date_event);
      return d > endOfThisWeek && d <= endOfNextWeek;
    }));
  };

  // --- 2. RÉCUPÉRATION GLOBALE ---
  const fetchEvents = () => {
    if (!user?.id || !user?.all_teams) return;
    
    setLoading(true);
    // On extrait tous les IDs d'équipes du joueur
    const teamIds = user.all_teams.map((t: any) => t.id).join(',');

    // Note : L'API doit être capable de gérer team_id comme une liste (ex: IN (1,2))
    fetch(`${API}?action=get_team_events&team_id=${teamIds}&player_id=${user.id}&t=${Date.now()}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setEvents(data);
          splitEventsByWeeks(data);
          if (selectedDayEvents.length > 0) {
            const currentDStr = selectedDayEvents[0].date_event;
            setSelectedDayEvents(data.filter(e => e.date_event === currentDStr));
          }
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchEvents();
  }, [user?.id, user?.all_teams]);

  const handlePresence = async (eventId: number, statut: string) => {
    await fetch(API, {
      method: 'POST',
      body: JSON.stringify({ action: 'update_presence', event_id: eventId, player_id: user.id, statut }),
    });
    fetchEvents();
  };

  const getEventsForDate = (date: Date) => {
    const dStr = date.toLocaleDateString('en-CA');
    return events.filter(e => e.date_event === dStr);
  };

  const formatShortDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  };

  if (loading && events.length === 0) {
    return (
      <div className="loader-full" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '200px', color: 'var(--jsa-yellow)' }}>
        <Loader2 className="spinner" size={40} />
        <p style={{ marginTop: '10px', fontSize: '0.9rem' }}>Chargement du planning global...</p>
      </div>
    );
  }

  const RenderUpcomingSection = ({ title, list }: { title: string; list: Event[] }) => (
    <div style={{ marginBottom: '15px' }}>
      <h3 className="week-label" style={{ color: '#666', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '8px', paddingLeft: '5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
        <CalendarIcon size={14} /> {title}
      </h3>
      <div className="upcoming-scroll">
        {list.length > 0 ? (
          list.map((e) => (
            <div key={e.id} className={`upcoming-card ${e.mon_statut === 'En attente' ? 'border-waiting' : ''}`}>
              <div className="up-date">{formatShortDate(e.date_event)}</div>
              
              {/* AFFICHAGE DE L'ÉQUIPE CONCERNÉE */}
              <div className="up-team-tag" style={{ fontSize: '0.65rem', color: 'var(--jsa-yellow)', fontWeight: 'bold', marginBottom: '4px' }}>
                <Users size={10} style={{marginRight: '3px'}}/> {e.nom_equipe}
              </div>

              <div className="up-type">
                {e.type_event === 'Match' ? <Trophy size={12} /> : <Dumbbell size={12} />}
                {e.type_event === 'Match' ? ` VS ${e.adversaire}` : ' SÉANCE'}
              </div>
              <div className="up-info"><Clock size={10} /> {e.heure_event.substring(0, 5)}</div>

              <div className="up-actions-row">
                <button className={`up-btn-thumb up-thumb-up ${e.mon_statut === 'Présent' ? 'active' : ''}`} onClick={() => handlePresence(e.id, 'Présent')}><ThumbsUp size={14} /></button>
                <button className={`up-btn-thumb up-thumb-down ${e.mon_statut === 'Absent' ? 'active' : ''}`} onClick={() => handlePresence(e.id, 'Absent')}><ThumbsDown size={14} /></button>
              </div>

              <div className={`up-status-dot ${e.mon_statut ? e.mon_statut.toLowerCase().replace(' ', '-') : 'en-attente'}`}>
                {(e.mon_statut === 'En attente' || !e.mon_statut) ? <AlertCircle size={10} /> : ''}
              </div>
            </div>
          ))
        ) : (
          <p style={{ color: '#444', fontSize: '0.75rem', paddingLeft: '10px' }}>Aucun événement</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="view-fade container">
      <h2 className="section-title">
        <CalendarCheck size={20} style={{ marginRight: '8px' }} /> 
        MON PLANNING GLOBAL
        <CalendarCheck size={20} style={{ marginLeft: '8px' }} />
      </h2>
      
      <RenderUpcomingSection title="Cette semaine" list={thisWeek} />
      <RenderUpcomingSection title="Semaine prochaine" list={nextWeek} />

      <h2 className="section-title" style={{ marginTop: '30px' }}>
        <CalendarDays size={20} style={{ marginRight: '8px' }} /> 
        CALENDRIER
        <CalendarDays size={20} style={{ marginLeft: '8px' }} />
      </h2>

      <div className="calendar-card events-calendar-wrapper">
        <Calendar
          locale="fr-FR"
          tileClassName={({ date, view }) =>
            view === 'month' && getEventsForDate(date).length > 0 ? 'has-event-circle' : null
          }
          tileContent={({ date, view }) => {
            const evs = getEventsForDate(date);
            if (view === 'month' && evs.length > 0 && evs.some(e => e.mon_statut === 'En attente' || !e.mon_statut)) {
              return (
                <div className="event-indicators-wrapper">
                  <AlertCircle size={12} className="wait-icon-calendar" />
                </div>
              );
            }
            return null;
          }}
          onClickDay={(d) => setSelectedDayEvents(getEventsForDate(d))}
        />
      </div>

      <div className="events-list" style={{ marginTop: '25px' }}>
        {selectedDayEvents.map((e) => (
          <div key={e.id} className="critere-card-unit">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px' }}>
                  <span className={`badge-event ${e.type_event.toLowerCase()}`}>
                    {e.type_event === 'Match' ? <Trophy size={10} /> : <Dumbbell size={10} />} {e.type_event}
                  </span>
                  <span style={{ color: 'var(--jsa-yellow)', fontWeight: 'bold', fontSize: '0.75rem' }}>
                    {e.nom_equipe}
                  </span>
                  <span style={{ color: '#888', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} /> {e.heure_event.substring(0, 5)}
                  </span>
                </div>
                <h3 style={{ margin: '0 0 5px 0', color: 'var(--jsa-yellow)', fontSize: '1.1rem' }}>
                  {e.type_event === 'Match' ? `VS ${e.adversaire}` : 'SÉANCE ENTRAÎNEMENT'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#ccc', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <MapPin size={14} /> {e.lieu}
                </p>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <div className="presence-toggle-group">
                  <button className={`btn-pres ${e.mon_statut === 'Présent' ? 'is-present' : ''}`} onClick={() => handlePresence(e.id, 'Présent')}><ThumbsUp size={14} /> PRÉSENT</button>
                  <button className={`btn-pres ${e.mon_statut === 'Absent' ? 'is-absent' : ''}`} onClick={() => handlePresence(e.id, 'Absent')}><ThumbsDown size={14} /> ABSENT</button>
                </div>
                {(e.mon_statut && e.mon_statut !== 'En attente') && (
                  <button onClick={() => handlePresence(e.id, 'En attente')} style={{ background: 'none', border: 'none', color: '#666', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', textTransform: 'uppercase', fontWeight: 'bold' }}>
                    <X size={12} /> Annuler ma réponse
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}