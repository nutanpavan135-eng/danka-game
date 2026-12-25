const fs = require("fs");
const path = require("path");

const STORE_PATH = process.env.DANKA_ROOM_STORE || path.join("/tmp", "danka-rooms.json");
const rooms = new Map();

function serializeRooms() {
  return JSON.stringify([...rooms.entries()], null, 2);
}

// 7.2 lag fix: this used to writeFileSync on every broadcast, blocking
// the server event loop (and every player's next tap) on disk I/O.
// Now debounced + async; persistence is best-effort within ~1.5 s.
let saveTimer = null;
function saveRooms() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.writeFile(STORE_PATH, serializeRooms(), "utf8", (err) => {
      if (err) console.warn("Unable to save Danka room store:", err.message);
    });
  }, 1500);
  if (saveTimer.unref) saveTimer.unref();
}

function loadRooms() {
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    rooms.clear();
    for (const [code, room] of data) rooms.set(code, room);
    console.log(`Loaded ${rooms.size} Danka room(s) from store.`);
  } catch (err) {
    console.warn("Unable to load Danka room store:", err.message);
  }
}

module.exports = { rooms, saveRooms, loadRooms };
