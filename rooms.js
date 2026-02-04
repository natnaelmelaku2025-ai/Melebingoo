import admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: process.env.FIREBASE_DB_URL,
  });
}

const db = admin.database();

export default async function handler(req, res) {
  const { action, roomId } = req.query;

  if (!roomId) {
    return res.status(400).json({ error: "roomId required" });
  }

  const roomRef = db.ref(`rooms/${roomId}`);

  // CREATE ROOM
  if (action === "create") {
    await roomRef.set({
      status: "waiting",
      drawn: [],
      players: {},
      jackpot: 0,
      startedAt: null,
    });
    return res.json({ ok: true, message: "Room created" });
  }

  // START GAME (ADMIN ONLY)
  if (action === "start") {
    await roomRef.update({
      status: "playing",
      startedAt: Date.now(),
    });

    startAutoDraw(roomId);
    return res.json({ ok: true, message: "Game started" });
  }

  res.status(400).json({ error: "Invalid action" });
}

// 🔁 AUTO DRAW ENGINE (3 seconds)
async function startAutoDraw(roomId) {
  const roomRef = db.ref(`rooms/${roomId}`);

  const interval = setInterval(async () => {
    const snap = await roomRef.get();
    const room = snap.val();

    if (!room || room.status !== "playing") {
      clearInterval(interval);
      return;
    }

    if (room.drawn.length >= 75) {
      await roomRef.update({ status: "finished" });
      clearInterval(interval);
      return;
    }

    let num;
    do {
      num = Math.floor(Math.random() * 75) + 1;
    } while (room.drawn.includes(num));

    room.drawn.push(num);
    await roomRef.update({ drawn: room.drawn });
  }, 3000);
}