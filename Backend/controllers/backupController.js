const path = require('path');
const { performBackup, restoreBackup, listBackups, BACKUP_ROOT } = require('../backup/backupService');
const { logAction } = require('../utils/auditLogger');

async function runBackup(req, res) {
  try {
    const result = await performBackup(req.user.id);
    await logAction({ userId: req.user.id, action: 'BACKUP_RUN', ipAddress: req.ip });
    res.json({ success: true, location: result.location });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getBackups(req, res) {
  res.json({ success: true, backups: listBackups() });
}

async function restore(req, res) {
  const { backupName } = req.params;
  if (!/^[0-9T-Z-]+$/.test(backupName)) {
    return res.status(400).json({ error: 'Invalid backup name' });
  }
  const backupDir = path.join(BACKUP_ROOT, backupName);
  try {
    await restoreBackup(backupDir);
    await logAction({ userId: req.user.id, action: 'RESTORE_RUN', ipAddress: req.ip });
    res.json({ success: true, message: `Restored from ${backupName}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { runBackup, getBackups, restore };
