import FtpDeploy from 'ftp-deploy';

const ftpDeploy = new FtpDeploy();

const config = {
  user:         'seme-2289142',
  password:     'FTPChoune@69',
  host:         'ftp.seme-et-tisse.fr',
  port:         21,
  localRoot:    './public',
  remoteRoot:   '/',           // Racine du domaine
  include:      ['OneSignalSDKWorker.js'],
  deleteRemote: false,
  forcePasv:    true,
};

console.log('🚀 Déploiement OneSignalSDKWorker.js → racine du domaine...');
ftpDeploy
  .deploy(config)
  .then(() => console.log('✅ Service Worker déployé !'))
  .catch(err => { console.error('❌ Erreur FTP :', err); process.exit(1); });
