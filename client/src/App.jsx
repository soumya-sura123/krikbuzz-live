import { useEffect, useState } from 'react';
import useLiveMatch from './hooks/useLiveMatch.js';
import api, { errorText } from './services/api.js';

export default function App() {
  const { balls, status, recap, drop, chat, board } = useLiveMatch();
  const [tab, setTab] = useState('Live'), [note, setNote] = useState(''), [text, setText] = useState('');
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [leaders, setLeaders] = useState([]), [answer, setAnswer] = useState(''), [signup, setSignup] = useState(false);
  const live = balls[0]?.score;
  useEffect(() => { if (live) try { localStorage.setItem('lastScore', JSON.stringify(live)); } catch {} }, [live]);
  let s = live;
  if (!s) try { s = JSON.parse(localStorage.getItem('lastScore')); } catch {}
  useEffect(() => { if (tab === 'Predict') api.get('matches/demo/leaderboard').then(r => setLeaders(r.data.leaderboard)).catch(e => setNote(errorText(e))); }, [tab, board]);

  const run = async fn => { setNote('Working…'); try { await fn(); } catch (e) { setNote(errorText(e)); } };
  const login = e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.target));
    run(async () => { const { data } = await api.post(`auth/${signup ? 'signup' : 'login'}`, body);
      localStorage.setItem('token', data.token); localStorage.setItem('user', JSON.stringify(data.user)); setUser(data.user); setNote(''); }); };
  const predict = bucket => run(async () => {
    const innings = s.innings, over = s.currentOver + 1;
    const target = balls[0].inningsEnd ? { innings: innings === 1 ? 2 : 1, over: 1 } : over > 20 ? { innings: 2, over: 1 } : { innings, over };
    await api.post('matches/demo/predictions', { ...target, bucket });
    setNote(`Saved ${bucket} runs for over ${target.over}.`);
  });
  const send = e => { e.preventDefault(); run(async () => {
    if (tab === 'Chat') await api.post('matches/demo/chat', { text });
    else setAnswer((await api.post('matches/demo/ask', { question: text })).data.answer);
    setText(''); setNote(''); }); };
  const loginForm = <form onSubmit={login}>
    {signup && <input name="name" aria-label="Name" placeholder="Name" required />}
    <input name="email" type="email" aria-label="Email" placeholder="Email" required />
    <input name="password" type="password" aria-label="Password" placeholder="Password" minLength="6" required />
    <button>{signup ? 'Create account' : 'Log in'}</button>
    <button type="button" className="link" onClick={() => setSignup(!signup)}>{signup ? 'I have an account' : 'Create an account'}</button>
  </form>;
  const input = label => <form onSubmit={send}><input aria-label={label} placeholder={label} value={text} onChange={e => setText(e.target.value)} maxLength={tab === 'Chat' ? 300 : 200} required /><button>Send</button></form>;

  return <main>
    <header><h1>Krikbuzz Live</h1><span role="status" className={status}>{status}</span></header>
    {!s ? <p>Loading the match…</p> : <section className="score" aria-label="Scoreboard">
      <p>{s.battingTeam} v {s.bowlingTeam} (simulated demo)</p>
      <strong>{s.runs}/{s.wickets}</strong> <span>{s.overs} overs</span>
      <p>Run rate {s.runRate}{s.target !== null && `, need ${s.runsNeeded}, required rate ${s.requiredRate ?? 0}`}</p>
      {!live && <p>Offline. Showing the last saved score.</p>}
      <p>{s.striker} on strike, {balls[0]?.bowler} bowling</p>
      <ul className="strip" aria-label="Recent balls">{balls.slice(0, 12).reverse().map(b => <li key={b.seq} className={b.wicket ? 'w' : b.runs >= 4 ? 'big' : ''}>{b.wicket ? 'W' : b.extra || b.runs}</li>)}</ul>
    </section>}
    <nav>{['Live','Predict','Chat','Ask'].map(t => <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setNote(''); setText(''); }}>{t}</button>)}</nav>
    <p aria-live="polite">{note || recap}</p>
    {tab === 'Live' && <><button onClick={drop}>Drop my connection for 10 seconds</button>
      <ol>{balls.map(b => <li key={b.seq}><b>{b.over - 1}.{b.ball}</b> {b.commentary}</li>)}</ol></>}
    {tab === 'Predict' && <>{!user ? loginForm : <><h2>Runs in the next over</h2>{['0-5','6-10','11+'].map(b => <button key={b} disabled={!live} onClick={() => predict(b)}>{b}</button>)}</>}
      <h2>Leaderboard</h2>{leaders.length ? <ol>{leaders.map(l => <li key={l.rank}>{l.rank}. {l.name}: {l.points} points</li>)}</ol> : <p>No scored predictions yet. Make the first one.</p>}</>}
    {tab === 'Chat' && <>{chat.length ? <ul>{chat.map(m => <li key={m._id}><b>{m.name}</b> {m.text}</li>)}</ul> : <p>No messages yet. Say hello.</p>}{user ? input('Message') : loginForm}</>}
    {tab === 'Ask' && <>{input('Ask about this match')}<p>{answer || 'Try "Who is the top scorer?"'}</p></>}
    {user && <button className="link" onClick={() => { localStorage.clear(); setUser(null); }}>Log out {user.name}</button>}
  </main>;
}
