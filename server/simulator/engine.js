export const TEAMS = [
  { name: 'Hyderabad Hawks', players: ['Arjun','Kiran','Rahul','Vikram','Sai','Imran','Nitin','Manoj','Deepak','Farhan','Ravi'] },
  { name: 'Mumbai Mariners', players: ['Rohan','Aditya','Kabir','Yash','Suresh','Zaid','Pranav','Harsh','Tarun','Joseph','Amit'] }
];
const BOWLERS = [6,7,8,9,10];
export const newInnings = (innings = 1, target = null) => ({ innings, target, runs: 0, wickets: 0, legal: 0, striker: 0, non: 1, next: 2, batting: {}, over: 0 });

export function randomOutcome(r = Math.random()) {
  const table = [[.33,0],[.66,1],[.74,2],[.75,3],[.84,4],[.89,6],[.94,'W'],[.97,'wd'],[1,'nb']];
  const v = table.find(([p]) => r <= p)[1];
  return { runs: typeof v === 'number' ? v : v === 'W' ? 0 : 1, wicket: v === 'W', extra: v === 'wd' || v === 'nb' ? v : null };
}

// Mutates the innings and returns the ball. Replaying stored outcomes rebuilds the same state.
export function applyBall(s, o) {
  const bat = TEAMS[s.innings - 1].players, bowl = TEAMS[2 - s.innings].players;
  const over = Math.floor(s.legal / 6) + 1, legal = !o.extra;
  const batter = bat[s.striker], bowler = bowl[BOWLERS[(over - 1) % 5]];
  const p = (s.batting[batter] ||= { runs: 0, balls: 0 });
  s.over = over; s.runs += o.runs;
  if (o.extra !== 'wd') p.balls++;
  if (!o.extra) p.runs += o.runs;
  if (legal) s.legal++;
  if (o.wicket) { s.wickets++; s.striker = s.next++; }
  else if ((o.extra ? o.runs - 1 : o.runs) % 2) [s.striker, s.non] = [s.non, s.striker];
  const overEnd = legal && s.legal % 6 === 0;
  if (overEnd) [s.striker, s.non] = [s.non, s.striker];
  const inningsEnd = s.wickets >= 10 || s.legal >= 120 || (s.target !== null && s.runs >= s.target);
  return { ...o, innings: s.innings, over, ball: (s.legal - (legal ? 1 : 0)) % 6 + 1, batter, bowler, overEnd, inningsEnd };
}

export function scorecard(s) {
  const left = 120 - s.legal;
  return {
    innings: s.innings, battingTeam: TEAMS[s.innings - 1].name, bowlingTeam: TEAMS[2 - s.innings].name,
    runs: s.runs, wickets: s.wickets, overs: `${Math.floor(s.legal / 6)}.${s.legal % 6}`,
    runRate: s.legal ? +(s.runs * 6 / s.legal).toFixed(2) : 0, target: s.target,
    runsNeeded: s.target === null ? null : Math.max(s.target - s.runs, 0),
    requiredRate: s.target !== null && left ? +(Math.max(s.target - s.runs, 0) * 6 / left).toFixed(2) : null,
    striker: TEAMS[s.innings - 1].players[s.striker] ?? null, batting: s.batting, currentOver: s.over
  };
}
const BUCKETS = ['0-5','6-10','11+'];
export const bucketOf = r => r <= 5 ? '0-5' : r <= 10 ? '6-10' : '11+';
export const points = (pick, runs) => { const d = Math.abs(BUCKETS.indexOf(pick) - BUCKETS.indexOf(bucketOf(runs))); return d === 0 ? 10 : d === 1 ? 3 : 0; };
export { BUCKETS };
