/**
 * deploy-api.mjs
 * Déploie uniquement public/apivolley.php → /htdocs/API/api_volley.php
 * Usage : node deploy-api.mjs
 */

import FtpDeploy  from 'ftp-deploy';
import { copyFileSync, mkdirSync, rmSync, existsSync } from 'fs';
import { join }   from 'path';

// ── Paramètres FTP (partagés avec deploy.mjs) ──────────────
const FTP = {
  user:      'seme-2289142',
  password:  'FTPChoune@69',
  host:      'ftp.seme-et-tisse.fr',
  port:      21,
  forcePasv: true,
};

const LOCAL_SRC    = './public/apivolley.php';
const REMOTE_NAME  = 'api_volley.php';
const REMOTE_DIR   = '/API/';          // relatif à la racine FTP (/htdocs)
const TMP_DIR      = './.tmp-api';

// ── Vérification fichier source ────────────────────────────
if (!existsSync(LOCAL_SRC)) {
  console.error(`❌ Fichier source introuvable : ${LOCAL_SRC}`);
  process.exit(1);
}

// ── Copie dans un dossier temporaire avec le bon nom ───────
mkdirSync(TMP_DIR, { recursive: true });
copyFileSync(LOCAL_SRC, join(TMP_DIR, REMOTE_NAME));

// ── Déploiement FTP ────────────────────────────────────────
const ftpDeploy = new FtpDeploy();

ftpDeploy.on('uploaded', info =>
  console.log(`  ↑ ${info.filename}`)
);

const config = {
  ...FTP,
  localRoot:    TMP_DIR,
  remoteRoot:   REMOTE_DIR,
  include:      [REMOTE_NAME],
  deleteRemote: false,
};

console.log(`\n🚀 Déploiement API JSA → ${REMOTE_DIR}${REMOTE_NAME}`);
console.log(`   Source : ${LOCAL_SRC}\n`);

try {
  await ftpDeploy.deploy(config);
  console.log('\n✅ API déployée avec succès !');
  console.log(`   https://seme-et-tisse.fr/API/${REMOTE_NAME}\n`);
} catch (err) {
  console.error('\n❌ Erreur FTP :', err.message ?? err);
  process.exit(1);
} finally {
  rmSync(TMP_DIR, { recursive: true, force: true });
}
