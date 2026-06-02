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
  Users,
} from 'lucide-react';
import './MesEvenements.css';

interface Event {
  id: number;
  type_event: 'Entraînement' | 'Match' | 'Tournoi' | 'Autre';
  date_event: string;
  heure_event: string;
  lieu: string;
  adversaire?: string;
  commentaire?: string;
  mon_statut: 'Présent' | 'Absent' | 'En attente';
  nom_equipe: string;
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
      const isPending = e.mon_statut === 'En attente' || !e.mon_statut;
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

  const fetchEvents = () => {
    if (!user?.id || !user?.all_teams) return;
    setLoading(true);
    const teamIds = user.all_teams.map((t: any) => t.id).join(',');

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
      <div className="loader-full">
        <Loader2 className="spinner" size={36} />
        <p>Chargement du planning...</p>
      </div>
    );
  }

  const UpcomingSection = ({ title, list }: { title: string; list: Event[] }) => (
    <div style={{ marginBottom: '20px' }}>
      <h3 className="week-label">
        <CalendarIcon size={13} /> {title}
      </h3>
      <div className="upcoming-scroll">
        {list.length > 0 ? list.map((e) => (
          <div key={e.id} className={`upcoming-card ${e.mon_statut === 'En attente' || !e.mon_statut ? 'border-waiting' : ''}`}>
            <div className={`up-status-dot ${e.mon_statut ? e.mon_statut.toLowerCase().replace(' ', '-') : 'en-attente'}`}>
              {(e.mon_statut === 'En attente' || !e.mon_statut) && <AlertCircle size={10} />}
            </div>

            <div className="up-date">{formatShortDate(e.date_event)}</div>

            <div className="up-team-tag">
              <Users size={9} /> {e.nom_equipe}
            </div>

            <div className="up-type">
              {e.type_event === 'Match' ? <Trophy size={11} /> : <Dumbbell size={11} />}
              {e.type_event === 'Match' ? `VS ${e.adversaire}` : 'Séance'}
            </div>

            <div className="up-info">
              <Clock size={9} /> {e.heure_event.substring(0, 5)}
            </div>

            <div className="up-actions-row">
              <button
                className={`up-btn-thumb up-thumb-up ${e.mon_statut === 'Présent' ? 'active' : ''}`}
                onClick={() => handlePresence(e.id, 'Présent')}
              >
                <ThumbsUp size={13} />
              </button>
              <button
                className={`up-btn-thumb up-thumb-down ${e.mon_statut === 'Absent' ? 'active' : ''}`}
                onClick={() => handlePresence(e.id, 'Absent')}
              >
                <ThumbsDown size={13} />
              </button>
            </div>
          </div>
        )) : (
          <p className="no-events-msg">Aucun événement</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="view-fade">
      <h2 className="section-title">
        <CalendarCheck size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
        MON PLANNING GLOBAL
        <CalendarCheck size={18} style={{ marginLeft: '8px', verticalAlign: 'middle' }} />
      </h2>

      <UpcomingSection title="Cette semaine" list={thisWeek} />
      <UpcomingSection title="Semaine prochaine" list={nextWeek} />

      <h2 className="section-title" style={{ marginTop: '24px' }}>
        <CalendarDays size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
        CALENDRIER
        <CalendarDays size={18} style={{ marginLeft: '8px', verticalAlign: 'middle' }} />
      </h2>

      <div className="calendar-card">
        <Calendar
          locale="fr-FR"
          tileClassName={({ date, view }) =>
            view === 'month' && getEventsForDate(date).length > 0 ? 'has-event-circle' : null
          }
          tileContent={({ date, view }) => {
            const evs = getEventsForDate(date);
            if (view === 'month' && evs.some(e => e.mon_statut === 'En attente' || !e.mon_statut)) {
              return (
                <div className="event-indicators-wrapper">
                  <AlertCircle size={11} className="wait-icon-calendar" />
                </div>
              );
            }
            return null;
          }}
          onClickDay={(d) => setSelectedDayEvents(getEventsForDate(d))}
        />
      </div>

      {selectedDayEvents.length > 0 && (
        <div className="events-list">
          {selectedDayEvents.map((e) => (
            <div key={e.id} className="event-detail-card">
              <div className="event-detail-top">
                <span className={`badge-event ${e.type_event.toLowerCase()}`}>
                  {e.type_event === 'Match' ? <Trophy size={10} /> : <Dumbbell size={10} />}
                  {e.type_event}
                </span>
                <span className="event-team-name">{e.nom_equipe}</span>
                <span className="event-time">
                  <Clock size={12} /> {e.heure_event.substring(0, 5)}
                </span>
              </div>

              <p className="event-detail-title">
                {e.type_event === 'Match' ? `VS ${e.adversaire}` : 'Séance d\'entraînement'}
              </p>

              <p className="event-detail-location">
                <MapPin size={13} /> {e.lieu}
              </p>

              <div className="presence-toggle-group">
                <button
                  className={`btn-pres ${e.mon_statut === 'Présent' ? 'is-present' : ''}`}
                  onClick={() => handlePresence(e.id, 'Présent')}
                >
                  <ThumbsUp size={13} /> Présent
                </button>
                <button
                  className={`btn-pres ${e.mon_statut === 'Absent' ? 'is-absent' : ''}`}
                  onClick={() => handlePresence(e.id, 'Absent')}
                >
                  <ThumbsDown size={13} /> Absent
                </button>
              </div>

              {e.mon_statut && e.mon_statut !== 'En attente' && (
                <button
                  className="btn-cancel-presence"
                  onClick={() => handlePresence(e.id, 'En attente')}
                >
                  <X size={11} /> Annuler ma réponse
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
