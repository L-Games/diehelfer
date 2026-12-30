'use strict';
/* Klötzchenland: verbindet immer genau zwei Spieler über einen Code.
   Keine Datenbank, keine Aufzeichnung. Alles liegt nur im Arbeitsspeicher. */
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const CODE_MS = (+process.env.CODE_SEKUNDEN || 300) * 1000;   // Einladung gilt 5 Minuten
const PAUSE_MS = 120 * 1000;                                   // so lange darf jemand kurz weg sein
const VIDEO_MB = +process.env.VIDEO_MB || 500;                 // Video je Treffen über diesen Server
const GESAMT_MB = +process.env.GESAMT_MB || 3500;              // danach nur noch Spiel und Chat
const RAEUME_MAX = +process.env.RAEUME_MAX || 50;
/* Seiten, die den Server benutzen dürfen. Weitere per Umgebungsvariable SEITEN, mit Komma getrennt. */
const SEITEN = ['diehelfer.xyz', 'github.io', 'localhost', '127.0.0.1']
  .concat((process.env.SEITEN || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));

const raeume = new Map();
const versuche = new Map();
let gesendet = 0, monat = new Date().getUTCMonth();

function erlaubt(origin) {
  try {
    const h = new URL(origin).hostname.toLowerCase();
    return SEITEN.some(s => h === s || h.endsWith('.' + s));
  } catch { return false; }
}
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function neuerCode() {
  let c;
  do { c = Array.from(crypto.randomBytes(6), b => ZEICHEN[b % 32]).join(''); } while (raeume.has(c));
  return c;
}
const text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
function sag(ws, o) { if (ws && ws.readyState === 1) { const s = JSON.stringify(o); gesendet += s.length; ws.send(s); } }
function zu(code, grund) {
  const r = raeume.get(code); if (!r) return;
  clearTimeout(r.uhr); raeume.delete(code);
  for (const p of r.p) if (p) { clearTimeout(p.uhr); if (p.ws) { sag(p.ws, { t: 'ende', grund }); p.ws.raum = null; } }
}
function gebremst(ip) {
  const j = Date.now(), v = (versuche.get(ip) || []).filter(t => j - t < 600000);
  versuche.set(ip, v); return v.length >= 12;
}
const daten = m => ({ name: text(m.name, 14) || 'Spieler', look: m.look && typeof m.look === 'object' ? m.look : {} });

const server = http.createServer((q, a) => {
  a.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
  a.end('Klötzchenland-Server läuft');
});
const wss = new WebSocketServer({
  server, maxPayload: 48 * 1024, perMessageDeflate: false,
  verifyClient: i => erlaubt(i.origin)
});

wss.on('connection', (ws, q) => {
  ws.lebt = true; ws.raum = null; ws.nr = -1; ws.fenster = 0; ws.menge = 0; ws.zahl = 0;
  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',')[0].trim();
  ws.on('pong', () => { ws.lebt = true; });
  ws.on('error', () => {});
  ws.on('message', (d, binaer) => {
    const j = Date.now();
    if (j - ws.fenster > 1000) { ws.fenster = j; ws.menge = 0; ws.zahl = 0; }
    ws.menge += d.length; ws.zahl++;
    if (ws.menge > 160000 || ws.zahl > 120) return;
    if (new Date().getUTCMonth() !== monat) { monat = new Date().getUTCMonth(); gesendet = 0; }
    const r = ws.raum && raeume.get(ws.raum), freund = r && r.p[1 - ws.nr];

    if (binaer) {                                   // Ton (1) und Video (2)
      if (!r || !freund || !freund.ws || freund.ws.readyState !== 1 || d.length < 2) return;
      const mb = 1048576;
      if (gesendet > GESAMT_MB * mb) { if (!r.stopp) { r.stopp = 1; for (const p of r.p) p && sag(p.ws, { t: 'sparen', art: 'alles' }); } return; }
      if (d[0] === 2) {
        if (r.video > VIDEO_MB * mb) { if (!r.sparen) { r.sparen = 1; for (const p of r.p) p && sag(p.ws, { t: 'sparen', art: 'video' }); } return; }
        r.video += d.length;
      }
      if (freund.ws.bufferedAmount > 250000) return; // langsame Leitung: lieber auslassen als stauen
      gesendet += d.length; freund.ws.send(d, { binary: true }); return;
    }
    let m; try { m = JSON.parse(d); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'neu') {
      if (r) return;
      if (raeume.size >= RAEUME_MAX) return sag(ws, { t: 'fehler', text: 'Der Server ist gerade voll. Versuch es später noch einmal.' });
      const code = neuerCode(), raum = { p: [{ ws, ...daten(m), pass: crypto.randomBytes(12).toString('hex') }, null], video: 0, bis: j + CODE_MS };
      raum.uhr = setTimeout(() => zu(code, 'abgelaufen'), CODE_MS);
      raeume.set(code, raum); ws.raum = code; ws.nr = 0;
      sag(ws, { t: 'code', code, ms: CODE_MS, pass: raum.p[0].pass }); return;
    }
    if (m.t === 'rein') {
      if (r) return;
      if (gebremst(ip)) return sag(ws, { t: 'fehler', text: 'Zu viele Versuche. Warte bitte ein paar Minuten.' });
      const code = text(m.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, ''), z = raeume.get(code);
      if (!z || z.p[1]) { versuche.get(ip).push(j); return sag(ws, { t: 'fehler', text: 'Dieser Code ist falsch oder abgelaufen. Bitte deinen Freund um einen neuen.' }); }
      clearTimeout(z.uhr);
      z.p[1] = { ws, ...daten(m), pass: crypto.randomBytes(12).toString('hex') };
      ws.raum = code; ws.nr = 1;
      z.p.forEach((p, i) => sag(p.ws, { t: 'da', nr: i, code, pass: p.pass, name: z.p[1 - i].name, look: z.p[1 - i].look, fort: !z.p[1 - i].ws }));
      if (!z.p[0].ws) z.p[0].uhr = setTimeout(() => zu(code, 'weg'), CODE_MS); // Gastgeber ist gerade in der Mail-App
      return;
    }
    if (m.t === 'zurueck') {
      const code = text(m.code, 12), z = raeume.get(code), i = z ? z.p.findIndex(p => p && p.pass === m.pass) : -1;
      if (i < 0) return sag(ws, { t: 'ende', grund: 'weg' });
      const p = z.p[i]; clearTimeout(p.uhr);
      if (p.ws && p.ws !== ws) { p.ws.raum = null; p.ws.close(); }
      p.ws = ws; ws.raum = code; ws.nr = i;
      const f = z.p[1 - i];
      if (!f) return sag(ws, { t: 'code', code, ms: Math.max(0, z.bis - j), pass: p.pass });
      sag(ws, { t: 'da', nr: i, code, pass: p.pass, name: f.name, look: f.look, wieder: 1, fort: !f.ws });
      sag(f.ws, { t: 'wieder' }); return;
    }
    if (m.t === 'tschuess') { if (r) { ws.raum = null; const p = r.p[ws.nr]; if (p) p.ws = null; zu(raumCode(r), 'aufgelegt'); } return; }
    if (m.t === 'ping') return sag(ws, { t: 'pong' });
    if (r && freund) {                              // alles andere nur an den Mitspieler
      if (m.t === 'look' && m.look) r.p[ws.nr].look = m.look;
      if (['code', 'da', 'ende', 'fehler', 'sparen', 'wieder', 'fort', 'pong'].includes(m.t)) return;
      if (freund.ws && freund.ws.readyState === 1) { gesendet += d.length; freund.ws.send(String(d)); }
    }
  });
  ws.on('close', () => {
    const code = ws.raum, r = code && raeume.get(code); if (!r) return;
    const p = r.p[ws.nr]; if (!p || p.ws !== ws) return;
    p.ws = null;
    if (!r.p[1]) return;                            // noch allein: Code läuft einfach ab
    sag(r.p[1 - ws.nr].ws, { t: 'fort' });
    p.uhr = setTimeout(() => zu(code, 'weg'), PAUSE_MS);
  });
});
function raumCode(r) { for (const [c, x] of raeume) if (x === r) return c; }

setInterval(() => {
  for (const ws of wss.clients) { if (!ws.lebt) { ws.terminate(); continue; } ws.lebt = false; ws.ping(); }
  const j = Date.now(); for (const [ip, v] of versuche) if (!v.some(t => j - t < 600000)) versuche.delete(ip);
}, 25000);
server.listen(PORT, () => console.log('Klötzchenland-Server läuft auf Port ' + PORT));
