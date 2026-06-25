/**
 * deploy-cron.mjs
 * Déploie public/cron_notifications.php → /htdocs/API/cron_notifications.php
 * Usage : node deploy-cron.mjs
 */

import FtpDeploy  from 'ftp-deploy';
import { copyFileSync, mkdirSync, rmSync, existsSync } from 'fs';
import { join }   from 'path';

const FTP = {
  user:      'seme-2289142',
  password:  'FTPChoune@69',
  host:      'ftp.seme-et-tisse.fr',
  port:      21,
  forcePasv: true,
};

const FILES = [
  { src: './public/cron_notifications.php', dest: 'cron_notifications.php' },
  { src: './public/apivolley.php',          dest: 'api_volley.php'         },
  { src: './public/functions.php',          dest: 'functions.php'          },
];

const TMP_DIR = './.tmp-server';
mkdirSync(TMP_DIR, { recursive: true });

for (const f of FILES) {
  if (!existsSync(f.src)) { console.error(`❌ Introuvable : ${f.src}`); process.exit(1); }
  copyFileSync(f.src, join(TMP_DIR, f.dest));
}

const ftpDeploy = new FtpDeploy();
ftpDeploy.on('uploaded', i => console.log(`  ↑ ${i.filename}`));

console.log('\n🚀 Déploiement API + Cron → /htdocs/API/');
console.log(`   Fichiers : ${FILES.map(f => f.dest).join(', ')}\n`);

try {
  await ftpDeploy.deploy({
    ...FTP,
    localRoot:    TMP_DIR,
    remoteRoot:   '/API/',
    include:      ['*.php'],
    deleteRemote: false,
  });
  console.log('\n✅ Déploiement terminé !');
  console.log('\n📋 Configure le cron sur ton hébergeur :');
  console.log('   */15 * * * * php /htdocs/API/cron_notifications.php >> /htdocs/API/cron.log 2>&1\n');
} catch (err) {
  console.error('\n❌ Erreur FTP :', err.message ?? err);
  process.exit(1);
} finally {
  rmSync(TMP_DIR, { recursive: true, force: true });
}
