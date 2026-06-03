<?php
/**
 * cron_notifications.php — JSA Volley
 * À planifier toutes les 15 minutes sur le serveur :
 *   *\/15 * * * * php /htdocs/API/cron_notifications.php >> /htdocs/API/cron.log 2>&1
 */

// ── Config BDD ─────────────────────────────────────────────
$host     = "127.0.0.1";
$db_name  = "semee2289142_1wyhpp";
$username = "semee2289142";
$password = "MYSQLChoune@69";

// ── Config OneSignal ───────────────────────────────────────
define('OS_APP_ID',  '9dfaa6be-7e40-4370-8eaa-5b1642f60b6b');
define('OS_API_KEY', 'os_v2_app_tx5knpt6ibbxbdvklmlef5qlnmbflpogkpuununuqabu62v6a43q2wlx6lso2j7ke3ewz2ywn4s7mwuhtvsfxzpe7mwo7mniphfnfba');

// Durée supposée d'une séance en minutes (notif bilan = fin + 30min)
define('SESSION_DURATION_MIN', 90);
define('BILAN_DELAY_MIN',      30);

// ── Connexion BDD ──────────────────────────────────────────
try {
    $pdo = new PDO("mysql:host=$host;dbname=$db_name;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    echo "[CRON ERROR] Connexion BDD : " . $e->getMessage() . "\n";
    exit(1);
}

// ── Auto-création table log notifs ─────────────────────────
$pdo->exec("CREATE TABLE IF NOT EXISTS vt_notif_log (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    player_id   INT         NOT NULL,
    ref_id      INT         NULL,
    notif_type  VARCHAR(50) NOT NULL,
    sent_at     DATETIME    NOT NULL,
    INDEX (player_id, notif_type, ref_id)
)");

$now  = new DateTime();
$sent = 0;

echo "[CRON] " . $now->format('Y-m-d H:i:s') . " — Démarrage\n";

// ══════════════════════════════════════════════════════════
// NOTIFICATION 1 : Rappel présence 24h avant événement
// ══════════════════════════════════════════════════════════
echo "[CRON] Vérification rappels présence 24h...\n";
try {
    // Événements dont le début est dans [23h, 25h] à partir de maintenant
    $stmt = $pdo->prepare("
        SELECT e.id AS event_id, e.type_event, e.date_event, e.heure_event,
               p.id AS player_id, p.prenom, p.onesignal_id
        FROM vt_events e
        JOIN vt_player_teams pt ON pt.team_id = e.team_id
        JOIN vt_players p ON p.id = pt.player_id
        LEFT JOIN vt_event_presence ep
            ON ep.event_id = e.id AND ep.player_id = p.id
        WHERE p.onesignal_id IS NOT NULL
          AND CONCAT(e.date_event, ' ', e.heure_event) BETWEEN
              DATE_ADD(NOW(), INTERVAL 23 HOUR) AND DATE_ADD(NOW(), INTERVAL 25 HOUR)
          AND (ep.statut IS NULL OR ep.statut = 'En attente')
    ");
    $stmt->execute();
    $rows = $stmt->fetchAll();

    foreach ($rows as $row) {
        // Anti-doublon : une seule notif par joueur+événement
        if (alreadySent($pdo, $row['player_id'], $row['event_id'], 'reminder_24h')) continue;

        $date  = (new DateTime($row['date_event']))->format('d/m');
        $heure = substr($row['heure_event'], 0, 5);
        $type  = $row['type_event'] === 'Match' ? '🏆 Match' : '🏐 Séance';

        sendPush(
            [$row['onesignal_id']],
            "⏰ {$type} demain à {$heure}",
            "{$row['prenom']}, tu n'as pas encore répondu à l'événement du {$date}. Présent ou absent ?"
        );
        logNotif($pdo, $row['player_id'], $row['event_id'], 'reminder_24h');
        $sent++;
        echo "  → Rappel 24h envoyé à {$row['prenom']} (event #{$row['event_id']})\n";
    }
} catch (Exception $e) {
    echo "[CRON ERROR] Rappel 24h : " . $e->getMessage() . "\n";
}

// ══════════════════════════════════════════════════════════
// NOTIFICATION 2 : Rappel bilan de séance 30min après fin
// ══════════════════════════════════════════════════════════
echo "[CRON] Vérification rappels bilan séance...\n";
$totalDelay = SESSION_DURATION_MIN + BILAN_DELAY_MIN; // 120 min après début

try {
    // Séances dont la fin théorique (début + SESSION_DURATION + BILAN_DELAY) vient de passer
    // On cherche dans une fenêtre de 15 min (fréquence du cron)
    $stmt = $pdo->prepare("
        SELECT e.id AS event_id, e.team_id, e.date_event, e.heure_event,
               p.id AS player_id, p.prenom, p.onesignal_id
        FROM vt_events e
        JOIN vt_player_teams pt ON pt.team_id = e.team_id
        JOIN vt_players p ON p.id = pt.player_id
        LEFT JOIN vt_sessions s
            ON s.player_id = p.id AND DATE(s.date_session) = e.date_event AND s.team_id = e.team_id
        WHERE e.type_event = 'Entraînement'
          AND p.onesignal_id IS NOT NULL
          AND s.id IS NULL  -- pas encore de bilan rempli
          AND CONCAT(e.date_event, ' ', e.heure_event)
              BETWEEN DATE_SUB(NOW(), INTERVAL :delay MINUTE)
                  AND DATE_SUB(NOW(), INTERVAL :delay2 MINUTE)
    ");
    $stmt->execute([
        ':delay'  => $totalDelay + 15,   // fenêtre de 15 min
        ':delay2' => $totalDelay,
    ]);
    $rows = $stmt->fetchAll();

    foreach ($rows as $row) {
        if (alreadySent($pdo, $row['player_id'], $row['event_id'], 'bilan_reminder')) continue;

        sendPush(
            [$row['onesignal_id']],
            '📋 Remplis ton bilan de séance !',
            "{$row['prenom']}, ta séance est terminée. Prends 2 minutes pour noter tes ressentis dans l'app."
        );
        logNotif($pdo, $row['player_id'], $row['event_id'], 'bilan_reminder');
        $sent++;
        echo "  → Rappel bilan envoyé à {$row['prenom']} (event #{$row['event_id']})\n";
    }
} catch (Exception $e) {
    echo "[CRON ERROR] Rappel bilan : " . $e->getMessage() . "\n";
}

echo "[CRON] Terminé — {$sent} notification(s) envoyée(s)\n\n";

// ══════════════════════════════════════════════════════════
// FONCTIONS UTILITAIRES
// ══════════════════════════════════════════════════════════

function alreadySent(PDO $pdo, int $playerId, ?int $refId, string $type): bool {
    $stmt = $pdo->prepare("
        SELECT 1 FROM vt_notif_log
        WHERE player_id = ? AND ref_id = ? AND notif_type = ?
          AND sent_at >= DATE_SUB(NOW(), INTERVAL 48 HOUR)
        LIMIT 1
    ");
    $stmt->execute([$playerId, $refId, $type]);
    return (bool) $stmt->fetch();
}

function logNotif(PDO $pdo, int $playerId, ?int $refId, string $type): void {
    $pdo->prepare("INSERT INTO vt_notif_log (player_id, ref_id, notif_type, sent_at) VALUES (?, ?, ?, NOW())")
        ->execute([$playerId, $refId, $type]);
}

function sendPush(array $osIds, string $title, string $body): void {
    if (empty($osIds)) return;
    $payload = json_encode([
        'app_id'             => OS_APP_ID,
        'include_player_ids' => array_values($osIds),
        'headings'           => ['en' => $title, 'fr' => $title],
        'contents'           => ['en' => $body,  'fr' => $body],
        'android_accent_color' => 'FFFFCC00',
    ]);
    $ch = curl_init('https://onesignal.com/api/v1/notifications');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . OS_API_KEY,
        ],
        CURLOPT_TIMEOUT        => 8,
    ]);
    $result = curl_exec($ch);
    curl_close($ch);
    echo "    [OneSignal] " . ($result ?: 'no response') . "\n";
}
