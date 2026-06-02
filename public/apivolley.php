<?php
/**
 * ============================================================================
 * API VOLLEYTRACK - BACKEND CORE
 * ============================================================================
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

header("Cache-Control: no-cache, no-store, must-revalidate");
header("Pragma: no-cache");
header("Expires: 0");

$json = file_get_contents('php://input');
$data = json_decode($json, true);

if ($data) {
    foreach ($data as $key => $value) {
        $_POST[$key] = $value;
    }
}

// --- CONFIGURATION BDD ---
$host = "127.0.0.1";
$db_name = "semee2289142_1wyhpp";
$username = "semee2289142";
$password = "MYSQLChoune@69";

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db_name;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch(PDOException $e) {
    echo json_encode(["status" => "error", "message" => "Connexion échouée"]);
    exit;
}

// --- AUTO-CRÉATION TABLES PERFORMANCES (modèle EAV dynamique) ---
try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS JSA_JOUEUR_PERF_METRIQUES (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        key_name    VARCHAR(50)  NOT NULL,
        label       VARCHAR(100) NOT NULL,
        unit        VARCHAR(20)  NOT NULL,
        icon        VARCHAR(10)  NOT NULL,
        step        FLOAT        NOT NULL,
        placeholder VARCHAR(20),
        ordre       INT          NOT NULL,
        actif       TINYINT(1)   NOT NULL,
        UNIQUE (key_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (Exception $e) { /* table déjà existante ou droits insuffisants */ }

try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS JSA_JOUEUR_PERF_VALUES (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        player_id   INT   NOT NULL,
        metrique_id INT   NOT NULL,
        valeur      FLOAT NOT NULL,
        date_mesure DATE  NOT NULL,
        INDEX (player_id, metrique_id),
        INDEX (date_mesure)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (Exception $e) { /* idem */ }

// Insertion des métriques par défaut UNIQUEMENT si la table est vide
try {
    $count = $pdo->query("SELECT COUNT(*) FROM JSA_JOUEUR_PERF_METRIQUES")->fetchColumn();
    if ($count == 0) {
        $pdo->exec("INSERT INTO JSA_JOUEUR_PERF_METRIQUES (key_name, label, unit, icon, step, placeholder, ordre, actif) VALUES
            ('reach',               'Reach (bras leve)',  'cm',   'XX_REACH', 1,    '280',  1, 1),
            ('hauteur_attaque',     'Hauteur attaque',    'cm',   'XX_ATT',   1,    '320',  2, 1),
            ('hauteur_bloc',        'Hauteur bloc',       'cm',   'XX_BLOC',  1,    '305',  3, 1),
            ('envergure',           'Envergure',          'cm',   'XX_ENV',   1,    '195',  4, 1),
            ('vitesse_deplacement', 'Test 5-10-5',        's',    'XX_SPD',   0.01, '4.35', 5, 1),
            ('vitesse_service',     'Vitesse service',    'km/h', 'XX_SRV',   1,    '85',   6, 1),
            ('vitesse_attaque',     'Vitesse attaque',    'km/h', 'XX_ATK',   1,    '90',   7, 1)
        ");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='📏' WHERE key_name='reach'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='🏐' WHERE key_name='hauteur_attaque'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='🤚' WHERE key_name='hauteur_bloc'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='↔'  WHERE key_name='envergure'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='⚡' WHERE key_name='vitesse_deplacement'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='💨' WHERE key_name='vitesse_service'");
        $pdo->exec("UPDATE JSA_JOUEUR_PERF_METRIQUES SET icon='💥' WHERE key_name='vitesse_attaque'");
    }
} catch (Exception $e) { /* table non encore disponible */ }

function writeLog($pdo, $action, $status, $message = '', $payload = null) {
    try {
        $stmt = $pdo->prepare("INSERT INTO JSA_LOGS (user_id, action_name, status, message, payload, ip_address, browser_agent) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $userId = $payload['player_id'] ?? ($_GET['player_id'] ?? ($payload['user']['id'] ?? null));
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $agent = $_SERVER['HTTP_USER_AGENT'] ?? 'Inconnu';
        $jsonPayload = $payload ? json_encode($payload) : null;
        $stmt->execute([$userId, $action, $status, $message, $jsonPayload, $ip, $agent]);
    } catch (Exception $e) {}
}

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'];

/**
 * ============================================================================
 * SECTION 1 : ACTIONS DE RÉCUPÉRATION (GET)
 * ============================================================================
 */
if ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    try {
        switch ($action) {
            case 'get_admin_logs':
                $sql = "SELECT l.*, p.prenom, p.nom FROM JSA_LOGS l LEFT JOIN vt_players p ON l.user_id = p.id ORDER BY l.created_at DESC LIMIT 150";
                echo json_encode($pdo->query($sql)->fetchAll());
                break;

            case 'get_all_players':
                $sql = "SELECT p.id, p.prenom, p.nom, p.pseudo, p.password,
                        (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', t.id, 'nom_equipe', t.nom_equipe))
                         FROM vt_player_teams pt JOIN vt_teams t ON pt.team_id = t.id WHERE pt.player_id = p.id) as teams_list
                        FROM vt_players p ORDER BY p.nom ASC";
                $res = $pdo->query($sql)->fetchAll();
                foreach($res as &$row) {
                    $row['teams'] = $row['teams_list'] ? json_decode($row['teams_list'], true) : [];
                    unset($row['teams_list']);
                }
                echo json_encode($res);
                break;

            case 'get_options':
                echo json_encode($pdo->query("SELECT label FROM vt_ref_domaines ORDER BY id ASC")->fetchAll(PDO::FETCH_COLUMN));
                break;

            case 'get_teams':
                echo json_encode($pdo->query("SELECT id, nom_equipe FROM vt_teams ORDER BY nom_equipe ASC")->fetchAll());
                break;

            case 'get_player_history':
                $player_id = $_GET['player_id'] ?? 0;
                $stmt = $pdo->prepare("SELECT * FROM vt_sessions WHERE player_id = ? ORDER BY date_session DESC LIMIT 100");
                $stmt->execute([$player_id]);
                echo json_encode($stmt->fetchAll());
                break;

            case 'get_all_forms':
            case 'fetchModeles':
                $res = $pdo->query("SELECT id, nom_formulaire FROM JSA_JOUEUR_EVAL_FORMULAIRE ORDER BY id ASC")->fetchAll();
                echo json_encode($res);
                break;

           case 'get_form_criteria':
                $form_id = intval($_GET['form_id'] ?? 0);
                $stmt = $pdo->prepare("SELECT id, nom_critere, categorie FROM JSA_JOUEUR_EVAL WHERE formulaire_id = ?");
                $stmt->execute([$form_id]);
                echo json_encode($stmt->fetchAll());
                break;

            // --- CORRECTION MAJEURE ICI ---
            case 'get_eval_stats':
                $player_id = intval($_GET['player_id'] ?? 0);
                $form_id = intval($_GET['form_id'] ?? 0);
                
                // Utilisation des tables réelles JSA_JOUEUR_EVAL_NOTE et JSA_JOUEUR_EVAL
                // On renomme date_saisie en date_note pour le graphique React
                $sql = "SELECT n.note, n.date_saisie as date_note, c.nom_critere 
                        FROM JSA_JOUEUR_EVAL_NOTE n 
                        JOIN JSA_JOUEUR_EVAL c ON n.critere_id = c.id 
                        WHERE n.player_id = ? 
                        AND c.formulaire_id = ? 
                        ORDER BY n.date_saisie ASC";
                
                $stmt = $pdo->prepare($sql);
                $stmt->execute([$player_id, $form_id]);
                echo json_encode($stmt->fetchAll());
                break;

            case 'get_team_events':
                $team_ids = $_GET['team_id'] ?? '';
                $player_id = $_GET['player_id'] ?? 0;
                if (empty($team_ids)) { echo json_encode([]); break; }
                $clean_ids = implode(',', array_map('intval', explode(',', $team_ids)));
                $sql = "SELECT e.*, t.nom_equipe, IFNULL(p.statut, 'En attente') as mon_statut 
                        FROM vt_events e JOIN vt_teams t ON e.team_id = t.id
                        LEFT JOIN vt_event_presence p ON e.id = p.event_id AND p.player_id = :player_id
                        WHERE e.team_id IN ($clean_ids) AND e.date_event >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)
                        ORDER BY e.date_event ASC, e.heure_event ASC";
                $stmt = $pdo->prepare($sql);
                $stmt->execute(['player_id' => $player_id]);
                echo json_encode($stmt->fetchAll());
                break;
            
          case 'get_history_by_criterion':
                $player_id = intval($_GET['player_id'] ?? 0);
                $critere_id = intval($_GET['critere_id'] ?? 0);
                
                // On récupère les notes pour UN critère précis
                // Utilisation des vrais noms de table/colonnes vus sur phpMyAdmin
                $sql = "SELECT note, date_saisie 
                        FROM JSA_JOUEUR_EVAL_NOTE 
                        WHERE player_id = ? 
                        AND critere_id = ? 
                        ORDER BY date_saisie ASC";
                        
                $stmt = $pdo->prepare($sql);
                $stmt->execute([$player_id, $critere_id]);
                $res = $stmt->fetchAll();
                
                // On force le format JSON même si le tableau est vide
                echo json_encode($res ? $res : []);
                break;
                
            // ── MÉTRIQUES PERF (liste pour joueur + admin) ────────
            case 'get_perf_metriques':
                $only_actif = isset($_GET['actif']) ? 1 : null;
                if ($only_actif) {
                    $rows = $pdo->query("SELECT * FROM JSA_JOUEUR_PERF_METRIQUES WHERE actif = 1 ORDER BY ordre ASC")->fetchAll();
                } else {
                    $rows = $pdo->query("SELECT * FROM JSA_JOUEUR_PERF_METRIQUES ORDER BY ordre ASC")->fetchAll();
                }
                // Forcer types numériques
                foreach ($rows as &$r) {
                    $r['id']    = intval($r['id']);
                    $r['step']  = floatval($r['step']);
                    $r['ordre'] = intval($r['ordre']);
                    $r['actif'] = intval($r['actif']);
                }
                echo json_encode($rows);
                break;

            case 'get_player_perf':
                $player_id = intval($_GET['player_id'] ?? 0);
                $stmt = $pdo->prepare(
                    "SELECT v.id, v.metrique_id, v.valeur, v.date_mesure
                     FROM JSA_JOUEUR_PERF_VALUES v
                     WHERE v.player_id = ?
                     ORDER BY v.date_mesure ASC, v.created_at ASC"
                );
                $stmt->execute([$player_id]);
                echo json_encode($stmt->fetchAll());
                break;

            default:
                echo json_encode(["status" => "error", "message" => "Action GET non reconnue : $action"]);
                break;
        }
    } catch (Exception $e) {
        echo json_encode(["status" => "error", "message" => $e->getMessage()]);
    }
    exit;
}

/**
 * ============================================================================
 * SECTION 2 : ACTIONS D'ENREGISTREMENT (POST)
 * ============================================================================
 */
if ($method == 'POST') {
    $action = $data['action'] ?? '';
    try {
        switch ($action) {
            case 'login':
                $stmt = $pdo->prepare("SELECT id, prenom, nom, pseudo, password, role FROM vt_players WHERE pseudo = ? AND password = ?");
                $stmt->execute([$data['pseudo'], $data['password']]);
                $user = $stmt->fetch();
                if ($user) {
                    $stmtTeams = $pdo->prepare("SELECT t.id, t.nom_equipe FROM vt_teams t JOIN vt_player_teams pt ON t.id = pt.team_id WHERE pt.player_id = ?");
                    $stmtTeams->execute([$user['id']]);
                    $user['all_teams'] = $stmtTeams->fetchAll();
                    echo json_encode(["status" => "success", "user" => $user]);
                } else {
                    echo json_encode(["status" => "error", "message" => "Identifiants incorrects"]);
                }
                break;

            case 'submit_bilan_session':
                $team_id = $data['team_id'] ?? 0;
                $sql = "INSERT INTO vt_sessions (player_id, team_id, date_session, satisfaction, rpe, domaine_progres, auto_physique, auto_technique, auto_mental, commentaire) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON DUPLICATE KEY UPDATE satisfaction=VALUES(satisfaction), rpe=VALUES(rpe), domaine_progres=VALUES(domaine_progres), 
                        auto_physique=VALUES(auto_physique), auto_technique=VALUES(auto_technique), auto_mental=VALUES(auto_mental), commentaire=VALUES(commentaire)";
                $stmt = $pdo->prepare($sql);
                $success = $stmt->execute([$data['player_id'], $team_id, $data['date_session'], $data['satisfaction'], $data['rpe'], $data['domaine_progres'], $data['auto_physique'], $data['auto_technique'], $data['auto_mental'], $data['commentaire']]);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'save_multiple_notes':
                $pdo->beginTransaction();
                $player_id = intval($data['player_id']);
                $date_now = date('Y-m-d');
                $stmt = $pdo->prepare("INSERT INTO JSA_JOUEUR_EVAL_NOTE (player_id, critere_id, note, date_saisie) 
                                       VALUES (?, ?, ?, ?) 
                                       ON DUPLICATE KEY UPDATE note = VALUES(note)");
                foreach ($data['notes'] as $n) { 
                    $stmt->execute([$player_id, intval($n['critere_id']), intval($n['note']), $date_now]); 
                }
                $pdo->commit();
                echo json_encode(["status" => "success"]);
                break;

            case 'update_presence':
                $sql = "INSERT INTO vt_event_presence (event_id, player_id, statut) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE statut = VALUES(statut)";
                $stmt = $pdo->prepare($sql);
                $success = $stmt->execute([$data['event_id'], $data['player_id'], $data['statut']]);
                echo json_encode(["status" => "success"]);
                break;

            // ── PERFORMANCES ATHLÉTIQUES ──────────────────────────────
            case 'save_player_perf':
                // Sauvegarde d'UNE valeur pour UNE métrique
                $stmt = $pdo->prepare(
                    "INSERT INTO JSA_JOUEUR_PERF_VALUES (player_id, metrique_id, valeur, date_mesure)
                     VALUES (?, ?, ?, ?)"
                );
                $success = $stmt->execute([
                    intval($data['player_id']),
                    intval($data['metrique_id']),
                    floatval($data['valeur']),
                    $data['date_mesure'],
                ]);
                writeLog($pdo, 'save_player_perf', $success ? 'OK' : 'KO', '', $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            // ── ADMIN : CRUD MÉTRIQUES PERF ───────────────────────────
            case 'add_perf_metrique':
                // Ordre auto = max + 1
                $max = $pdo->query("SELECT COALESCE(MAX(ordre),0)+1 FROM JSA_JOUEUR_PERF_METRIQUES")->fetchColumn();
                $stmt = $pdo->prepare(
                    "INSERT INTO JSA_JOUEUR_PERF_METRIQUES (key_name, label, unit, icon, step, placeholder, ordre, actif)
                     VALUES (?, ?, ?, ?, ?, ?, ?, 1)"
                );
                $success = $stmt->execute([
                    $data['key_name'], $data['label'], $data['unit'],
                    $data['icon'] ?? '?', floatval($data['step'] ?? 1),
                    $data['placeholder'] ?? '', intval($data['ordre'] ?? $max),
                ]);
                writeLog($pdo, 'add_perf_metrique', $success ? 'OK' : 'KO', $data['label'] ?? '', $data);
                echo json_encode(["status" => $success ? "success" : "error", "id" => $pdo->lastInsertId()]);
                break;

            case 'update_perf_metrique':
                $stmt = $pdo->prepare(
                    "UPDATE JSA_JOUEUR_PERF_METRIQUES
                     SET key_name=?, label=?, unit=?, icon=?, step=?, placeholder=?, ordre=?, actif=?
                     WHERE id=?"
                );
                $success = $stmt->execute([
                    $data['key_name'], $data['label'], $data['unit'],
                    $data['icon'] ?? '📊', floatval($data['step'] ?? 1),
                    $data['placeholder'] ?? '', intval($data['ordre'] ?? 0),
                    intval($data['actif'] ?? 1),
                    intval($data['id']),
                ]);
                writeLog($pdo, 'update_perf_metrique', $success ? 'OK' : 'KO', $data['label'] ?? '', $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'delete_perf_metrique':
                $mid = intval($data['id']);
                // Supprimer d'abord les valeurs liées (au cas où FK sans CASCADE)
                $pdo->prepare("DELETE FROM JSA_JOUEUR_PERF_VALUES WHERE metrique_id = ?")->execute([$mid]);
                // Supprimer la métrique
                $stmt = $pdo->prepare("DELETE FROM JSA_JOUEUR_PERF_METRIQUES WHERE id = ?");
                $stmt->execute([$mid]);
                $deleted = $stmt->rowCount();
                writeLog($pdo, 'delete_perf_metrique', $deleted ? 'OK' : 'KO', "Métrique #$mid ($deleted lignes)", $data);
                echo json_encode(["status" => $deleted ? "success" : "error", "message" => $deleted ? "" : "Métrique #$mid introuvable"]);
                break;

            // ── ADMIN : GESTION JOUEURS ───────────────────────────────
            case 'delete_player':
                $pid = intval($data['player_id']);
                $pdo->beginTransaction();
                $pdo->prepare("DELETE FROM vt_player_teams WHERE player_id = ?")->execute([$pid]);
                $pdo->prepare("DELETE FROM vt_sessions WHERE player_id = ?")->execute([$pid]);
                $stmt = $pdo->prepare("DELETE FROM vt_players WHERE id = ?");
                $stmt->execute([$pid]);
                $deleted = $stmt->rowCount();
                $pdo->commit();
                writeLog($pdo, 'delete_player', $deleted ? 'OK' : 'KO', "Joueur #$pid supprimé", $data);
                echo json_encode(["status" => $deleted ? "success" : "error"]);
                break;

            case 'create_team':
                $nom = trim($data['nom_equipe'] ?? '');
                if (!$nom) { echo json_encode(["status" => "error", "message" => "Nom vide"]); break; }
                $stmt = $pdo->prepare("INSERT INTO vt_teams (nom_equipe) VALUES (?)");
                $success = $stmt->execute([$nom]);
                writeLog($pdo, 'create_team', $success ? 'OK' : 'KO', $nom, $data);
                echo json_encode(["status" => $success ? "success" : "error", "id" => $pdo->lastInsertId()]);
                break;

            case 'update_player_teams':
                $player_id = intval($data['player_id']);
                $team_ids  = array_map('intval', $data['team_ids'] ?? []);
                $pdo->beginTransaction();
                $pdo->prepare("DELETE FROM vt_player_teams WHERE player_id = ?")->execute([$player_id]);
                if (!empty($team_ids)) {
                    $stmt = $pdo->prepare("INSERT INTO vt_player_teams (player_id, team_id) VALUES (?, ?)");
                    foreach ($team_ids as $tid) { $stmt->execute([$player_id, $tid]); }
                }
                $pdo->commit();
                writeLog($pdo, 'update_player_teams', 'OK', "Joueur $player_id → équipes " . implode(',', $team_ids), $data);
                echo json_encode(["status" => "success"]);
                break;

            // ── ADMIN : FORMULAIRES D'ÉVALUATION ─────────────────────
            case 'add_criterion':
                $stmt = $pdo->prepare("INSERT INTO JSA_JOUEUR_EVAL (formulaire_id, nom_critere, categorie) VALUES (?, ?, ?)");
                $success = $stmt->execute([intval($data['form_id']), $data['nom_critere'], $data['categorie'] ?? 'Technique']);
                writeLog($pdo, 'add_criterion', $success ? 'OK' : 'KO', $data['nom_critere'] ?? '', $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'delete_criterion':
                $stmt = $pdo->prepare("DELETE FROM JSA_JOUEUR_EVAL WHERE id = ?");
                $success = $stmt->execute([intval($data['id'])]);
                writeLog($pdo, 'delete_criterion', $success ? 'OK' : 'KO', "Critère #{$data['id']} supprimé", $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            // ── INSCRIPTION ───────────────────────────────────────────
            case 'register_player':
                // Vérif unicité pseudo
                $check = $pdo->prepare("SELECT id FROM vt_players WHERE pseudo = ?");
                $check->execute([$data['pseudo']]);
                if ($check->fetch()) {
                    echo json_encode(["status" => "error", "message" => "Pseudo déjà utilisé"]);
                    break;
                }
                $stmt = $pdo->prepare("INSERT INTO vt_players (prenom, nom, pseudo, password, role) VALUES (?, ?, ?, ?, 'joueur')");
                $success = $stmt->execute([$data['prenom'], $data['nom'], $data['pseudo'], $data['password']]);
                writeLog($pdo, 'register_player', $success ? 'OK' : 'KO', "Inscription : {$data['pseudo']}", $data);
                echo json_encode(["status" => $success ? "success" : "error", "id" => $pdo->lastInsertId()]);
                break;

            default:
                echo json_encode(["status" => "error", "message" => "Action POST non reconnue : $action"]);
                break;
        }
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        writeLog($pdo, $action ?? 'unknown', 'KO', $e->getMessage(), $data ?? null);
        echo json_encode(["status" => "error", "message" => $e->getMessage()]);
    }
    exit;
}