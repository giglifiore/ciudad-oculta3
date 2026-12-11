// Punto único de entrada para todas las API de Ciudad Oculta.
// Vercel Hobby permite hasta 12 funciones; este router publica una sola.
import h1 from "./_lib/routes/activities/hide.js";
import h2 from "./_lib/routes/activities/my-cases.js";
import h3 from "./_lib/routes/activities/perform.js";
import h4 from "./_lib/routes/events/recent.js";
import h5 from "./_lib/routes/investigation/accuse.js";
import h6 from "./_lib/routes/investigation/search.js";
import h7 from "./_lib/routes/investigation/clues.js";
import h8 from "./_lib/routes/game/catalog.js";
import h9 from "./_lib/routes/jobs/index.js";
import h10 from "./_lib/routes/jobs/history.js";
import h11 from "./_lib/routes/jobs/start.js";
import h12 from "./_lib/routes/jobs/finish.js";
import h13 from "./_lib/routes/player/create-character.js";
import h14 from "./_lib/routes/player/me.js";
import h15 from "./_lib/routes/investigation/start.js";
import h16 from "./_lib/routes/investigation/finish.js";

const handlers = {
  "/activities/hide": h1,
  "/activities/my-cases": h2,
  "/activities/perform": h3,
  "/events/recent": h4,
  "/investigation/accuse": h5,
  "/investigation/search": h6,
  "/investigation/clues": h7,
  "/investigation/start": h15,
  "/investigation/finish": h16,
  "/game/catalog": h8,
  "/jobs": h9,
  "/jobs/index": h9,
  "/jobs/history": h10,
  "/jobs/start": h11,
  "/jobs/finish": h12,
  "/player/create-character": h13,
  "/player/me": h14
};

export default async function handler(req, res) {
  const raw = req.query?.route;
  const route = (Array.isArray(raw) ? raw[0] : raw || "").replace(/^\/+|\/+$/g, "");
  const key = "/" + route;
  const selected = handlers[key];
  if (!selected) {
    res.status(404).json({ error: "Ruta API no encontrada.", route: key });
    return;
  }
  return selected(req, res);
}
