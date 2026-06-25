<?php
/**
 * ============================================================================
 * FONCTIONS UTILITAIRES PARTAGÉES
 * ============================================================================
 * Fichier centralisé pour les fonctions réutilisées dans apivolley.php et cron_notifications.php
 */

// ── OneSignal CONFIG ───────────────────────────────────────
require_once __DIR__ . '/config.php';

/**
 * Envoie une push notification via OneSignal REST API
 *
 * @param array $playerOsIds Array de onesignal_id (subscription IDs)
 * @param string $title Titre de la notification
 * @param string $message Corps du message
 * @param array $data Données optionnelles (type, event_id, form_id, etc.)
 * @param string $imageUrl URL optionnelle du logo/image (par défaut: logo JSA)
 * @return array|void Selon le contexte (array pour API, void pour cron)
 */
function sendPush(array $playerOsIds, string $title, string $message, array $data = [], string $imageUrl = '') {
    if (empty($playerOsIds)) {
        return defined('ONESIGNAL_API_KEY') ? ['error' => 'no_ids'] : null;
    }
    if (ONESIGNAL_API_KEY === 'REMPLACE_PAR_TA_REST_API_KEY') {
        return defined('ONESIGNAL_API_KEY') ? ['error' => 'no_api_key'] : null;
    }

    // URL du logo par défaut
    if (!$imageUrl) {
        $imageUrl = 'https://seme-et-tisse.fr/API/logo_jsa_tigre.png';
    }

    $body = [
        'app_id'             => ONESIGNAL_APP_ID,
        'include_player_ids' => array_values($playerOsIds),
        'headings'           => ['en' => $title, 'fr' => $title],
        'contents'           => ['en' => $message, 'fr' => $message],
        'android_accent_color' => 'FFFFCC00',
        'url'                => 'https://seme-et-tisse.fr/volley-joueur/',  // URL absolue de l'app
        'web_url'            => 'https://seme-et-tisse.fr/volley-joueur/',  // Spécifique web push
        // Configuration du logo/image pour différentes plateformes
        'big_picture'        => $imageUrl,        // Grande image Android
        'large_icon'         => $imageUrl,        // Small icon Android
        'ios_attachments'    => ['image' => $imageUrl],  // Image iOS
        'chrome_icon'        => $imageUrl,        // Icon Chrome
        'chrome_web_icon'    => $imageUrl,        // Web icon Chrome
    ];

    // Ajouter data seulement si non vide (doit être un objet JSON, pas un tableau)
    if (!empty($data)) {
        $body['data'] = (object) $data;
    }

    $payload = json_encode($body);

    $ch = curl_init('https://onesignal.com/api/v1/notifications');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . ONESIGNAL_API_KEY,
        ],
        CURLOPT_TIMEOUT => 8,
    ]);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    // Retourner un array si on est dans apivolley, nothing pour cron
    if (defined('ONESIGNAL_API_KEY')) {
        return ['http_code' => $httpCode, 'response' => json_decode($response, true)];
    }
}

/**
 * Récupère les onesignal_id des joueurs d'une équipe
 */
function getTeamOsIds(PDO $pdo, int $teamId): array {
    $stmt = $pdo->prepare(
        "SELECT p.onesignal_id FROM vt_players p
         JOIN vt_player_teams pt ON pt.player_id = p.id
         WHERE pt.team_id = ? AND p.onesignal_id IS NOT NULL"
    );
    $stmt->execute([$teamId]);
    return $stmt->fetchAll(PDO::FETCH_COLUMN);
}

/**
 * Enregistre une action dans les logs
 */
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

/**
 * Vérifie si une notification a déjà été envoyée (anti-doublon)
 */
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

/**
 * Enregistre une notification envoyée
 */
function logNotif(PDO $pdo, int $playerId, ?int $refId, string $type): void {
    $pdo->prepare("INSERT INTO vt_notif_log (player_id, ref_id, notif_type, sent_at) VALUES (?, ?, ?, NOW())")
        ->execute([$playerId, $refId, $type]);
}
