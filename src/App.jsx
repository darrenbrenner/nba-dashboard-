import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Home, Calendar, BarChart3, Landmark, Trophy, RefreshCw, ChevronLeft, ChevronRight, X, Users,
} from 'lucide-react';

// ESPN's public API blocks direct browser calls (no CORS headers) — route
// through our own serverless proxy instead. `path` is the part after the
// espn.com host, e.g. '/apis/site/v2/sports/basketball/nba/scoreboard'.
const espnFetch = (path) => fetch(`/.netlify/functions/espn?path=${encodeURIComponent(path)}`)
  .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
const NBA = '/apis/site/v2/sports/basketball/nba';

// ─── Design tokens ──────────────────────────────────────────────────────────
// Same system as papanhl: a dark league panel for the masthead and heroes,
// a condensed scoreboard face for numbers and headings.
const INK = 'var(--text)';
const ACCENT = 'var(--accent)';
const BRAND = 'var(--brand)';
const LIVE = '#e11d48';
const WIN = '#15803d';
const RADIUS = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
const SHADOW = {
  sm: '0 1px 2px rgba(11,20,36,0.05), 0 2px 8px rgba(11,20,36,0.04)',
  md: '0 2px 4px rgba(11,20,36,0.05), 0 12px 28px rgba(11,20,36,0.10)',
  lg: '0 30px 80px rgba(4,10,24,0.38)',
};
const LINE = 'var(--border)';
const LINE2 = 'var(--border2)';
const DISPLAY = "'Barlow Condensed', 'Inter', system-ui, sans-serif";

const THEME_VARS = {
  bg: '#edf1f6', surface: '#ffffff', surface2: '#f3f6fa',
  border: 'rgba(11,20,36,0.08)', border2: 'rgba(11,20,36,0.16)',
  text: '#0b1424', text2: '#3e4c63', text3: '#5b6b84', text4: '#7c8aa0',
  hover: 'rgba(234,88,12,0.06)',
  accent: '#ea580c', 'accent-soft': 'rgba(234,88,12,0.09)', 'accent-glow': 'rgba(249,115,22,0.40)',
  brand: '#0b1d3a', brand2: '#1d428a',
};
// League panel: NBA navy with a basketball-orange glow from the top right.
const BRAND_PANEL = 'radial-gradient(120% 140% at 100% 0%, var(--accent-glow) 0%, transparent 55%), linear-gradient(135deg, var(--brand) 20%, var(--brand2) 100%)';

const GLOBAL_CSS = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: 'Inter', system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    -webkit-font-smoothing: antialiased;
    background: #edf1f6;
    color: #0b1424;
    font-size: 13px;
  }
  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(11,20,36,0.18); border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(11,20,36,0.28); }
  button, input, select { font-family: inherit; }
  button { transition: filter 0.15s, transform 0.1s, background 0.15s, color 0.15s; }
  button:hover:not(:disabled) { filter: brightness(0.95); }
  button:active:not(:disabled) { transform: translateY(1px); }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .masthead :focus-visible { outline-color: #fff; }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .fade-up { animation: fadeUp 0.28s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
  @keyframes livePulse { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,0.7); } 70%, 100% { box-shadow: 0 0 0 6px rgba(255,255,255,0); } }
  .live-dot { width: 6px; height: 6px; border-radius: 50%; background: #fff; animation: livePulse 1.6s ease-out infinite; flex-shrink: 0; }

  .lift { transition: box-shadow 0.18s, transform 0.18s, border-color 0.18s; }
  .lift:hover { box-shadow: 0 2px 4px rgba(11,20,36,0.05), 0 12px 28px rgba(11,20,36,0.10) !important; transform: translateY(-2px); border-color: var(--border2) !important; }
  tr:hover .team-link { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }

  .nav-tab {
    display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; cursor: pointer;
    border: none; background: transparent; color: rgba(255,255,255,0.68);
    padding: 10px 16px 11px; border-radius: 10px 10px 0 0;
    font-family: 'Barlow Condensed', 'Inter', sans-serif; font-size: 16px; font-weight: 600;
    letter-spacing: 0.06em; text-transform: uppercase;
  }
  .nav-tab:hover { color: #fff; background: rgba(255,255,255,0.08); filter: none !important; }
  .nav-tab[aria-current="page"] { background: var(--bg); color: var(--text); box-shadow: inset 0 3px 0 var(--accent); }
  .mast-btn {
    display: inline-flex; align-items: center; gap: 5px; cursor: pointer; white-space: nowrap;
    border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.07); color: #fff;
    padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 600;
  }
  .mast-btn:hover { background: rgba(255,255,255,0.16); filter: none !important; }
  .mast-btn.primary { background: var(--accent); border-color: rgba(255,255,255,0.3); }
  .mast-btn.primary:hover { background: var(--accent); filter: brightness(1.12) !important; }
  .mast-date {
    color-scheme: dark; border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.07); color: #fff;
    padding: 5px 8px; border-radius: 8px; font-size: 12px; font-weight: 600;
  }
  .no-scrollbar { scrollbar-width: none; }
  .no-scrollbar::-webkit-scrollbar { display: none; }

  @media (prefers-reduced-motion: reduce) {
    .fade-up, .live-dot { animation: none; }
    .lift, button { transition: none; }
    .lift:hover { transform: none; }
  }
`;

const S = {
  app: { minHeight: '100vh', background: 'var(--bg)', color: INK, fontFamily: "'Inter', system-ui, sans-serif" },
  input: { padding: '8px 14px', border: `1px solid ${LINE2}`, borderRadius: RADIUS.pill, fontSize: 12, fontFamily: 'inherit', color: INK, background: 'var(--surface)', width: 220 },
  body: { maxWidth: 1400, margin: '0 auto', padding: '22px 20px' },
  bodyHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 },
  sectionTitle: { fontFamily: DISPLAY, fontSize: 30, fontWeight: 700, margin: 0, color: INK, letterSpacing: '0.02em', textTransform: 'uppercase', lineHeight: 1.1 },
  titleCaption: { fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 500, color: 'var(--text3)', letterSpacing: 0, textTransform: 'none', marginLeft: 8 },
  subTitle: { fontFamily: DISPLAY, fontSize: 19, fontWeight: 700, color: INK, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 10 },
  card: { background: 'var(--surface)', border: `1px solid ${LINE}`, borderRadius: RADIUS.lg, overflow: 'hidden', boxShadow: SHADOW.sm },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(6,12,26,0.62)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 100, overflowY: 'auto', padding: '24px 12px' },
  modal: { background: 'var(--surface)', borderRadius: RADIUS.xl, width: '100%', maxWidth: 900, boxShadow: SHADOW.lg, overflow: 'hidden' },
  modalClose: { background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.22)', color: '#fff', fontSize: 14, cursor: 'pointer', lineHeight: 1, padding: 7, borderRadius: RADIUS.pill, display: 'flex' },
  empty: { textAlign: 'center', padding: '40px 0', color: 'var(--text4)', fontSize: 12 },
  th: { padding: '6px 6px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' },
  td: { padding: '5px 6px', fontSize: 12, textAlign: 'center', color: 'var(--text2)', whiteSpace: 'nowrap' },
  eyebrow: { fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.1em' },
  logoDisc: (size) => ({ width: size, height: size, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 6px 18px rgba(0,0,0,0.28)' }),
};
const ellipsis = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const sectionHeading = { fontFamily: DISPLAY, fontSize: 15, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 0 6px', borderBottom: `2px solid ${LINE2}`, margin: '0 0 8px' };
const rowHover = {
  onMouseEnter: e => { e.currentTarget.style.background = 'var(--hover)'; },
  onMouseLeave: e => { e.currentTarget.style.background = 'transparent'; },
};

// ─── NBA structure (stable across seasons) ─────────────────────────────────
// ESPN's standings feed only groups by conference, so divisions live here.
const NBA_DIVISIONS = {
  BOS: 'Atlantic', BKN: 'Atlantic', NY: 'Atlantic', PHI: 'Atlantic', TOR: 'Atlantic',
  CHI: 'Central', CLE: 'Central', DET: 'Central', IND: 'Central', MIL: 'Central',
  ATL: 'Southeast', CHA: 'Southeast', MIA: 'Southeast', ORL: 'Southeast', WSH: 'Southeast',
  DEN: 'Northwest', MIN: 'Northwest', OKC: 'Northwest', POR: 'Northwest', UTAH: 'Northwest',
  GS: 'Pacific', LAC: 'Pacific', LAL: 'Pacific', PHX: 'Pacific', SAC: 'Pacific',
  DAL: 'Southwest', HOU: 'Southwest', MEM: 'Southwest', NO: 'Southwest', SA: 'Southwest',
};
const CONFERENCES = [
  { name: 'Eastern Conference', short: 'East', divisions: ['Atlantic', 'Central', 'Southeast'] },
  { name: 'Western Conference', short: 'West', divisions: ['Northwest', 'Pacific', 'Southwest'] },
];

const NBA_QUOTES = [
  { quote: "Talent wins games, but teamwork and intelligence win championships.", author: 'Michael Jordan' },
  { quote: "I've failed over and over and over again in my life. And that is why I succeed.", author: 'Michael Jordan' },
  { quote: "The strength of the team is each individual member. The strength of each member is the team.", author: 'Phil Jackson' },
  { quote: "Everything negative — pressure, challenges — is all an opportunity for me to rise.", author: 'Kobe Bryant' },
  { quote: "You can't be afraid to fail. It's the only way you succeed.", author: 'LeBron James' },
  { quote: "Hard work beats talent when talent fails to work hard.", author: 'Kevin Durant' },
  { quote: "I'm not a businessman, I'm a business, man.", author: 'Shaquille O\'Neal' },
  { quote: "Excellence is not a singular act but a habit. You are what you do repeatedly.", author: 'Shaquille O\'Neal' },
  { quote: "Ask not what your teammates can do for you. Ask what you can do for your teammates.", author: 'Magic Johnson' },
  { quote: "The most important thing is to try and inspire people so that they can be great in whatever they want to do.", author: 'Kobe Bryant' },
  { quote: "Success is not an accident, success is actually a choice.", author: 'Stephen Curry' },
  { quote: "Good, better, best. Never let it rest. Until your good is better and your better is best.", author: 'Tim Duncan' },
  { quote: "Winning takes precedence over all. There's no gray area. No almosts.", author: 'Kobe Bryant' },
  { quote: "Basketball is like photography: if you don't focus, all you have is the negative.", author: 'Dan Frisby' },
  { quote: "I've never been afraid to fail.", author: 'Michael Jordan' },
  { quote: "Don't let what other people think decide who you are.", author: 'Dennis Rodman' },
  { quote: "A trophy carries dust. Memories last forever.", author: 'Mary Lou Retton' },
  { quote: "It's not about the number of hours you practice, it's about the number of hours your mind is present during the practice.", author: 'Kobe Bryant' },
];
function quoteOfTheDay() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - startOfYear) / 86400000);
  return NBA_QUOTES[dayOfYear % NBA_QUOTES.length];
}

// ─── Helpers ────────────────────────────────────────────────────────────────
const logoFor = (team) => team?.logos?.[0]?.href ?? team?.logo ?? '';
const statOf = (entry, type) => entry?.stats?.find(s => s.type === type);
const statText = (entry, type) => statOf(entry, type)?.displayValue ?? '—';

// Local-calendar YYYY-MM-DD (toISOString would roll to tomorrow on US evenings).
function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function shiftDate(str, days) {
  const d = new Date(`${str}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}
const longDate = (str) => new Date(`${str}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

// Pull the pieces every game view needs out of an ESPN scoreboard event.
function gameParts(event) {
  const comp = event.competitions?.[0];
  const home = comp?.competitors?.find(c => c.homeAway === 'home');
  const away = comp?.competitors?.find(c => c.homeAway === 'away');
  const completed = !!event.status?.type?.completed;
  const live = event.status?.type?.state === 'in';
  const homeWin = completed && Number(home?.score) > Number(away?.score);
  const awayWin = completed && Number(away?.score) > Number(home?.score);
  return { comp, home, away, completed, live, started: completed || live, homeWin, awayWin };
}
const recordOf = (c) => c?.records?.find(r => r.type === 'total')?.summary ?? c?.records?.[0]?.summary ?? '';

function gameStatusText(event) {
  const t = event.status?.type;
  if (!t) return '';
  if (t.state === 'pre') {
    if (/Postponed|Canceled/i.test(t.description ?? '')) return t.description;
    return new Date(event.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  if (t.state === 'in') return t.shortDetail || 'In Progress';
  return /OT/.test(t.detail ?? '') ? t.detail.replace(/^Final\/?/, 'Final/') : 'Final';
}

// ─── Shared pieces ──────────────────────────────────────────────────────────
// Masthead lockup: a basketball on an accent tile, then "papa" + "NBA".
function Wordmark() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(145deg, ${ACCENT}, var(--brand2))`, border: '1px solid rgba(255,255,255,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="#fff" />
          <path d="M2.5 12h19M12 2.5v19M5.3 5.3c3.2 3.2 3.2 10.2 0 13.4M18.7 5.3c-3.2 3.2-3.2 10.2 0 13.4" fill="none" stroke="var(--brand)" strokeWidth="1.3" />
        </svg>
      </span>
      <span style={{ fontFamily: DISPLAY, fontSize: 27, lineHeight: 1, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#fff' }}>
        <span style={{ fontWeight: 500, opacity: 0.72 }}>papa</span><span style={{ fontWeight: 800 }}>NBA</span>
      </span>
    </span>
  );
}

function StatusBadge({ live, final, text, onDark }) {
  const quiet = onDark
    ? { color: '#fff', background: 'rgba(255,255,255,0.14)' }
    : { color: final ? 'var(--text2)' : ACCENT, background: final ? 'var(--surface2)' : 'var(--accent-soft)' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: DISPLAY, fontSize: 13, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', lineHeight: 1,
      padding: '4px 9px', borderRadius: RADIUS.pill, whiteSpace: 'nowrap',
      ...(live ? { color: '#fff', background: LIVE } : quiet),
    }}>
      {live && <span className="live-dot" />}{text}
    </span>
  );
}
const EventStatus = ({ event, onDark }) => {
  const { live, completed } = gameParts(event);
  return <StatusBadge live={live} final={completed} text={gameStatusText(event)} onDark={onDark} />;
};

function SubTitle({ children, style }) {
  return (
    <h3 style={{ ...S.subTitle, ...style }}>
      <span style={{ width: 4, height: 18, borderRadius: 2, background: ACCENT, flexShrink: 0 }} />
      <span>{children}</span>
    </h3>
  );
}

function TableTitle({ title, accent = ACCENT, note }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderBottom: `1px solid ${LINE}` }}>
      <span style={{ width: 4, height: 18, borderRadius: 2, background: accent, flexShrink: 0 }} />
      <span style={{ fontFamily: DISPLAY, fontSize: 18, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: INK, lineHeight: 1 }}>{title}</span>
      {note && <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text4)' }}>{note}</span>}
    </div>
  );
}

function Segmented({ options, value, onChange }) {
  return (
    <div role="group" style={{ display: 'inline-flex', padding: 3, gap: 2, background: 'var(--surface)', border: `1px solid ${LINE2}`, borderRadius: RADIUS.pill }}>
      {options.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} aria-pressed={value === id} style={{
          padding: '5px 13px', border: 'none', borderRadius: RADIUS.pill, cursor: 'pointer', fontSize: 12, fontWeight: 700,
          background: value === id ? ACCENT : 'transparent', color: value === id ? '#fff' : 'var(--text2)',
        }}>{label}</button>
      ))}
    </div>
  );
}

function TabBar({ tabs, active, onChange }) {
  return (
    <div className="no-scrollbar" style={{ display: 'flex', gap: 2, borderBottom: `1px solid ${LINE}`, overflowX: 'auto', padding: '0 12px' }}>
      {tabs.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none',
          borderBottom: `3px solid ${active === id ? ACCENT : 'transparent'}`, cursor: 'pointer',
          padding: '12px 12px 9px', fontFamily: DISPLAY, fontSize: 15, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', flexShrink: 0,
          color: active === id ? INK : 'var(--text3)',
        }}>{label}</button>
      ))}
    </div>
  );
}

function Headshot({ src, size = 40, style }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', background: 'var(--surface2)', border: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...style }}>
        <Users size={size * 0.45} color="var(--text4)" />
      </div>
    );
  }
  return <img src={src} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', background: 'var(--surface2)', border: `1px solid ${LINE}`, flexShrink: 0, ...style }} alt="" />;
}

// Green for a positive number or a win streak, red for the opposite.
const signColor = (text) => (/^\+|^W/.test(text ?? '') ? WIN : /^-|^L/.test(text ?? '') ? LIVE : undefined);

// ─── Game Card ──────────────────────────────────────────────────────────────
function ScoreLine({ competitor, showScore, winner, loser }) {
  const team = competitor?.team;
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <img src={logoFor(team)} style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0, opacity: loser ? 0.7 : 1 }} alt="" />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: loser ? 'var(--text3)' : 'var(--text)', ...ellipsis }}>{team?.displayName}</div>
          <div style={{ fontSize: 11, color: 'var(--text4)' }}>{recordOf(competitor) || team?.abbreviation}</div>
        </div>
      </div>
      {showScore && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 36, fontWeight: 700, lineHeight: 1, minWidth: 20, textAlign: 'right', color: loser ? 'var(--text4)' : 'var(--text)' }}>{competitor?.score}</span>
          <span aria-hidden="true" style={{ width: 0, height: 0, borderTop: '5px solid transparent', borderBottom: '5px solid transparent', borderRight: `7px solid ${ACCENT}`, visibility: winner ? 'visible' : 'hidden' }} />
        </div>
      )}
    </div>
  );
}

// Each team's leading scorer, from the scoreboard's leaders block.
function TopScorers({ away, home }) {
  const top = (c) => c?.leaders?.find(l => l.name === 'points')?.leaders?.[0];
  const rows = [[away, top(away)], [home, top(home)]].filter(([, l]) => l);
  if (rows.length === 0) return null;
  return (
    <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${LINE}`, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {rows.map(([c, l]) => (
        <div key={c.team.id} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, color: 'var(--text2)' }}>
          <img src={logoFor(c.team)} style={{ width: 14, height: 14, objectFit: 'contain' }} alt="" />
          <span style={{ fontWeight: 700, color: 'var(--text)', ...ellipsis }}>{l.athlete?.displayName}</span>
          <span style={{ marginLeft: 'auto', color: 'var(--text3)', flexShrink: 0 }}>{l.displayValue} pts</span>
        </div>
      ))}
    </div>
  );
}

function GameCard({ event, onClick }) {
  const { comp, home, away, live, started, homeWin, awayWin } = gameParts(event);
  const tv = (comp?.broadcasts ?? []).flatMap(b => b.names ?? []);
  return (
    <div onClick={onClick} className="lift" style={{ ...S.card, position: 'relative', padding: '14px 16px', cursor: 'pointer' }}>
      {live && <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: LIVE }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
        <EventStatus event={event} />
        <span style={{ fontSize: 11, color: 'var(--text4)', ...ellipsis }}>{comp?.venue?.fullName}{!started && tv.length > 0 ? ` · ${tv.slice(0, 2).join(', ')}` : ''}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <ScoreLine competitor={away} showScore={started} winner={awayWin} loser={homeWin} />
        <ScoreLine competitor={home} showScore={started} winner={homeWin} loser={awayWin} />
      </div>
      {started && <TopScorers away={away} home={home} />}
    </div>
  );
}

// Compact scoreboard tile for the home page.
function ScoreTile({ event, onClick }) {
  const { home, away, live, started, homeWin, awayWin } = gameParts(event);
  const rows = [[away, homeWin], [home, awayWin]];
  return (
    <div onClick={onClick} className="lift" style={{ ...S.card, position: 'relative', padding: '12px 14px', cursor: 'pointer' }}>
      {live && <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: LIVE }} />}
      <div style={{ display: 'flex', marginBottom: 9 }}><EventStatus event={event} /></div>
      {rows.map(([c, lost], i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '3px 0' }}>
          <img src={logoFor(c?.team)} style={{ width: 28, height: 28, objectFit: 'contain', flexShrink: 0, opacity: lost ? 0.7 : 1 }} alt="" />
          <span style={{ fontFamily: DISPLAY, fontSize: 21, fontWeight: 700, letterSpacing: '0.03em', lineHeight: 1, minWidth: 44, color: lost ? 'var(--text3)' : 'var(--text)' }}>{c?.team?.abbreviation}</span>
          <span style={{ flex: 1, fontSize: 11, color: 'var(--text4)', ...ellipsis }}>{recordOf(c)}</span>
          {started && <span style={{ fontFamily: DISPLAY, fontSize: 28, fontWeight: 700, lineHeight: 1, color: lost ? 'var(--text4)' : 'var(--text)' }}>{c?.score}</span>}
        </div>
      ))}
    </div>
  );
}

// ─── Standings ──────────────────────────────────────────────────────────────
// Entries arrive unordered; ESPN's playoff seed is the conference rank.
const bySeed = (a, b) => Number(statOf(a, 'playoffseed')?.value ?? 99) - Number(statOf(b, 'playoffseed')?.value ?? 99);
const byPct = (a, b) => Number(statOf(b, 'winpercent')?.value ?? 0) - Number(statOf(a, 'winpercent')?.value ?? 0);
const confEntries = (standings, short) => [...((standings ?? []).find(c => c.name?.startsWith(short))?.standings?.entries ?? [])].sort(bySeed);

const STANDINGS_COLS = [
  ['W', 'wins', true], ['L', 'losses'], ['PCT', 'winpercent'], ['GB', 'gamesbehind'],
  ['HOME', 'home'], ['ROAD', 'road'], ['CONF', 'vsconf'], ['L10', 'lasttengames'],
  ['DIFF', 'differential', false, true], ['STRK', 'streak', false, true],
];

// Full table. `lines` maps a row index to the divider drawn above it.
function StandingsTable({ title, accent, entries, rankOf, lines = {}, note, onTeamClick }) {
  return (
    <div style={{ ...S.card, marginBottom: 14 }}>
      <TableTitle title={title} accent={accent} note={note} />
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ background: 'var(--surface2)' }}>
              <th style={{ ...S.th, width: 28 }}>#</th>
              <th style={{ ...S.th, textAlign: 'left' }}>Team</th>
              {STANDINGS_COLS.map(([l, , bold]) => <th key={l} style={{ ...S.th, ...(bold ? { background: 'var(--accent-soft)', color: 'var(--text)' } : null) }}>{l}</th>)}
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={e.team.id} {...rowHover} onClick={() => onTeamClick?.(e.team.id)} style={{ borderTop: lines[i] ?? `1px solid ${LINE}`, cursor: onTeamClick ? 'pointer' : 'default' }}>
                <td style={{ ...S.td, color: 'var(--text4)' }}>{rankOf ? rankOf(e, i) : i + 1}</td>
                <td style={{ ...S.td, textAlign: 'left', fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                    <img src={logoFor(e.team)} style={{ width: 24, height: 24, objectFit: 'contain' }} alt="" />
                    <span className={onTeamClick ? 'team-link' : undefined}>{e.team.displayName}</span>
                  </span>
                </td>
                {STANDINGS_COLS.map(([l, key, bold, toned]) => {
                  const v = statText(e, key);
                  const tone = toned ? signColor(v) : undefined;
                  return <td key={l} style={{ ...S.td, ...(bold ? { fontWeight: 800, color: 'var(--text)', background: 'var(--accent-soft)' } : null), ...(tone ? { color: tone, fontWeight: 600 } : null) }}>{v}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StandingsPage({ standings, onTeamClick }) {
  const [view, setView] = useState('conference');
  if (!standings) return <p style={S.empty}>Loading standings...</p>;
  // Top 6 are in; 7-10 go to the play-in.
  const confLines = { 6: `2px solid ${WIN}`, 10: `2px dashed ${LIVE}` };
  return (
    <div>
      <div style={S.bodyHeader}>
        <h2 style={S.sectionTitle}>Standings</h2>
        <Segmented options={[['conference', 'Conference'], ['division', 'Division'], ['league', 'League']]} value={view} onChange={setView} />
      </div>
      {view === 'conference' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 620px), 1fr))', gap: 14 }}>
          {CONFERENCES.map((conf, ci) => (
            <StandingsTable key={conf.short} title={conf.name} accent={ci === 0 ? ACCENT : BRAND} entries={confEntries(standings, conf.short)} lines={confLines} onTeamClick={onTeamClick}
              rankOf={(e, i) => statOf(e, 'playoffseed')?.displayValue ?? i + 1} />
          ))}
        </div>
      )}
      {view === 'division' && CONFERENCES.map((conf, ci) => (
        <div key={conf.short} style={{ marginBottom: 10 }}>
          <SubTitle>{conf.name}</SubTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 620px), 1fr))', gap: 14 }}>
            {conf.divisions.map(div => (
              <StandingsTable key={div} title={div} accent={ci === 0 ? ACCENT : BRAND} onTeamClick={onTeamClick}
                entries={confEntries(standings, conf.short).filter(e => NBA_DIVISIONS[e.team.abbreviation] === div).sort(byPct)} />
            ))}
          </div>
        </div>
      ))}
      {view === 'league' && (
        <StandingsTable title="National Basketball Association" accent={BRAND} onTeamClick={onTeamClick}
          entries={[...confEntries(standings, 'East'), ...confEntries(standings, 'West')].sort(byPct)} />
      )}
      <p style={{ fontSize: 11, color: 'var(--text4)' }}>
        {view === 'conference' ? 'Solid green line: top 6 qualify for the playoffs. Dashed red line: seeds 7–10 go to the play-in tournament. ' : ''}
        GB is games behind the conference leader. Click a team for its roster and stats.
      </p>
    </div>
  );
}

// ─── Teams ──────────────────────────────────────────────────────────────────
function TeamsGrid({ teams, standings, onSelect }) {
  if (!teams) return <p style={S.empty}>Loading teams...</p>;
  const entryById = {};
  (standings ?? []).forEach(c => (c.standings?.entries ?? []).forEach(e => { entryById[e.team.id] = e; }));
  const byDiv = {};
  teams.forEach(({ team }) => (byDiv[NBA_DIVISIONS[team.abbreviation] ?? 'Other'] ??= []).push(team));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {CONFERENCES.map((conf, ci) => (
        <div key={conf.short}>
          <SubTitle>{conf.name}</SubTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
            {conf.divisions.map(div => (
              <div key={div} style={S.card}>
                <TableTitle title={div} accent={ci === 0 ? ACCENT : BRAND} />
                {(byDiv[div] ?? []).sort((a, b) => byPct(entryById[a.id], entryById[b.id])).map((team, i, arr) => {
                  const e = entryById[team.id];
                  return (
                    <div key={team.id} onClick={() => onSelect(team.id)} {...rowHover} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderBottom: i < arr.length - 1 ? `1px solid ${LINE}` : 'none', boxShadow: `inset 4px 0 0 #${team.color || '1d428a'}`, cursor: 'pointer' }}>
                      <img src={logoFor(team)} style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }} alt="" />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)', ...ellipsis }}>{team.displayName}</div>
                        <div style={{ fontSize: 11, color: 'var(--text4)' }}>{e ? `${statText(e, 'total')} · ${statText(e, 'winpercent')}` : team.abbreviation}</div>
                      </div>
                      {e && <span style={{ fontFamily: DISPLAY, fontSize: 16, fontWeight: 700, color: signColor(statText(e, 'streak')) ?? 'var(--text3)' }}>{statText(e, 'streak')}</span>}
                      <ChevronRight size={14} color="var(--text4)" />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Team page ──────────────────────────────────────────────────────────────
const ATHLETES = '/apis/common/v3/sports/basketball/nba/athletes';
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// Schedule events carry status and scores in a slightly different shape than
// the scoreboard; normalise them so the game views can share one format.
const normScheduleEvent = (e) => ({
  ...e,
  status: e.status ?? e.competitions?.[0]?.status,
  competitions: (e.competitions ?? []).map(c => ({
    ...c,
    competitors: (c.competitors ?? []).map(t => ({ ...t, score: t.score?.displayValue ?? t.score })),
  })),
});

// A player's season-by-season averages (and the current season's row for one team).
// Shape: { labels, rows: [{ season, teamId, stats }], career }.
function parseAthleteStats(d) {
  const avg = d?.categories?.find(c => c.name === 'averages');
  if (!avg) return null;
  const teamAbbr = Object.fromEntries(Object.values(d.teams ?? {}).map(t => [t.id, t.abbreviation]));
  return {
    labels: avg.labels ?? [],
    rows: (avg.statistics ?? []).map(s => ({ season: s.season?.displayName, year: s.season?.year, teamId: s.teamId, // A row with no team is the combined line for a season split across teams.
    team: s.teamId ? (teamAbbr[s.teamId] ?? '') : 'Total', stats: s.stats ?? [] })),
    career: avg.totals ?? null,
  };
}

const PLAYER_STAT_COLS = ['GP', 'MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'TO', 'FG%', '3P%', 'FT%'];

function TeamDetail({ teamId, teams, standings, onBack, onGameClick, onPlayerClick }) {
  const [tab, setTab] = useState('roster');
  const [roster, setRoster] = useState(null);
  const [teamStats, setTeamStats] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [playerStats, setPlayerStats] = useState({});
  const team = teams?.find(t => t.team.id === teamId)?.team;
  const entry = (standings ?? []).flatMap(c => c.standings?.entries ?? []).find(e => e.team.id === teamId);
  const conf = CONFERENCES.find(c => c.divisions.includes(NBA_DIVISIONS[team?.abbreviation]));

  useEffect(() => {
    let cancelled = false;
    setRoster(null); setTeamStats(null); setSchedule(null); setPlayerStats({});
    espnFetch(`${NBA}/teams/${teamId}/roster`).then(d => { if (!cancelled) setRoster(d); }).catch(() => { if (!cancelled) setRoster({}); });
    espnFetch(`${NBA}/teams/${teamId}/statistics`).then(d => { if (!cancelled) setTeamStats(d.results?.stats?.categories ?? []); }).catch(() => { if (!cancelled) setTeamStats([]); });
    espnFetch(`${NBA}/teams/${teamId}/schedule`).then(d => { if (!cancelled) setSchedule((d.events ?? []).map(normScheduleEvent)); }).catch(() => { if (!cancelled) setSchedule([]); });
    return () => { cancelled = true; };
  }, [teamId]);

  // Per-player averages: one small request per rostered player, loaded the
  // first time the stats tab is opened. Rows fill in as each one arrives.
  const athletes = useMemo(() => roster?.athletes ?? [], [roster]);
  const wantStats = tab === 'stats';
  useEffect(() => {
    if (!wantStats || athletes.length === 0) return;
    let cancelled = false;
    athletes.forEach(a => {
      espnFetch(`${ATHLETES}/${a.id}/stats`)
        .then(d => parseAthleteStats(d))
        .catch(() => null)
        .then(parsed => { if (!cancelled) setPlayerStats(prev => ({ ...prev, [a.id]: parsed ?? false })); });
    });
    return () => { cancelled = true; };
  }, [wantStats, athletes]);

  const accent = team?.color ? `#${team.color}` : ACCENT;
  const teamStat = (name) => (teamStats ?? []).flatMap(c => c.stats ?? []).find(s => s.name === name)?.displayValue ?? '—';
  const seed = Number(statOf(entry, 'playoffseed')?.value);

  return (
    <div>
      <button onClick={onBack} style={{ padding: '6px 13px', background: 'var(--surface)', border: `1px solid ${LINE2}`, borderRadius: RADIUS.pill, color: INK, cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 12 }}>
        <ChevronLeft size={14} /> All teams
      </button>
      <div style={{ ...S.card, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '24px 26px', flexWrap: 'wrap', background: BRAND_PANEL, color: '#fff', boxShadow: `inset 0 -4px 0 ${accent}` }}>
          <div style={S.logoDisc(96)}><img src={logoFor(team)} style={{ width: 70, height: 70, objectFit: 'contain' }} alt="" /></div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontFamily: DISPLAY, fontSize: 44, fontWeight: 800, lineHeight: 1, letterSpacing: '0.02em', textTransform: 'uppercase' }}>{team?.displayName ?? 'Team'}</div>
            <div style={{ ...S.eyebrow, fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 7 }}>
              {[NBA_DIVISIONS[team?.abbreviation] && `${NBA_DIVISIONS[team.abbreviation]} Division`, conf?.name].filter(Boolean).join(' · ')}
              {roster?.coach?.[0] && ` · Coach ${roster.coach[0].firstName} ${roster.coach[0].lastName}`}
            </div>
          </div>
          {entry && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(72px, 1fr))', gap: 8 }}>
              <HeroTile label="Record" value={statText(entry, 'total')} />
              <HeroTile label={`${conf?.short ?? 'Conf'} seed`} value={seed ? ordinal(seed) : '—'} />
              <HeroTile label="Pts / opp" value={`${statText(entry, 'avgpointsfor')}`} sub={statText(entry, 'avgpointsagainst')} />
              <HeroTile label="Streak" value={statText(entry, 'streak')} />
            </div>
          )}
        </div>
        <TabBar tabs={[['roster', <><Users size={14} /> Roster</>], ['stats', <><BarChart3 size={14} /> Player Stats</>], ['team', <><Trophy size={14} /> Team Stats</>], ['schedule', <><Calendar size={14} /> Schedule</>]]} active={tab} onChange={setTab} />
        <div style={{ padding: '16px 18px 18px' }}>
          {tab === 'roster' && <RosterGrid roster={roster} onPlayerClick={onPlayerClick} />}
          {tab === 'stats' && <TeamPlayerStats athletes={athletes} playerStats={playerStats} teamId={teamId} loadingRoster={!roster} onPlayerClick={onPlayerClick} />}
          {tab === 'team' && (!teamStats ? <p style={S.empty}>Loading team stats...</p> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
              {[['avgPoints', 'Points'], ['avgRebounds', 'Rebounds'], ['avgAssists', 'Assists'], ['avgSteals', 'Steals'], ['avgBlocks', 'Blocks'], ['avgTurnovers', 'Turnovers'],
                ['fieldGoalPct', 'Field Goal %'], ['threePointPct', '3-Point %'], ['freeThrowPct', 'Free Throw %'], ['avgThreePointFieldGoalsMade', '3-Pointers Made'], ['avgOffensiveRebounds', 'Off. Rebounds'], ['assistTurnoverRatio', 'Ast / TO']]
                .map(([name, label]) => (
                  <div key={name} style={{ border: `1px solid ${LINE}`, borderRadius: RADIUS.md, padding: '12px 14px', background: 'var(--surface2)' }}>
                    <div style={S.eyebrow}>{label}</div>
                    <div style={{ fontFamily: DISPLAY, fontSize: 34, fontWeight: 700, lineHeight: 1, marginTop: 6, color: 'var(--text)' }}>{teamStat(name)}{name.endsWith('Pct') && teamStat(name) !== '—' ? '%' : ''}</div>
                  </div>
                ))}
              <p style={{ gridColumn: '1 / -1', fontSize: 11, color: 'var(--text4)', margin: '2px 0 0' }}>Per game, this season.</p>
            </div>
          ))}
          {tab === 'schedule' && <TeamSchedule schedule={schedule} teamId={teamId} onGameClick={onGameClick} />}
        </div>
      </div>
    </div>
  );
}

function HeroTile({ label, value, sub }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: RADIUS.md, padding: '9px 10px 8px', textAlign: 'center', minWidth: 0 }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, lineHeight: 1, color: '#fff' }}>
        {value}{sub && <span style={{ fontSize: 16, opacity: 0.6 }}> / {sub}</span>}
      </div>
      <div style={{ ...S.eyebrow, fontSize: 9, marginTop: 4, color: 'rgba(255,255,255,0.65)' }}>{label}</div>
    </div>
  );
}

function RosterGrid({ roster, onPlayerClick }) {
  if (!roster) return <p style={S.empty}>Loading roster...</p>;
  const athletes = roster.athletes ?? [];
  if (athletes.length === 0) return <p style={S.empty}>No roster listed.</p>;
  const groups = [['Guards', 'G'], ['Forwards', 'F'], ['Centers', 'C']].map(([label, pos]) => [label, athletes.filter(a => (a.position?.abbreviation ?? '').startsWith(pos))]);
  const placed = new Set(groups.flatMap(([, list]) => list.map(a => a.id)));
  const other = athletes.filter(a => !placed.has(a.id));
  return (
    <div>
      {[...groups, ['Other', other]].filter(([, list]) => list.length > 0).map(([label, list]) => (
        <div key={label} style={{ marginBottom: 16 }}>
          <div style={{ ...sectionHeading, borderBottom: 'none', padding: 0 }}>{label}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: 8 }}>
            {list.sort((a, b) => Number(a.jersey ?? 99) - Number(b.jersey ?? 99)).map(a => {
              const hurt = a.injuries?.[0];
              return (
                <button key={a.id} onClick={() => onPlayerClick(a)} className="lift" style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '9px 10px', border: `1px solid ${LINE}`, borderRadius: RADIUS.md, background: 'var(--surface)', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit' }}>
                  <Headshot src={a.headshot?.href} size={46} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: INK, ...ellipsis }}>
                      <span style={{ fontFamily: DISPLAY, fontSize: 15, color: ACCENT, marginRight: 6 }}>#{a.jersey ?? '—'}</span>{a.displayName}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', ...ellipsis }}>
                      {[a.position?.abbreviation, a.displayHeight, a.displayWeight, a.age && `${a.age} yrs`].filter(Boolean).join(' · ')}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text4)', ...ellipsis }}>
                      {a.experience?.years ? `${a.experience.years} yr${a.experience.years === 1 ? '' : 's'} exp` : 'Rookie'}{a.college?.name ? ` · ${a.college.name}` : ''}
                    </div>
                  </div>
                  {hurt && <span title={hurt.status} style={{ fontFamily: DISPLAY, fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#fff', background: LIVE, padding: '2px 7px', borderRadius: RADIUS.pill, flexShrink: 0 }}>{hurt.status === 'Out' ? 'Out' : 'Inj'}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p style={{ fontSize: 11, color: 'var(--text4)', margin: 0 }}>Click a player for their career averages.</p>
    </div>
  );
}

function TeamPlayerStats({ athletes, playerStats, teamId, loadingRoster, onPlayerClick }) {
  if (loadingRoster) return <p style={S.empty}>Loading roster...</p>;
  const loaded = athletes.filter(a => a.id in playerStats).length;
  // The current season's row for this team (a traded player has one per team).
  const rows = athletes.map(a => {
    const p = playerStats[a.id];
    if (!p) return { a, stats: null };
    const latestYear = Math.max(...p.rows.map(r => r.year ?? 0));
    const row = p.rows.find(r => r.year === latestYear && r.teamId === teamId) ?? null;
    const at = (label) => row?.stats?.[p.labels.indexOf(label)];
    return { a, stats: row ? { GP: at('GP'), MIN: at('MIN'), PTS: at('PTS'), REB: at('REB'), AST: at('AST'), STL: at('STL'), BLK: at('BLK'), TO: at('TO'), 'FG%': at('FG%'), '3P%': at('3P%'), 'FT%': at('FT%') } : null };
  });
  const withStats = rows.filter(r => r.stats).sort((x, y) => Number(y.stats.PTS) - Number(x.stats.PTS));
  const without = rows.filter(r => !r.stats && r.a.id in playerStats);
  return (
    <div>
      {loaded < athletes.length && <p style={{ fontSize: 12, color: 'var(--text4)', margin: '0 0 8px' }}>Loading player stats... ({loaded} of {athletes.length})</p>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ background: 'var(--surface2)' }}>
              <th style={{ ...S.th, textAlign: 'left' }}>Player</th>
              {PLAYER_STAT_COLS.map(l => <th key={l} style={{ ...S.th, ...(l === 'PTS' ? { background: 'var(--accent-soft)', color: 'var(--text)' } : null) }}>{l}</th>)}
            </tr>
          </thead>
          <tbody>
            {withStats.map(({ a, stats }) => (
              <tr key={a.id} style={{ borderTop: `1px solid ${LINE}`, cursor: 'pointer' }} onClick={() => onPlayerClick(a)} {...rowHover}>
                <td style={{ ...S.td, textAlign: 'left', fontWeight: 600, color: 'var(--text)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Headshot src={a.headshot?.href} size={26} />{a.displayName}
                    <span style={{ color: 'var(--text4)', fontSize: 10 }}>{a.position?.abbreviation}</span>
                  </span>
                </td>
                {PLAYER_STAT_COLS.map(l => <td key={l} style={{ ...S.td, ...(l === 'PTS' ? { fontWeight: 800, color: 'var(--text)', background: 'var(--accent-soft)' } : null) }}>{stats[l] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {withStats.length === 0 && loaded === athletes.length && <p style={S.empty}>No stats yet this season.</p>}
      {without.length > 0 && <p style={{ fontSize: 11, color: 'var(--text4)' }}>No games yet this season: {without.map(r => r.a.displayName).join(', ')}.</p>}
      <p style={{ fontSize: 11, color: 'var(--text4)', margin: '6px 0 0' }}>Per-game averages with this team, this season. Click a player for their career averages.</p>
    </div>
  );
}

function TeamSchedule({ schedule, teamId, onGameClick }) {
  if (!schedule) return <p style={S.empty}>Loading schedule...</p>;
  if (schedule.length === 0) return <p style={S.empty}>No schedule found.</p>;
  return (
    <div>
      {schedule.map(e => {
        const { home, away, completed, live } = gameParts(e);
        const us = home?.team?.id === teamId ? home : away;
        const opp = us === home ? away : home;
        const won = completed && Number(us?.score) > Number(opp?.score);
        return (
          <div key={e.id} onClick={() => onGameClick(e)} {...rowHover}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 6px', borderBottom: `1px solid ${LINE}`, cursor: 'pointer', fontSize: 12 }}>
            <span style={{ width: 96, color: 'var(--text3)', flexShrink: 0 }}>{new Date(e.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <span style={{ color: 'var(--text4)', width: 18 }}>{us === home ? 'vs' : '@'}</span>
            <img src={logoFor(opp?.team)} style={{ width: 22, height: 22, objectFit: 'contain' }} alt="" />
            <span style={{ fontWeight: 700, color: INK, flex: 1, ...ellipsis }}>{opp?.team?.displayName}</span>
            {completed
              ? <span style={{ fontFamily: DISPLAY, fontSize: 16, fontWeight: 700, color: won ? WIN : LIVE }}>{won ? 'W' : 'L'} {us?.score}–{opp?.score}{/OT/.test(e.status?.type?.detail ?? '') ? ` ${e.status.type.detail.replace(/^Final\/?/, '')}` : ''}</span>
              : <StatusBadge live={live} text={gameStatusText(e)} />}
          </div>
        );
      })}
    </div>
  );
}

// Player card: bio from the roster entry plus season-by-season averages.
function PlayerModal({ player, onClose }) {
  const [stats, setStats] = useState(undefined);
  useEffect(() => {
    let cancelled = false;
    setStats(undefined);
    espnFetch(`${ATHLETES}/${player.id}/stats`).then(d => { if (!cancelled) setStats(parseAthleteStats(d)); }).catch(() => { if (!cancelled) setStats(null); });
    return () => { cancelled = true; };
  }, [player.id]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cols = stats?.labels ?? [];
  const latest = stats?.rows?.[stats.rows.length - 1];
  const tiles = ['PTS', 'REB', 'AST', 'STL', 'BLK', 'FG%'];
  return (
    <div style={{ ...S.overlay, zIndex: 120 }} onClick={onClose}>
      <div className="fade-up" style={{ ...S.modal, maxWidth: 760 }} onClick={e => e.stopPropagation()}>
        <div style={{ position: 'relative', background: BRAND_PANEL, color: '#fff', padding: '22px 22px 18px' }}>
          <button style={{ ...S.modalClose, position: 'absolute', top: 12, right: 12 }} onClick={onClose} aria-label="Close"><X size={14} /></button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <Headshot src={player.headshot?.href} size={104} style={{ border: '3px solid #fff', background: '#dfe7f1', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>#{player.jersey ?? '—'} · {player.position?.displayName ?? player.position?.abbreviation}</div>
              <div style={{ fontFamily: DISPLAY, fontSize: 40, fontWeight: 800, lineHeight: 1, letterSpacing: '0.02em', textTransform: 'uppercase', margin: '3px 0 4px' }}>{player.displayName}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>
                {[player.displayHeight, player.displayWeight, player.age && `Age ${player.age}`, player.birthPlace?.city && `From ${[player.birthPlace.city, player.birthPlace.state ?? player.birthPlace.country].filter(Boolean).join(', ')}`].filter(Boolean).join(' · ')}
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                {player.experience?.years ? `${player.experience.years} yr${player.experience.years === 1 ? '' : 's'} in the NBA` : 'Rookie'}{player.college?.name ? ` · ${player.college.name}` : ''}
              </div>
            </div>
          </div>
        </div>
        <div style={{ padding: '18px 20px 20px', maxHeight: '62vh', overflowY: 'auto' }}>
          {stats === undefined && <p style={S.empty}>Loading stats...</p>}
          {stats === null && <p style={S.empty}>No NBA stats for this player yet.</p>}
          {stats && latest && (
            <>
              <div style={sectionHeading}>{latest.season} Averages</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8, marginBottom: 18 }}>
                {tiles.map(l => (
                  <div key={l} style={{ background: 'var(--surface2)', border: `1px solid ${LINE}`, borderRadius: RADIUS.md, padding: '9px 10px 8px', textAlign: 'center' }}>
                    <div style={{ fontFamily: DISPLAY, fontSize: 28, fontWeight: 700, lineHeight: 1, color: l === 'PTS' ? ACCENT : 'var(--text)' }}>{latest.stats[cols.indexOf(l)] ?? '—'}</div>
                    <div style={{ ...S.eyebrow, fontSize: 9, marginTop: 4 }}>{l}</div>
                  </div>
                ))}
              </div>
              <div style={sectionHeading}>Season by Season</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface2)' }}>
                      <th style={{ ...S.th, textAlign: 'left' }}>Season</th>
                      <th style={{ ...S.th, textAlign: 'left' }}>Team</th>
                      {cols.map(l => <th key={l} style={S.th}>{l}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {[...stats.rows].reverse().map((r, i) => (
                      <tr key={i} style={{ borderTop: `1px solid ${LINE}` }}>
                        <td style={{ ...S.td, textAlign: 'left', fontWeight: 600, color: 'var(--text)' }}>{r.season}</td>
                        <td style={{ ...S.td, textAlign: 'left' }}>{r.team}</td>
                        {r.stats.map((s, si) => <td key={si} style={{ ...S.td, ...(cols[si] === 'PTS' ? { fontWeight: 800, color: 'var(--text)' } : null) }}>{s}</td>)}
                      </tr>
                    ))}
                    {stats.career && (
                      <tr style={{ borderTop: `2px solid ${LINE2}`, background: 'var(--surface2)' }}>
                        <td style={{ ...S.td, textAlign: 'left', fontWeight: 800, color: 'var(--text)' }}>Career</td>
                        <td style={S.td} />
                        {stats.career.map((s, si) => <td key={si} style={{ ...S.td, fontWeight: 700, color: 'var(--text)' }}>{s}</td>)}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Leaders ────────────────────────────────────────────────────────────────
const LEADER_CATS = [
  ['pointsPerGame', 'Points'], ['reboundsPerGame', 'Rebounds'], ['assistsPerGame', 'Assists'],
  ['stealsPerGame', 'Steals'], ['blocksPerGame', 'Blocks'], ['3PointsMadePerGame', '3-Pointers Made'],
  ['fieldGoalPercentage', 'Field Goal %'], ['FreeThrowPct', 'Free Throw %'],
  // ESPN's '3PointPct' list returns values like 0.6 that aren't usable percentages, so it's left out.
  ['doubleDouble', 'Double-Doubles'], ['minutesPerGame', 'Minutes'], ['PER', 'Player Efficiency'], ['avgTurnovers', 'Turnovers'],
];
const HOME_LEADER_CATS = ['pointsPerGame', 'reboundsPerGame', 'assistsPerGame', 'stealsPerGame', 'blocksPerGame', '3PointsMadePerGame'];
const leaderLabel = (cat) => LEADER_CATS.find(([c]) => c === cat)?.[1] ?? cat;
// Season leaders come back as { [category]: [{ athlete, team, displayValue }] }.
function useLeaders() {
  const [leaders, setLeaders] = useState(null);
  useEffect(() => {
    espnFetch('/apis/site/v3/sports/basketball/nba/leaders')
      .then(d => setLeaders(Object.fromEntries((d.leaders?.categories ?? []).map(c => [c.name, c.leaders ?? []]))))
      .catch(() => setLeaders({}));
  }, []);
  return leaders;
}

function LeaderCard({ label, rows }) {
  const top = rows?.[0];
  return (
    <div style={S.card}>
      <TableTitle title={label} />
      {!rows && <p style={S.empty}>Loading...</p>}
      {rows?.length === 0 && <p style={S.empty}>No data yet.</p>}
      {top && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '14px 16px', background: 'linear-gradient(110deg, var(--accent-soft), transparent 75%)', borderBottom: `1px solid ${LINE}` }}>
          <Headshot src={top.athlete?.headshot?.href} size={62} style={{ background: 'var(--surface)' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: INK, ...ellipsis }}>{top.athlete?.displayName}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
              <img src={logoFor(top.team)} style={{ width: 15, height: 15, objectFit: 'contain', flexShrink: 0 }} alt="" />
              <span style={ellipsis}>{top.team?.displayName}{top.athlete?.jersey ? ` · #${top.athlete.jersey}` : ''}</span>
            </div>
          </div>
          <div style={{ fontFamily: DISPLAY, fontSize: 44, fontWeight: 700, lineHeight: 1, color: ACCENT }}>{top.displayValue}</div>
        </div>
      )}
      {rows?.slice(1).map((l, i) => (
        <div key={`${l.athlete?.id}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 16px', borderBottom: `1px solid ${LINE}`, fontSize: 12 }} {...rowHover}>
          <span style={{ width: 16, color: 'var(--text4)', fontWeight: 700 }}>{i + 2}</span>
          <img src={logoFor(l.team)} style={{ width: 18, height: 18, objectFit: 'contain' }} alt="" />
          <span style={{ flex: 1, fontWeight: 600, color: INK, ...ellipsis }}>{l.athlete?.displayName}</span>
          <span style={{ fontWeight: 700, color: 'var(--text2)' }}>{l.displayValue}</span>
        </div>
      ))}
    </div>
  );
}

function LeadersPage({ leaders }) {
  return (
    <div>
      <div style={S.bodyHeader}><h2 style={S.sectionTitle}>League Leaders <span style={S.titleCaption}>Per game, this season</span></h2></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
        {LEADER_CATS.filter(([cat]) => !leaders || leaders[cat]).map(([cat, label]) => <LeaderCard key={cat} label={label} rows={leaders ? leaders[cat] : null} />)}
      </div>
    </div>
  );
}

// ─── Home ───────────────────────────────────────────────────────────────────
function HomeHero({ dateStr, games, quote }) {
  const isToday = dateStr === localDateStr();
  const total = games?.length;
  const live = (games ?? []).filter(e => gameParts(e).live).length;
  const final = (games ?? []).filter(e => gameParts(e).completed).length;
  const summary = total == null
    ? 'Loading the slate...'
    : total === 0
      ? 'No games on the schedule'
      : [`${total} game${total === 1 ? '' : 's'}`, live > 0 && `${live} live`, final > 0 && `${final} final`].filter(Boolean).join(' · ');
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: RADIUS.xl, background: BRAND_PANEL, color: '#fff', boxShadow: SHADOW.md, padding: '26px 28px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px 32px' }}>
      {/* Faint half-court lines behind the banner. */}
      <svg aria-hidden="true" width="420" height="340" viewBox="0 0 420 340" style={{ position: 'absolute', right: -60, top: -60, opacity: 0.09, pointerEvents: 'none' }}>
        <circle cx="210" cy="170" r="60" fill="none" stroke="#fff" strokeWidth="4" />
        <line x1="210" y1="0" x2="210" y2="340" stroke="#fff" strokeWidth="4" />
        <path d="M420 20 A200 200 0 0 0 420 320" fill="none" stroke="#fff" strokeWidth="4" />
      </svg>
      <div style={{ position: 'relative', flex: '1 1 300px', minWidth: 0 }}>
        <div style={{ ...S.eyebrow, fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>{longDate(dateStr)}</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 52, fontWeight: 800, lineHeight: 1, letterSpacing: '0.01em', textTransform: 'uppercase', margin: '6px 0 12px' }}>
          {isToday ? 'Today' : 'The day'} in the NBA
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {live > 0 && <StatusBadge live text="Live now" />}
          <span style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>{summary}</span>
        </div>
      </div>
      <figure style={{ position: 'relative', flex: '1 1 340px', minWidth: 0, margin: 0, paddingLeft: 22, borderLeft: '2px solid rgba(255,255,255,0.22)' }}>
        <div style={{ ...S.eyebrow, color: 'rgba(255,255,255,0.6)', marginBottom: 6 }}>Quote of the day</div>
        <blockquote style={{ margin: 0, fontSize: 15, fontStyle: 'italic', lineHeight: 1.5, color: 'rgba(255,255,255,0.92)' }}>&ldquo;{quote.quote}&rdquo;</blockquote>
        <figcaption style={{ marginTop: 8, fontFamily: DISPLAY, fontSize: 16, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)' }}>— {quote.author}</figcaption>
      </figure>
    </div>
  );
}

// One category leader: the number does the talking.
function SpotlightLeader({ label, row }) {
  return (
    <div className="lift" style={{ ...S.card, padding: '13px 14px 12px' }}>
      <div style={S.eyebrow}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginTop: 8 }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 48, fontWeight: 700, lineHeight: 0.85, color: ACCENT }}>{row.displayValue}</div>
        <Headshot src={row.athlete?.headshot?.href} size={58} />
      </div>
      <div style={{ marginTop: 11, fontSize: 13, fontWeight: 700, color: 'var(--text)', ...ellipsis }}>{row.athlete?.displayName}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text3)', marginTop: 1 }}>
        <img src={logoFor(row.team)} style={{ width: 15, height: 15, objectFit: 'contain', flexShrink: 0 }} alt="" />
        <span style={ellipsis}>{row.team?.displayName}</span>
      </div>
    </div>
  );
}

// Compact conference table for the home page.
function MiniConference({ title, accent, entries, onTeamClick }) {
  const th = { ...S.th, padding: '4px 5px' };
  const td = { ...S.td, padding: '4px 5px' };
  return (
    <div style={{ ...S.card, borderRadius: RADIUS.md }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px' }}>
        <span style={{ width: 4, height: 14, borderRadius: 2, background: accent, flexShrink: 0 }} />
        <span style={{ fontFamily: DISPLAY, fontSize: 16, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1, color: INK }}>{title}</span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: 'var(--surface2)' }}>
            <th style={{ ...th, width: 24 }}>#</th>
            <th style={{ ...th, textAlign: 'left' }}>Team</th>
            <th style={th}>W</th><th style={th}>L</th><th style={th}>GB</th><th style={{ ...th, paddingRight: 10 }}>STRK</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <tr key={e.team.id} {...rowHover} onClick={() => onTeamClick(e.team.id)} style={{ cursor: 'pointer', borderTop: i === 6 ? `2px solid ${WIN}` : i === 10 ? `2px dashed ${LIVE}` : `1px solid ${LINE}` }}>
              <td style={{ ...td, color: 'var(--text4)' }}>{i + 1}</td>
              <td style={{ ...td, textAlign: 'left', fontWeight: 700, color: 'var(--text)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <img src={logoFor(e.team)} style={{ width: 18, height: 18, objectFit: 'contain' }} alt="" /><span className="team-link">{e.team.abbreviation}</span>
                </span>
              </td>
              <td style={{ ...td, fontWeight: 800, color: 'var(--text)' }}>{statText(e, 'wins')}</td>
              <td style={td}>{statText(e, 'losses')}</td>
              <td style={td}>{statText(e, 'gamesbehind')}</td>
              <td style={{ ...td, paddingRight: 10, color: signColor(statText(e, 'streak')), fontWeight: 600 }}>{statText(e, 'streak')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HomePage({ standings, games, dateStr, leaders, onGameClick, onTeamClick }) {
  const todayQuote = useMemo(() => quoteOfTheDay(), []);
  const featured = HOME_LEADER_CATS.map(cat => ({ cat, row: leaders?.[cat]?.[0] })).filter(f => f.row);
  return (
    <div>
      <HomeHero dateStr={dateStr} games={games} quote={todayQuote} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: '26px 28px', alignItems: 'start', marginTop: 24 }}>
        <div>
          <SubTitle>Scoreboard</SubTitle>
          {!games && <p style={S.empty}>Loading games...</p>}
          {games?.length === 0 && <div style={{ ...S.card, marginBottom: 26 }}><p style={S.empty}>No games scheduled.</p></div>}
          {games?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10, marginBottom: 26 }}>
              {games.map(event => <ScoreTile key={event.id} event={event} onClick={() => onGameClick(event)} />)}
            </div>
          )}
          <SubTitle>League Leaders</SubTitle>
          {!leaders && <p style={S.empty}>Loading...</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 10 }}>
            {featured.map(f => <SpotlightLeader key={f.cat} label={leaderLabel(f.cat)} row={f.row} />)}
          </div>
        </div>
        <div>
          <SubTitle>Standings</SubTitle>
          {!standings && <div style={S.card}><p style={S.empty}>Loading standings...</p></div>}
          {standings && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 10, alignItems: 'start' }}>
              {CONFERENCES.map((conf, ci) => <MiniConference key={conf.short} title={conf.short} accent={ci === 0 ? ACCENT : BRAND} entries={confEntries(standings, conf.short)} onTeamClick={onTeamClick} />)}
            </div>
          )}
          {standings && <p style={{ fontSize: 11, color: 'var(--text4)', marginTop: 8 }}>Top 6 make the playoffs; 7–10 go to the play-in.</p>}
        </div>
      </div>
    </div>
  );
}

// ─── Game Modal ─────────────────────────────────────────────────────────────
const TEAM_STAT_ROWS = [
  ['fieldGoalsMade-fieldGoalsAttempted', 'Field Goals'], ['fieldGoalPct', 'Field Goal %'],
  ['threePointFieldGoalsMade-threePointFieldGoalsAttempted', '3-Pointers'], ['threePointFieldGoalPct', '3-Point %'],
  ['freeThrowsMade-freeThrowsAttempted', 'Free Throws'], ['totalRebounds', 'Rebounds'], ['assists', 'Assists'],
  ['steals', 'Steals'], ['blocks', 'Blocks'], ['turnovers', 'Turnovers'],
  ['pointsInPaint', 'Points in Paint'], ['fastBreakPoints', 'Fast Break Points'], ['largestLead', 'Largest Lead'],
];
// Bars compare these; the rest are shown as plain numbers.
const BAR_STATS = new Set(['fieldGoalPct', 'threePointFieldGoalPct', 'totalRebounds', 'assists', 'steals', 'blocks', 'pointsInPaint', 'fastBreakPoints']);

function LineScore({ away, home }) {
  const periods = Math.max(away?.linescores?.length ?? 0, home?.linescores?.length ?? 0, 4);
  const label = (i) => (i < 4 ? String(i + 1) : i === 4 ? 'OT' : `${i - 3}OT`);
  const score = (c, i) => c?.linescores?.[i]?.displayValue ?? c?.linescores?.[i]?.value ?? '—';
  return (
    <div style={{ overflowX: 'auto', marginBottom: 18 }}>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr style={{ background: 'var(--surface2)' }}>
            <th style={{ ...S.th, textAlign: 'left' }}>Team</th>
            {Array.from({ length: periods }, (_, i) => <th key={i} style={S.th}>{label(i)}</th>)}
            <th style={{ ...S.th, borderLeft: `1px solid ${LINE2}` }}>T</th>
          </tr>
        </thead>
        <tbody>
          {[away, home].map(c => c && (
            <tr key={c.team.id} style={{ borderTop: `1px solid ${LINE}` }}>
              <td style={{ ...S.td, textAlign: 'left', fontWeight: 700, color: 'var(--text)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><img src={logoFor(c.team)} style={{ width: 18, height: 18, objectFit: 'contain' }} alt="" />{c.team.abbreviation}</span>
              </td>
              {Array.from({ length: periods }, (_, i) => <td key={i} style={S.td}>{score(c, i)}</td>)}
              <td style={{ ...S.td, borderLeft: `1px solid ${LINE2}`, fontWeight: 900, color: 'var(--text)' }}>{c.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Points / rebounds / assists leaders for each side.
function GameLeaders({ leaders, awayId }) {
  if (!leaders?.length) return null;
  // ESPN lists home first; show away first to match the banner.
  const sides = [...leaders].sort((a, b) => (b.team?.id === awayId) - (a.team?.id === awayId));
  const cats = [['points', 'Points'], ['rebounds', 'Rebounds'], ['assists', 'Assists']];
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={sectionHeading}>Game Leaders</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 10 }}>
        {sides.map(side => (
          <div key={side.team?.id} style={{ border: `1px solid ${LINE}`, borderRadius: RADIUS.md, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'var(--surface2)', fontWeight: 800, fontSize: 13 }}>
              <img src={side.team?.logo ?? logoFor(side.team)} style={{ width: 20, height: 20, objectFit: 'contain' }} alt="" />{side.team?.displayName}
            </div>
            {cats.map(([key, label]) => {
              const l = side.leaders?.find(c => c.name === key)?.leaders?.[0];
              if (!l) return null;
              return (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderTop: `1px solid ${LINE}` }}>
                  <Headshot src={l.athlete?.headshot?.href} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', ...ellipsis }}>{l.athlete?.displayName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text4)', ...ellipsis }}>{l.summary ?? l.displayValue}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: DISPLAY, fontSize: 24, fontWeight: 700, lineHeight: 1, color: ACCENT }}>{l.mainStat?.value ?? String(l.displayValue).split(' ')[0]}</div>
                    <div style={{ ...S.eyebrow, fontSize: 9 }}>{label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamStatsCompare({ boxAway, boxHome }) {
  if (!boxAway || !boxHome) return <p style={S.empty}>Team stats will appear once the game starts.</p>;
  const stat = (box, name) => box.statistics?.find(s => s.name === name)?.displayValue ?? '—';
  const big = { flex: 1, fontFamily: DISPLAY, fontSize: 20, fontWeight: 700, color: 'var(--text)' };
  return (
    <div>
      {TEAM_STAT_ROWS.map(([name, label]) => {
        const a = stat(boxAway, name);
        const h = stat(boxHome, name);
        const an = Number(a);
        const hn = Number(h);
        const showBar = BAR_STATS.has(name) && an + hn > 0;
        return (
          <div key={name} style={{ padding: '7px 0', borderBottom: `1px solid ${LINE}` }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={big}>{name.endsWith('Pct') ? `${a}%` : a}</span>
              <span style={{ ...S.eyebrow, width: 150, textAlign: 'center', flexShrink: 0 }}>{label}</span>
              <span style={{ ...big, textAlign: 'right' }}>{name.endsWith('Pct') ? `${h}%` : h}</span>
            </div>
            {showBar && (
              <div style={{ display: 'flex', height: 7, marginTop: 5, gap: 3 }}>
                <div style={{ width: `${(an / (an + hn)) * 100}%`, background: BRAND, borderRadius: RADIUS.pill, opacity: an >= hn ? 1 : 0.35 }} />
                <div style={{ flex: 1, background: ACCENT, borderRadius: RADIUS.pill, opacity: hn >= an ? 1 : 0.35 }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PlayerBoxScore({ players }) {
  if (!players?.length) return <p style={S.empty}>Player stats will appear once the game starts.</p>;
  return (
    <div>
      {players.map(side => {
        const group = side.statistics?.[0];
        if (!group) return null;
        const pts = group.labels.indexOf('PTS');
        const played = group.athletes.filter(a => !a.didNotPlay);
        const dnp = group.athletes.filter(a => a.didNotPlay);
        return (
          <div key={side.team.id} style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>
              <img src={side.team.logo ?? logoFor(side.team)} style={{ width: 22, height: 22, objectFit: 'contain' }} alt="" />{side.team.displayName}
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead>
                  <tr style={{ background: 'var(--surface2)' }}>
                    <th style={{ ...S.th, textAlign: 'left' }}>Player</th>
                    {group.labels.map(l => <th key={l} style={S.th}>{l}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {played.map((a, i) => (
                    <tr key={a.athlete.id} style={{ borderTop: i === 5 ? `2px solid ${LINE2}` : `1px solid ${LINE}` }}>
                      <td style={{ ...S.td, textAlign: 'left', fontWeight: 600, color: 'var(--text)' }}>
                        {a.athlete.displayName}<span style={{ color: 'var(--text4)', fontSize: 10, marginLeft: 5 }}>{a.athlete.position?.abbreviation}</span>
                      </td>
                      {a.stats.map((s, si) => (
                        <td key={si} style={{ ...S.td, ...(si === pts ? { fontWeight: 800, color: 'var(--text)' } : null), ...(group.labels[si] === '+/-' ? { color: signColor(s), fontWeight: 600 } : null) }}>{s}</td>
                      ))}
                    </tr>
                  ))}
                  {group.totals && (
                    <tr style={{ borderTop: `2px solid ${LINE2}`, background: 'var(--surface2)' }}>
                      <td style={{ ...S.td, textAlign: 'left', fontWeight: 800, color: 'var(--text)' }}>Team</td>
                      {group.totals.map((s, si) => <td key={si} style={{ ...S.td, fontWeight: 700, color: 'var(--text)' }}>{s}</td>)}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {dnp.length > 0 && (
              <div style={{ fontSize: 11, color: 'var(--text4)', marginTop: 6 }}>
                Did not play: {dnp.map(a => `${a.athlete.displayName}${a.reason ? ` (${a.reason.toLowerCase()})` : ''}`).join(', ')}
              </div>
            )}
          </div>
        );
      })}
      <p style={{ fontSize: 11, color: 'var(--text4)' }}>Starters are listed first, above the line.</p>
    </div>
  );
}

// Scoring plays, newest first, grouped by quarter.
function ScoringPlays({ plays, teamsById }) {
  const scoring = (plays ?? []).filter(p => p.scoringPlay).reverse();
  if (scoring.length === 0) return <p style={S.empty}>No scoring yet.</p>;
  const periods = [...new Set(scoring.map(p => p.period?.number))];
  return (
    <div>
      {periods.map(n => (
        <div key={n} style={{ marginBottom: 14 }}>
          <div style={sectionHeading}>{scoring.find(p => p.period?.number === n)?.period?.displayValue}</div>
          {scoring.filter(p => p.period?.number === n).map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: `1px solid ${LINE}`, fontSize: 12 }}>
              <span style={{ width: 40, color: 'var(--text4)', flexShrink: 0 }}>{p.clock?.displayValue}</span>
              <img src={logoFor(teamsById[p.team?.id])} style={{ width: 16, height: 16, objectFit: 'contain', flexShrink: 0 }} alt="" />
              <span style={{ flex: 1, minWidth: 0, color: 'var(--text)' }}>{p.text}</span>
              <span style={{ fontFamily: DISPLAY, fontSize: 15, fontWeight: 700, color: 'var(--text2)', flexShrink: 0 }}>{p.awayScore}–{p.homeScore}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function GameInfo({ event, summary }) {
  const { comp, away, home } = gameParts(event);
  const info = summary?.gameInfo;
  const row = (label, value) => value ? (
    <div style={{ display: 'flex', gap: 12, padding: '8px 0', borderBottom: `1px solid ${LINE}`, fontSize: 12 }}>
      <span style={{ ...S.eyebrow, width: 110, flexShrink: 0, paddingTop: 1 }}>{label}</span>
      <span style={{ color: 'var(--text)', flex: 1 }}>{value}</span>
    </div>
  ) : null;
  const venue = info?.venue ?? comp?.venue;
  return (
    <div>
      {row('Tip-off', new Date(event.date).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}
      {row('Arena', [venue?.fullName, venue?.address?.city, venue?.address?.state].filter(Boolean).join(', '))}
      {row('TV', (comp?.broadcasts ?? []).flatMap(b => b.names ?? []).join(', '))}
      {row('Records', `${away?.team?.abbreviation} ${recordOf(away)} · ${home?.team?.abbreviation} ${recordOf(home)}`)}
      {Number(info?.attendance) > 0 && row('Attendance', Number(info.attendance).toLocaleString('en-US'))}
      {info?.officials?.length > 0 && row('Officials', info.officials.map(o => o.displayName).join(', '))}
    </div>
  );
}

// Dark scoreboard banner at the top of the game modal.
function MatchupHeader({ event, onClose }) {
  const { comp, home, away, started, completed } = gameParts(event);
  const side = (c) => (
    <div style={{ textAlign: 'center', flex: 1, minWidth: 0 }}>
      <div style={{ ...S.logoDisc('clamp(48px, 13vw, 72px)'), margin: '0 auto 9px' }}><img src={logoFor(c?.team)} style={{ width: '72%', height: '72%', objectFit: 'contain' }} alt="" /></div>
      <div style={{ fontFamily: DISPLAY, fontSize: 'clamp(15px, 4vw, 20px)', fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', lineHeight: 1.1 }}>{c?.team?.displayName}</div>
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 3 }}>{recordOf(c)}</div>
    </div>
  );
  const a = Number(away?.score);
  const h = Number(home?.score);
  return (
    <div style={{ padding: '14px 20px 18px', background: BRAND_PANEL, color: '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <EventStatus event={event} onDark />
        <button style={S.modalClose} onClick={onClose} aria-label="Close"><X size={14} /></button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 }}>
        {side(away)}
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, lineHeight: 1, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 'clamp(6px, 2vw, 14px)' }}>
          {started ? (
            <>
              <span style={{ fontSize: 'clamp(38px, 11vw, 68px)', opacity: completed && a < h ? 0.55 : 1 }}>{away?.score}</span>
              <span style={{ fontSize: 'clamp(20px, 5vw, 30px)', opacity: 0.35 }}>–</span>
              <span style={{ fontSize: 'clamp(38px, 11vw, 68px)', opacity: completed && h < a ? 0.55 : 1 }}>{home?.score}</span>
            </>
          ) : <span style={{ fontSize: 24, letterSpacing: '0.1em', opacity: 0.55 }}>AT</span>}
        </div>
        {side(home)}
      </div>
      {comp?.venue?.fullName && <div style={{ textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 12, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{comp.venue.fullName}</div>}
    </div>
  );
}

function withSummaryHeader(event, summary) {
  const header = summary?.header?.competitions?.[0]?.competitors;
  if (!header) return event;
  const fill = (c) => {
    const h = header.find(x => x.id === c.id || x.team?.id === c.team?.id);
    if (!h) return c;
    return { ...c, linescores: c.linescores?.length ? c.linescores : h.linescores, records: c.records?.length ? c.records : h.record };
  };
  return { ...event, competitions: event.competitions.map((comp, i) => (i === 0 ? { ...comp, competitors: comp.competitors.map(fill) } : comp)) };
}

function GameModal({ event: baseEvent, onClose }) {
  const [summary, setSummary] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const event = withSummaryHeader(baseEvent, summary);
  const { home, away, live, started } = gameParts(event);
  const [tab, setTab] = useState(started ? 'summary' : 'info');

  useEffect(() => {
    const load = () => espnFetch(`${NBA}/summary?event=${event.id}`).then(setSummary).catch(() => {}).finally(() => setLoaded(true));
    load();
    if (!live) return;
    const id = setInterval(load, 20_000);
    return () => clearInterval(id);
  }, [event.id, live]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const boxTeams = summary?.boxscore?.teams ?? [];
  const boxAway = boxTeams.find(t => t.team.id === away?.team.id);
  const boxHome = boxTeams.find(t => t.team.id === home?.team.id);
  const teamsById = { [away?.team.id]: away?.team, [home?.team.id]: home?.team };
  const tabs = started
    ? [['summary', 'Summary'], ['box', 'Box Score'], ['stats', 'Team Stats'], ['plays', 'Scoring'], ['info', 'Game Info']]
    : [['info', 'Preview']];

  return (
    <div style={S.overlay} onClick={onClose}>
      <div className="fade-up" style={S.modal} onClick={e => e.stopPropagation()}>
        <MatchupHeader event={event} onClose={onClose} />
        <TabBar tabs={tabs} active={tab} onChange={setTab} />
        <div style={{ padding: '18px 20px 20px' }}>
          {!loaded && <p style={S.empty}>Loading game center...</p>}
          {loaded && (
            <>
              {tab !== 'info' && <LineScore away={away} home={home} />}
              {tab === 'summary' && (
                <>
                  <GameLeaders leaders={summary?.leaders} awayId={away?.team.id} />
                  <div style={sectionHeading}>Team Stats</div>
                  <TeamStatsCompare boxAway={boxAway} boxHome={boxHome} />
                </>
              )}
              {tab === 'box' && <PlayerBoxScore players={summary?.boxscore?.players} />}
              {tab === 'stats' && <TeamStatsCompare boxAway={boxAway} boxHome={boxHome} />}
              {tab === 'plays' && <ScoringPlays plays={summary?.plays} teamsById={teamsById} />}
              {tab === 'info' && <GameInfo event={event} summary={summary} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [mainTab, setMainTab] = useState('home');
  const [selectedDate, setSelectedDate] = useState(() => localDateStr());
  const [games, setGames] = useState(null);
  const [standings, setStandings] = useState(null);
  const [teams, setTeams] = useState(null);
  const [openedGame, setOpenedGame] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const leaders = useLeaders();
  // Prefer the scoreboard's copy so the modal's header score/status stays in
  // sync as `games` gets silently refreshed by the poll.
  const selectedGame = openedGame ? (games?.find(g => g.id === openedGame.id) ?? openedGame) : null;
  const openTeam = (id) => { setSelectedTeam(id); setMainTab('teams'); window.scrollTo(0, 0); };

  // Layout effect so the first paint already has its colours.
  useLayoutEffect(() => {
    const root = document.documentElement;
    Object.entries(THEME_VARS).forEach(([k, v]) => root.style.setProperty(`--${k}`, v));
    document.body.style.background = THEME_VARS.bg;
    document.body.style.color = THEME_VARS.text;
    const styleId = 'nba-global-css';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = GLOBAL_CSS;
      document.head.appendChild(style);
    }
  }, []);

  const dateRef = useRef(selectedDate);
  useEffect(() => { dateRef.current = selectedDate; }, [selectedDate]);

  const fetchGames = (date, silent = false) => {
    if (!silent) { setGames(null); setError(null); }
    return espnFetch(`${NBA}/scoreboard?dates=${date.replace(/-/g, '')}`)
      .then(d => {
        if (date !== dateRef.current) return;
        setGames(d.events ?? []);
        setLastRefresh(new Date());
      })
      .catch(() => { if (!silent && date === dateRef.current) { setGames([]); setError('Failed to load games.'); } });
  };
  const fetchStandings = () => espnFetch('/apis/v2/sports/basketball/nba/standings')
    .then(d => setStandings(d.children ?? []))
    .catch(() => setStandings([]));

  useEffect(() => { fetchGames(selectedDate); }, [selectedDate]);
  useEffect(() => {
    fetchStandings();
    espnFetch(`${NBA}/teams`)
      .then(d => setTeams(d.sports?.[0]?.leagues?.[0]?.teams ?? []))
      .catch(() => setTeams([]));
  }, []);

  // Live polling: silently refresh the scoreboard every 30s (standings less often).
  useEffect(() => {
    let tick = 0;
    const id = setInterval(() => {
      tick += 1;
      fetchGames(dateRef.current, true);
      if (tick % 10 === 0) fetchStandings();
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const changeDate = (days) => { setSelectedDate(d => shiftDate(d, days)); setMainTab(t => (t === 'home' ? t : 'games')); };
  const refresh = () => { fetchGames(selectedDate); fetchStandings(); };
  const liveCount = (games ?? []).filter(e => gameParts(e).live).length;

  const filteredGames = (games ?? []).filter(e => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const { home, away } = gameParts(e);
    return [home, away].some(c => (c?.team?.displayName ?? '').toLowerCase().includes(q) || (c?.team?.abbreviation ?? '').toLowerCase().includes(q));
  });

  const tabs = [
    ['home', <><Home size={15} /> Home</>],
    ['games', <><Calendar size={15} /> Games</>],
    ['standings', <><BarChart3 size={15} /> Standings</>],
    ['teams', <><Landmark size={15} /> Teams</>],
    ['leaders', <><Trophy size={15} /> Leaders</>],
  ];

  return (
    <div style={S.app}>
      {/* Masthead: brand + controls on top, navigation below. Sticky as one block. */}
      <div className="masthead" style={{ position: 'sticky', top: 0, zIndex: 50, background: BRAND_PANEL, color: '#fff', boxShadow: '0 6px 24px rgba(6,12,26,0.22)' }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 20px' }}>
          <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, padding: '12px 0 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 'inherit', fontWeight: 'inherit', display: 'flex' }}><Wordmark /></h1>
              {liveCount > 0 && <StatusBadge live text={`${liveCount} live`} />}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button className="mast-btn" style={{ padding: 6 }} onClick={() => changeDate(-1)} aria-label="Previous day" title="Previous day"><ChevronLeft size={15} /></button>
              <input type="date" className="mast-date" aria-label="Date" value={selectedDate} onChange={e => e.target.value && setSelectedDate(e.target.value)} />
              <button className="mast-btn" style={{ padding: 6 }} onClick={() => changeDate(1)} aria-label="Next day" title="Next day"><ChevronRight size={15} /></button>
              <button className="mast-btn" onClick={() => { setSelectedDate(localDateStr()); setMainTab(t => (t === 'home' ? t : 'games')); }}><Calendar size={13} /> Today</button>
              <button className="mast-btn primary" onClick={refresh}><RefreshCw size={13} /> Refresh</button>
              {lastRefresh && (
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap', marginLeft: 4 }}>
                  Updated {lastRefresh.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>
          </header>
          <nav className="no-scrollbar" aria-label="Sections" style={{ display: 'flex', gap: 2, overflowX: 'auto' }}>
            {tabs.map(([id, label]) => (
              <button key={id} className="nav-tab" aria-current={mainTab === id ? 'page' : undefined} onClick={() => { setMainTab(id); if (id === 'teams') setSelectedTeam(null); }}>{label}</button>
            ))}
          </nav>
        </div>
      </div>

      <div style={S.body}>
        {mainTab === 'home' && (
          <HomePage standings={standings} games={games} dateStr={selectedDate} leaders={leaders} onGameClick={setOpenedGame} onTeamClick={openTeam} />
        )}
        {mainTab === 'games' && (
          <>
            <div style={S.bodyHeader}>
              <h2 style={S.sectionTitle}>Games <span style={S.titleCaption}>{longDate(selectedDate)}</span></h2>
              <input type="text" placeholder="Search team..." value={search} onChange={e => setSearch(e.target.value)} style={S.input} />
            </div>
            {!games && <p style={S.empty}>Loading games...</p>}
            {error && <p style={{ textAlign: 'center', color: LIVE, padding: 24 }}>{error}</p>}
            {games && !error && filteredGames.length === 0 && <p style={{ ...S.empty, padding: '60px 0' }}>No games scheduled.</p>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 12 }}>
              {filteredGames.map(event => <GameCard key={event.id} event={event} onClick={() => setOpenedGame(event)} />)}
            </div>
          </>
        )}
        {mainTab === 'standings' && <StandingsPage standings={standings} onTeamClick={openTeam} />}
        {mainTab === 'teams' && (selectedTeam
          ? <TeamDetail teamId={selectedTeam} teams={teams} standings={standings} onBack={() => setSelectedTeam(null)} onGameClick={setOpenedGame} onPlayerClick={setSelectedPlayer} />
          : (
            <div>
              <div style={S.bodyHeader}><h2 style={S.sectionTitle}>Teams</h2></div>
              <TeamsGrid teams={teams} standings={standings} onSelect={openTeam} />
            </div>
          ))}
        {mainTab === 'leaders' && <LeadersPage leaders={leaders} />}
        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text4)', margin: '36px 0 6px' }}>Data from ESPN · papanba</p>
      </div>

      {selectedGame && <GameModal event={selectedGame} onClose={() => setOpenedGame(null)} />}
      {selectedPlayer && <PlayerModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />}
    </div>
  );
}
