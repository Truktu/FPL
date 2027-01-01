(async function () {
  const COLORS = ['#2a78d6', '#eb6834', '#1baa7a', '#eda100', '#8b5cf6', '#e87ba4', '#e34948', '#008300'];
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const num = n => Math.round(n).toLocaleString('en-GB');
  const message = text => $('messages').insertAdjacentHTML('beforeend', `<div class="warn">${esc(text)}</div>`);

  const colors = {};
  const color = name => colors[name] ||= COLORS[Object.keys(colors).length % COLORS.length];
  const tag = name => `<span class="dot" style="background:${color(name)}"></span>${esc(name)}`;

  const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const section = (title, body, note) =>
    `<section><h2>${title}</h2>${body}${note ? `<p class="note">${note}</p>` : ''}</section>`;

  // series: [{ name, color, points: [[gameweek, value], ...] }]
  function chart(series, { log = false, invert = false, format = num } = {}) {
    const W = 900, H = 320, L = 62, R = 12, T = 10, B = 28;
    const all = series.flatMap(s => s.points);
    const t = v => (log ? Math.log10(v) : v);
    let lo = Math.min(...all.map(p => t(p[1]))), hi = Math.max(...all.map(p => t(p[1])));
    if (lo === hi) { lo -= 1; hi += 1; }
    const maxX = Math.max(2, ...all.map(p => p[0]));
    const x = g => L + (g - 1) / (maxX - 1) * (W - L - R);
    const y = v => { const f = (t(v) - lo) / (hi - lo); return T + (invert ? f : 1 - f) * (H - T - B); };
    let svg = '';
    for (let i = 0; i <= 4; i++) {
      const raw = lo + (hi - lo) * i / 4, v = log ? 10 ** raw : raw;
      svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>
        <text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${format(v)}</text>`;
    }
    for (let g = 1; g <= maxX; g++)
      if (g === 1 || g % 5 === 0) svg += `<text x="${x(g)}" y="${H - 8}" text-anchor="middle">GW${g}</text>`;
    for (const s of series) {
      svg += `<polyline fill="none" stroke="${s.color}" stroke-width="2" points="${s.points.map(p => `${x(p[0])},${y(p[1])}`).join(' ')}"/>`;
      svg += s.points.map(p => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" fill="${s.color}"><title>${esc(s.name)}, GW${p[0]}: ${num(p[1])}</title></circle>`).join('');
    }
    const legend = series.map(s => `<span><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</span>`).join('');
    return `<div class="legend">${legend}</div><div class="scroll"><svg viewBox="0 0 ${W} ${H}" role="img">${svg}</svg></div>`;
  }

  const lines = (players, value) => players.map(p => ({ name: p.name, color: color(p.name), points: p.rows.map(r => [r.gw, value(r)]) }));
  const compact = v => Intl.NumberFormat('en', { notation: 'compact' }).format(v);

  function renderSeason(season) {
    const { players, lastGw } = season.stats;
    const leader = {};
    players.forEach(p => p.rows.forEach(r => leader[r.gw] = Math.max(leader[r.gw] || 0, r.total)));

    let html = section(`Standings after GW${lastGw}`, table(
      ['Manager', 'Points', 'Behind', 'Overall rank', 'Best rank'],
      players.map(p => [tag(p.name), num(p.total), num(players[0].total - p.total), num(p.rank), num(p.bestRank)])));

    html += section('Gameweek performance', table(
      ['Manager', 'Average', 'Median', 'Best', 'Worst', 'Spread', 'Weeks won', 'Green arrows', 'Hit points'],
      players.map(p => [tag(p.name), p.average.toFixed(1), p.median,
        `${p.best.points} (GW${p.best.gw})`, `${p.worst.points} (GW${p.worst.gw})`,
        p.spread.toFixed(1), p.weekWins, p.greenArrows, p.hits])),
      'Spread is the standard deviation of gameweek points: lower means steadier. A shared top score counts as a win for each. Hit points are worked out from the change in total points.');

    html += section('Points behind the group leader', chart(lines(players, r => leader[r.gw] - r.total), { invert: true }));
    html += section('Overall rank', chart(lines(players, r => r.rank), { log: true, invert: true, format: compact }), 'Higher on the chart is better (logarithmic scale).');
    html += section('Gameweek points', chart(lines(players, r => r.points)));

    const weeks = [...new Set(players.flatMap(p => p.rows.map(r => r.gw)))].sort((a, b) => b - a);
    html += section('Every gameweek', table(['Gameweek', ...players.map(p => tag(p.name))],
      weeks.map(g => {
        const found = players.map(p => p.rows.find(r => r.gw === g));
        const best = Math.max(...found.filter(Boolean).map(r => r.points));
        return [`GW${g}`, ...found.map(r => !r ? '–' : r.points === best ? `<strong>${r.points}</strong>` : r.points)];
      })));
    return html;
  }

  function renderHistory(seasons, current) {
    if (seasons.length < 2) return '';
    const gw = current.stats.lastGw;
    const names = current.stats.players.map(p => p.name);
    const rows = names.flatMap(name => seasons.map(s => {
      const p = s.stats.players.find(q => q.name === name);
      const then = p && p.rows.find(r => r.gw === gw);
      return then ? [tag(name), esc(s.label), num(then.total), num(then.rank), num(p.total), p.lastGw] : null;
    })).filter(Boolean);
    return section(`Season comparison at GW${gw}`,
      table(['Manager', 'Season', `Points at GW${gw}`, `Rank at GW${gw}`, 'Latest points', 'Latest GW'], rows),
      'Compares every season at the same stage as the one selected above.');
  }

  try {
    const load = async path => {
      const res = await fetch(path, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      return res.text();
    };
    const list = JSON.parse(await load('data/seasons.json'));
    const seasons = [];
    for (const item of list) {
      try {
        seasons.push({ ...item, stats: FPL.seasonStats(FPL.parseCSV(await load(`data/${item.file}`))) });
      } catch (e) { message(`Could not load ${item.label}: ${e.message}`); }
    }
    if (!seasons.length) throw new Error('No season could be loaded.');
    seasons.sort((a, b) => b.label.localeCompare(a.label));
    // Assign colours once so each manager keeps theirs in every season.
    seasons.flatMap(s => s.stats.players.map(p => p.name)).sort().forEach(color);

    const select = $('season');
    select.innerHTML = seasons.map((s, i) => `<option value="${i}">${esc(s.label)}</option>`).join('');
    const show = () => {
      const s = seasons[select.value];
      $('messages').querySelectorAll('.data').forEach(e => e.remove());
      s.stats.warnings.forEach(w => $('messages').insertAdjacentHTML('beforeend', `<div class="warn data">Check the data: ${esc(w)}</div>`));
      $('content').innerHTML = renderSeason(s) + renderHistory(seasons, s);
    };
    select.addEventListener('change', show);
    show();
  } catch (e) {
    $('content').textContent = '';
    message(`${e.message} If you opened index.html directly from disk, run a local server instead (see README).`);
  }
})();
