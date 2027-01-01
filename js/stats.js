// Data parsing and calculations. No page code here, so it also runs in Node.
(function (root) {
  const HEADERS = ['Gameweek', 'Player', 'Overall Rank', 'Total Points', 'Gameweek Rank', 'Gameweek Points'];

  function splitLine(line, sep) {
    const out = [''];
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; }
        else quoted = !quoted;
      } else if (c === sep && !quoted) out.push('');
      else out[out.length - 1] += c;
    }
    return out.map(s => s.trim());
  }

  // Accepts "175 765", "175,765" (quoted) and "175765".
  const toNumber = s => {
    const digits = String(s).replace(/[^\d-]/g, '');
    return digits === '' ? NaN : Number(digits);
  };

  function parseCSV(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.replace(/[,;\s]/g, ''));
    if (!lines.length) throw new Error('the file is empty');
    const sep = lines[0].includes(';') ? ';' : ',';
    const head = splitLine(lines[0], sep).map(h => h.toLowerCase());
    const col = HEADERS.map(h => {
      const i = head.indexOf(h.toLowerCase());
      if (i < 0) throw new Error(`missing column "${h}"`);
      return i;
    });
    return lines.slice(1).map((line, n) => {
      const cells = splitLine(line, sep);
      const [gw, player, rank, total, gwRank, points] = col.map(i => cells[i] ?? '');
      const row = { gw: toNumber(gw), player, rank: toNumber(rank), total: toNumber(total),
                    gwRank: toNumber(gwRank), points: toNumber(points) };
      if (!player || [row.gw, row.rank, row.total, row.gwRank, row.points].some(Number.isNaN))
        throw new Error(`incomplete or invalid row ${n + 2}: ${line}`);
      return row;
    });
  }

  const sum = a => a.reduce((s, x) => s + x, 0);
  const median = a => {
    const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  function seasonStats(rows) {
    const players = {}, weekBest = {}, warnings = [], seen = new Set();
    for (const r of rows) {
      const key = `${r.player}|${r.gw}`;
      if (seen.has(key)) warnings.push(`${r.player} has GW${r.gw} twice`);
      seen.add(key);
      (players[r.player] ||= []).push(r);
      weekBest[r.gw] = Math.max(weekBest[r.gw] ?? -Infinity, r.points);
    }
    const summary = Object.entries(players).map(([name, list]) => {
      list.sort((a, b) => a.gw - b.gw);
      // Transfer hit = points scored minus the actual rise in total points.
      let hits = 0, greenArrows = 0;
      list.forEach((r, i) => {
        const prev = list[i - 1];
        if (i > 0 && prev.gw === r.gw - 1) {
          const hit = prev.total + r.points - r.total;
          if (hit < 0 || hit % 4 !== 0) warnings.push(`${name} GW${r.gw}: total points do not add up (off by ${hit})`);
          else hits += hit;
          if (r.rank < prev.rank) greenArrows++;
        } else if (i > 0) warnings.push(`${name}: gameweek missing before GW${r.gw}`);
      });
      const pts = list.map(r => r.points), avg = sum(pts) / pts.length;
      const last = list[list.length - 1];
      return {
        name, rows: list, total: last.total, rank: last.rank, lastGw: last.gw,
        bestRank: Math.min(...list.map(r => r.rank)),
        best: list.reduce((a, b) => (b.points > a.points ? b : a)),
        worst: list.reduce((a, b) => (b.points < a.points ? b : a)),
        average: avg, median: median(pts),
        spread: Math.sqrt(sum(pts.map(p => (p - avg) ** 2)) / pts.length),
        weekWins: list.filter(r => r.points === weekBest[r.gw]).length,
        greenArrows, hits
      };
    }).sort((a, b) => b.total - a.total);
    return { players: summary, warnings, lastGw: Math.max(...rows.map(r => r.gw)) };
  }

  const api = { parseCSV, seasonStats };
  if (typeof module !== 'undefined') module.exports = api; else root.FPL = api;
})(this);
