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

// Inclure les fonctions utilitaires partagées
require_once 'functions.php';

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

// Ajouter colonne onesignal_id si elle n'existe pas (compatible MySQL 5.x)
try {
    $cols = $pdo->query("SHOW COLUMNS FROM vt_players LIKE 'onesignal_id'")->fetchAll();
    if (empty($cols)) {
        $pdo->exec("ALTER TABLE vt_players ADD COLUMN onesignal_id VARCHAR(100) NULL");
    }
} catch (Exception $e) { /* ignore */ }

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
                // Ajouter colonne visible si elle n'existe pas
                $cols = array_column($pdo->query("SHOW COLUMNS FROM JSA_JOUEUR_EVAL_FORMULAIRE")->fetchAll(), 'Field');
                if (!in_array('visible', $cols)) {
                    $pdo->exec("ALTER TABLE JSA_JOUEUR_EVAL_FORMULAIRE ADD COLUMN visible TINYINT(1) NOT NULL DEFAULT 1");
                }
                if (!in_array('team_id', $cols)) {
                    $pdo->exec("ALTER TABLE JSA_JOUEUR_EVAL_FORMULAIRE ADD COLUMN team_id INT NULL");
                }
                $res = $pdo->query("SELECT id, nom_formulaire, visible, team_id FROM JSA_JOUEUR_EVAL_FORMULAIRE ORDER BY id ASC")->fetchAll();
                echo json_encode($res);
                break;

            case 'get_team_forms':
                // Ajouter colonnes team_id et visible si elles n'existent pas
                $cols = array_column($pdo->query("SHOW COLUMNS FROM JSA_JOUEUR_EVAL_FORMULAIRE")->fetchAll(), 'Field');
                if (!in_array('team_id', $cols)) {
                    $pdo->exec("ALTER TABLE JSA_JOUEUR_EVAL_FORMULAIRE ADD COLUMN team_id INT NULL");
                }
                if (!in_array('visible', $cols)) {
                    $pdo->exec("ALTER TABLE JSA_JOUEUR_EVAL_FORMULAIRE ADD COLUMN visible TINYINT(1) NOT NULL DEFAULT 1");
                }

                // Récupérer les IDs d'équipes du joueur
                $teamIds = array_filter(array_map('intval', explode(',', $_GET['team_ids'] ?? '')));

                if (empty($teamIds)) {
                    // Aucune équipe : formulaires globaux (team_id NULL) et visibles
                    $res = $pdo->query("SELECT id, nom_formulaire FROM JSA_JOUEUR_EVAL_FORMULAIRE WHERE visible = 1 AND team_id IS NULL ORDER BY id ASC")->fetchAll();
                } else {
                    // Formulaires globaux (team_id NULL) OU liés à une des équipes du joueur
                    $in = implode(',', $teamIds);
                    $res = $pdo->query("SELECT id, nom_formulaire FROM JSA_JOUEUR_EVAL_FORMULAIRE WHERE visible = 1 AND (team_id IS NULL OR team_id IN ($in)) ORDER BY id ASC")->fetchAll();
                }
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

                // Récupère la dernière note de chaque jour pour éviter les doublons
                $sql = "SELECT MAX(id) as id FROM JSA_JOUEUR_EVAL_NOTE
                        WHERE player_id = ? AND critere_id = ?
                        GROUP BY DATE(date_saisie)
                        ORDER BY date_saisie ASC";

                $stmt = $pdo->prepare($sql);
                $stmt->execute([$player_id, $critere_id]);
                $ids = $stmt->fetchAll(PDO::FETCH_COLUMN);

                $res = [];
                if (!empty($ids)) {
                    $placeholders = implode(',', $ids);
                    $query = "SELECT note, date_saisie FROM JSA_JOUEUR_EVAL_NOTE
                              WHERE id IN ($placeholders) ORDER BY date_saisie ASC";
                    $res = $pdo->query($query)->fetchAll();
                }

                echo json_encode($res ?: []);
                break;
                
            // ── MÉTRIQUES PERF (liste pour joueur + admin) ────────
            case 'debug_notif':
                $teamId = intval($_GET['team_id'] ?? 0);

                // Vérifier si la colonne existe
                $colExists = !empty($pdo->query("SHOW COLUMNS FROM vt_players LIKE 'onesignal_id'")->fetchAll());

                // Créer la colonne si besoin
                if (!$colExists) {
                    try {
                        $pdo->exec("ALTER TABLE vt_players ADD COLUMN onesignal_id VARCHAR(100) NULL");
                        $colExists = true;
                        $colMsg = 'Colonne créée maintenant';
                    } catch (Exception $e) {
                        $colMsg = 'Erreur création : ' . $e->getMessage();
                    }
                } else {
                    $colMsg = 'Colonne présente';
                }

                $players = [];
                if ($colExists && $teamId) {
                    $stmt = $pdo->prepare(
                        "SELECT p.id, p.prenom, p.nom, p.onesignal_id
                         FROM vt_players p
                         JOIN vt_player_teams pt ON pt.player_id = p.id
                         WHERE pt.team_id = ?"
                    );
                    $stmt->execute([$teamId]);
                    $players = $stmt->fetchAll();
                }

                $osIds = array_values(array_filter(array_column($players, 'onesignal_id')));

                $result = [
                    'column_status'  => $colMsg,
                    'team_id'        => $teamId,
                    'players'        => $players,
                    'os_ids_count'   => count($osIds),
                    'os_ids'         => $osIds,
                    'onesignal_result' => null,
                ];

                if (!empty($osIds)) {
                    $result['onesignal_result'] = sendPush(
                        $osIds,
                        '🏐 Test JSA',
                        'Ceci est une notification de test !'
                    );
                } else {
                    $result['warning'] = $colExists
                        ? 'Colonne présente mais aucun onesignal_id — les joueurs doivent ouvrir l\'app et cliquer "Re-synchroniser l\'appareil" dans leur profil'
                        : 'Colonne absente — déploie le PHP';
                }

                header('Content-Type: application/json');
                echo json_encode($result, JSON_PRETTY_PRINT);
                break;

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
                     ORDER BY v.date_mesure ASC, v.id ASC"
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
                $stmt = $pdo->prepare("SELECT id, prenom, nom, pseudo, password, role, telephone FROM vt_players WHERE pseudo = ? AND password = ?");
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

            // ── ÉVÉNEMENTS (créés depuis l'app coach) ─────────────────
            case 'create_event':
                $stmt = $pdo->prepare(
                    "INSERT INTO vt_events (team_id, type_event, date_event, heure_event, lieu, adversaire, commentaire)
                     VALUES (?, ?, ?, ?, ?, ?, ?)"
                );
                $success = $stmt->execute([
                    intval($data['team_id']),
                    $data['type_event'],
                    $data['date_event'],
                    $data['heure_event'],
                    $data['lieu'] ?? '',
                    $data['adversaire'] ?? null,
                    $data['commentaire'] ?? null,
                ]);
                $newEventId = $pdo->lastInsertId();

                if ($success) {
                    // Notifier tous les joueurs de l'équipe
                    $osIds = getTeamOsIds($pdo, intval($data['team_id']));
                    if (!empty($osIds)) {
                        $date  = (new DateTime($data['date_event']))->format('d/m/Y');
                        $heure = substr($data['heure_event'], 0, 5);
                        $type  = $data['type_event'] === 'Match' ? '🏆 Match' : '🏐 Séance';
                        sendPush(
                            $osIds,
                            "{$type} ajouté — {$date} à {$heure}",
                            "Un nouvel événement a été planifié. Va dans Mon Planning pour confirmer ta présence !",
                            ['type' => 'event', 'event_id' => $newEventId]
                        );
                    }
                }
                writeLog($pdo, 'create_event', $success ? 'OK' : 'KO', '', $data);
                echo json_encode(["status" => $success ? "success" : "error", "id" => $newEventId]);
                break;

            // Notification manuelle nouveaux joueurs → nouvelle éval dispo
            case 'notify_new_eval':
                $teamIds = isset($data['team_ids']) ? array_map('intval', $data['team_ids']) : [];
                $title   = $data['title']   ?? '📊 Nouvelle auto-évaluation disponible';
                $message = $data['message'] ?? 'Ton coach a ajouté un nouveau formulaire d\'auto-évaluation. Fonce le remplir !';
                $allIds  = [];
                foreach ($teamIds as $tid) {
                    $allIds = array_merge($allIds, getTeamOsIds($pdo, $tid));
                }
                $allIds = array_unique($allIds);
                if (!empty($allIds)) sendPush($allIds, $title, $message, ['type' => 'evaluation']);
                echo json_encode(["status" => "success", "notified" => count($allIds)]);
                break;

            case 'update_presence':
                $sql = "INSERT INTO vt_event_presence (event_id, player_id, statut) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE statut = VALUES(statut)";
                $stmt = $pdo->prepare($sql);
                $success = $stmt->execute([$data['event_id'], $data['player_id'], $data['statut']]);
                echo json_encode(["status" => "success"]);
                break;

            // Notifier les joueurs avec présences en attente (appelable manuellement ou par cron)
            case 'notify_pending_presences':
                $teamId = intval($data['team_id'] ?? 0);
                // Joueurs de l'équipe avec au moins un événement à venir sans réponse
                $stmt = $pdo->prepare(
                    "SELECT DISTINCT p.onesignal_id, p.prenom,
                        (SELECT COUNT(*) FROM vt_events e
                         LEFT JOIN vt_event_presence ep ON e.id = ep.event_id AND ep.player_id = p.id
                         WHERE e.team_id = :tid AND e.date_event >= CURDATE()
                         AND (ep.statut IS NULL OR ep.statut = 'En attente')) as pending_count
                     FROM vt_players p
                     JOIN vt_player_teams pt ON pt.player_id = p.id
                     WHERE pt.team_id = :tid2 AND p.onesignal_id IS NOT NULL"
                );
                $stmt->execute([':tid' => $teamId, ':tid2' => $teamId]);
                $rows = $stmt->fetchAll();
                $sent = 0;
                foreach ($rows as $row) {
                    if ($row['pending_count'] > 0) {
                        sendPush(
                            [$row['onesignal_id']],
                            '🏐 JSA — Réponds à tes événements !',
                            "{$row['prenom']}, tu as {$row['pending_count']} événement(s) sans réponse.",
                            ['type' => 'event']
                        );
                        $sent++;
                    }
                }
                echo json_encode(["status" => "success", "notified" => $sent]);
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
            case 'toggle_form_visible':
                $stmt = $pdo->prepare("UPDATE JSA_JOUEUR_EVAL_FORMULAIRE SET visible = ? WHERE id = ?");
                $success = $stmt->execute([intval($data['visible']), intval($data['id'])]);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'add_criterion':
                $stmt = $pdo->prepare("INSERT INTO JSA_JOUEUR_EVAL (formulaire_id, nom_critere, categorie) VALUES (?, ?, ?)");
                $success = $stmt->execute([intval($data['form_id']), $data['nom_critere'], $data['categorie'] ?? 'Technique']);
                writeLog($pdo, 'add_criterion', $success ? 'OK' : 'KO', $data['nom_critere'] ?? '', $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'create_eval_form':
                $stmt = $pdo->prepare("INSERT INTO JSA_JOUEUR_EVAL_FORMULAIRE (nom_formulaire) VALUES (?)");
                $success = $stmt->execute([$data['nom_formulaire']]);
                $formId  = $pdo->lastInsertId();
                if ($success) {
                    // Récupérer tous les onesignal_id actifs
                    $osIds = $pdo->query("SELECT onesignal_id FROM vt_players WHERE onesignal_id IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN);
                    if (!empty($osIds)) {
                        sendPush(
                            $osIds,
                            '📊 Nouveau formulaire d\'auto-évaluation',
                            "Un nouveau formulaire \"{$data['nom_formulaire']}\" est disponible. Évalue-toi maintenant !",
                            ['type' => 'evaluation', 'form_id' => $formId]
                        );
                    }
                }
                writeLog($pdo, 'create_eval_form', $success ? 'OK' : 'KO', $data['nom_formulaire'] ?? '', $data);
                echo json_encode(["status" => $success ? "success" : "error", "id" => $formId]);
                break;

            case 'delete_criterion':
                $stmt = $pdo->prepare("DELETE FROM JSA_JOUEUR_EVAL WHERE id = ?");
                $success = $stmt->execute([intval($data['id'])]);
                writeLog($pdo, 'delete_criterion', $success ? 'OK' : 'KO', "Critère #{$data['id']} supprimé", $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            // ── ONESIGNAL ─────────────────────────────────────────────
            case 'update_player_phone':
                $stmt = $pdo->prepare("UPDATE vt_players SET telephone = ? WHERE id = ?");
                $success = $stmt->execute([trim($data['telephone'] ?? ''), intval($data['player_id'])]);
                writeLog($pdo, 'update_player_phone', $success ? 'OK' : 'KO', '', $data);
                echo json_encode(["status" => $success ? "success" : "error"]);
                break;

            case 'save_onesignal_id':
                $osId     = trim($data['onesignal_id'] ?? '');
                $playerId = intval($data['player_id'] ?? 0);
                if (!$osId || !$playerId) {
                    echo json_encode(["status" => "error", "message" => "Paramètres manquants", "received" => $data]);
                    break;
                }
                // Vérifier que la colonne existe
                $cols = $pdo->query("SHOW COLUMNS FROM vt_players LIKE 'onesignal_id'")->fetchAll();
                if (empty($cols)) {
                    $pdo->exec("ALTER TABLE vt_players ADD COLUMN onesignal_id VARCHAR(100) NULL");
                }
                $stmt = $pdo->prepare("UPDATE vt_players SET onesignal_id = ? WHERE id = ?");
                $stmt->execute([$osId, $playerId]);
                $affected = $stmt->rowCount();
                echo json_encode([
                    "status"   => "success",
                    "affected" => $affected,
                    "saved_id" => $osId,
                    "player"   => $playerId,
                ]);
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
                $telephone = trim($data['telephone'] ?? '');
                $stmt = $pdo->prepare("INSERT INTO vt_players (prenom, nom, pseudo, password, role, telephone) VALUES (?, ?, ?, ?, 'joueur', ?)");
                $success = $stmt->execute([$data['prenom'], $data['nom'], $data['pseudo'], $data['password'], $telephone]);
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