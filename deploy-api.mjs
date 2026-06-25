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

const FILES = [
  { local: './public/apivolley.php', remote: 'api_volley.php' },
  { local: './public/functions.php', remote: 'functions.php' },
];
const REMOTE_DIR   = '/API/';          // relatif à la racine FTP (/htdocs)
const TMP_DIR      = './.tmp-api';

// ── Vérification fichiers source ───────────────────────────
for (const file of FILES) {
  if (!existsSync(file.local)) {
    console.error(`❌ Fichier source introuvable : ${file.local}`);
    process.exit(1);
  }
}

// ── Copie dans un dossier temporaire avec le bon nom ───────
mkdirSync(TMP_DIR, { recursive: true });
for (const file of FILES) {
  copyFileSync(file.local, join(TMP_DIR, file.remote));
}

// ── Déploiement FTP ────────────────────────────────────────
const ftpDeploy = new FtpDeploy();

ftpDeploy.on('uploaded', info =>
  console.log(`  ↑ ${info.filename}`)
);

const fileList = FILES.map(f => f.remote).join(', ');
const config = {
  ...FTP,
  localRoot:    TMP_DIR,
  remoteRoot:   REMOTE_DIR,
  include:      FILES.map(f => f.remote),
  deleteRemote: false,
};

console.log(`\n🚀 Déploiement API JSA → ${REMOTE_DIR}`);
console.log(`   Fichiers : ${fileList}\n`);

try {
  await ftpDeploy.deploy(config);
  console.log('\n✅ API déployée avec succès !');
  FILES.forEach(f => console.log(`   ✓ ${f.remote}`));
  console.log('');
} catch (err) {
  console.error('\n❌ Erreur FTP :', err.message ?? err);
  process.exit(1);
} finally {
  rmSync(TMP_DIR, { recursive: true, force: true });
}
