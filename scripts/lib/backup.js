const fs = require("node:fs");
const path = require("node:path");

// Copies file to <dir>/backup/<name>.<timestamp><ext> before it is overwritten.
// Returns the backup path, or null when there was nothing to back up.
function backupFile(file) {
  if (!fs.existsSync(file)) {
    return null;
  }

  const { name, ext } = path.parse(file);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(path.dirname(file), "backup");
  const target = path.join(dir, `${name}.${stamp}${ext}`);

  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(file, target);
  return target;
}

// Record count of a questions JSON file. Returns null when the file exists but cannot be parsed as an array.
function countRecords(file) {
  if (!fs.existsSync(file)) {
    return 0;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? parsed.length : null;
  } catch {
    return null;
  }
}

module.exports = { backupFile, countRecords };
