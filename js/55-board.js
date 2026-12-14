/* PLAIGROUND · leaderboards
   Default = everyone who has played on THIS device (the shared board is on its way: the Leaderboard says Coming soon until it is switched on).
   Optional = a shared organisation board via a tiny HTTP endpoint (config.leaderboard.endpoint, see README).
   A player can hide their own profile in Settings (settings.showOnBoard, on by default): they leave the board and nothing of theirs is sent to a shared one. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { dateKey, seeded } = FD.u;

  /* hunt, match or prompt: the day's game mode is the same for everyone, so a board that doesn't say (a shared board) is talking about it too */
  const dayKindOf = (day) => { try { const i = FD.daily.info(day); return i && !i.weekend && i.kind ? i.kind : 'hunt'; } catch (e) { return 'hunt'; } };

  /* the longest streak is still going when the streak the player has now is that long (null when it is not known, as on a shared board that does not send it) */
  const streakOn = (now, max) => (now == null ? null : now > 0 && now >= max);

  function localPlayers(today) {
    const me = FD.store.profile().id;
    return FD.store.profiles().map((p) => {
      const t = p.daily.results[today], s = FD.scoring.summary(p, FD.lib), tot = FD.scoring.totals(p);
      return {
        id: p.id, sample: false, you: p.id === me, name: p.name, fullName: (p.account && p.account.name) || p.name, color: p.color, played: tot.puzzles,
        maxStreak: p.daily.max, streakOn: streakOn(FD.store.dailyStreak(p), p.daily.max), bestScore: p.stats.bestScore, totalScore: FD.scoring.totalScore(p),
        xp: p.xp, collected: s.collected, collectedTotal: s.collectedTotal, mastered: FD.scoring.masteredCount(p, FD.lib), achievements: s.achievements, achievementsTotal: s.achievementsTotal,
        today: t ? { score: t.score, hints: t.hints, timeMs: t.timeMs, won: t.won, kind: t.kind || 'hunt' } : null
      };
    });
  }

  function rank(players) {
    const byDaily = players.filter((p) => p.today).sort((a, b) => b.today.score - a.today.score || (a.today.timeMs || 0) - (b.today.timeMs || 0));
    return {
      daily: byDaily,
      streak: players.filter((p) => p.maxStreak > 0).sort((a, b) => b.maxStreak - a.maxStreak || b.totalScore - a.totalScore),
      score: players.filter((p) => p.totalScore > 0).sort((a, b) => b.totalScore - a.totalScore),

      mastery: players.filter((p) => p.mastered > 0).sort((a, b) => b.mastered - a.mastered || b.collected - a.collected),
      players
    };
  }
  const hidden = () => FD.store.settings().showOnBoard === false;
  function local() {
    const today = dateKey();
    const players = localPlayers(today).filter((p) => !(p.you && hidden()));
    return rank(players);
  }

  /* ---------- optional shared board ---------- */
  const lb = () => FD.config.leaderboard || {};
  const remoteEnabled = () => !!lb().endpoint;

  async function fetchRemote() {
    const u = new URL(lb().endpoint, location.href);
    u.searchParams.set('date', dateKey());
    const r = await fetch(u.toString(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const me = FD.store.profile().id;
    const BRAND = ['blue', 'red', 'purple', 'orange', 'green', 'pink', 'yellow', 'navy'];
    const int = (v, max) => Math.min(max, Math.max(0, Math.round(+v || 0)));
    const dayKind = dayKindOf(dateKey());
    const players = (Array.isArray(j.players) ? j.players : []).filter((p) => p && typeof p === 'object').slice(0, 500).filter((p) => !(hidden() && String(p.playerId || '') === me)).map((p) => ({
      id: String(p.playerId || p.name || ''), sample: false, you: String(p.playerId || '') === me, name: String(p.name || 'Player').slice(0, 24), fullName: String(p.fullName || p.name || 'Player').slice(0, 60), color: BRAND.includes(p.color) ? p.color : 'blue',
      played: +p.played || 0, maxStreak: +p.maxStreak || 0, streakOn: streakOn(p.streak == null ? null : Math.max(0, Math.round(+p.streak) || 0), +p.maxStreak || 0), bestScore: +p.bestScore || 0, totalScore: +p.totalScore || 0,
      xp: int(p.xp, 1e7), collected: int(p.collected, 1000), collectedTotal: FD.lib.features.length, mastered: int(p.mastered, 1000), achievements: int(p.achievements, 200), achievementsTotal: FD.badges.all(FD.lib).length,
      today: p.today ? { score: +p.today.score || 0, hints: +p.today.hints || 0, timeMs: +p.today.timeMs || 0, won: p.today.won !== false, kind: dayKind } : null
    }));
    return rank(players);
  }

  /* fire-and-forget: never block or break gameplay if the endpoint is down */
  function submit(r, out) {
    if (!remoteEnabled() || r.mode !== 'daily' || hidden()) return;
    const p = FD.store.profile(), sm = FD.scoring.summary(p, FD.lib), tot = FD.scoring.totals(p);
    const body = {
      date: r.dateKey, playerId: p.id, name: p.name, fullName: (p.account && p.account.name) || p.name, color: p.color,
      today: { score: out.breakdown ? out.breakdown.total : 0, hints: r.hintsUsed, timeMs: r.timeMs, won: !!r.won },
      maxStreak: p.daily.max, streak: FD.store.dailyStreak(p), totalScore: FD.scoring.totalScore(p), bestScore: p.stats.bestScore, played: tot.puzzles,
      xp: p.xp, collected: sm.collected, mastered: FD.scoring.masteredCount(p, FD.lib), achievements: sm.achievements
    };
    try { fetch(lb().endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) { /* ignore */ }
  }

  /* the player's own entry (it is not on the board while they have hidden themselves from it, but their profile still shows it) */
  const me = () => localPlayers(dateKey()).find((p) => p.you) || null;
  FD.board = { local, me, fetchRemote, remoteEnabled, submit, hidden, rank };
})();
