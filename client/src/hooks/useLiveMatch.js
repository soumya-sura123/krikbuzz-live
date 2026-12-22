import { useEffect, useRef, useState } from 'react';
import api from '../services/api.js';

export default function useLiveMatch() {
  const [balls, setBalls] = useState([]), [status, setStatus] = useState('Connecting'), [recap, setRecap] = useState('');
  const [chat, setChat] = useState([]), [board, setBoard] = useState(0);
  const last = useRef(null), socket = useRef(null), pause = useRef(0);
  useEffect(() => {
    let timer, stopped = false;
    async function connect() {
      try {
        if (last.current === null) last.current = Math.max((await api.get('matches/demo')).data.lastSeq - 30, 0);
        api.get('matches/demo/chat').then(r => setChat(r.data.messages)).catch(() => {});
      } catch { if (!stopped) timer = setTimeout(connect, 2000); return; }
      if (stopped) return;
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?matchId=demo&since=${last.current}`);
      socket.current = ws;
      ws.onopen = () => setStatus('Live');
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'chat') setChat(c => [...c, m.message].slice(-50));
        if (m.type === 'leaderboard') setBoard(n => n + 1);
        if (m.type === 'commentary') setBalls(b => b.map(x => x.seq === m.seq ? { ...x, commentary: m.commentary } : x));
        if (m.type === 'ball' && m.seq > last.current) { last.current = m.seq; setBalls(b => [m, ...b].slice(0, 120)); }
      };
      ws.onclose = () => { if (stopped) return; setStatus('Reconnecting'); timer = setTimeout(connect, pause.current || 1500); pause.current = 0; };
    }
    connect();
    return () => { stopped = true; clearTimeout(timer); socket.current?.close(); };
  }, []);
  // Demo button: go offline for 10 seconds, then report what was missed.
  async function drop() {
    const since = last.current;
    pause.current = 10000; socket.current?.close(); setRecap('');
    setTimeout(async () => {
      const { data } = await api.get(`matches/demo/balls?since=${since}`);
      const runs = data.balls.reduce((n, b) => n + b.runs, 0), out = data.balls.filter(b => b.wicket).length;
      setRecap(`While you were away: ${data.balls.length} balls, ${runs} runs, ${out} wickets.`);
    }, 10500);
  }
  return { balls, status, recap, drop, chat, board };
}
