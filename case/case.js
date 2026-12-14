/* Public, deterministic teaching case. Uses exactly the engine used by the full report. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  try {
    const v = window.PulseValidation, runs = v.sessions(window.PULSE_COHORT.subjects).filter(q => q.act === 4);
    const rider = runs.find(s => s.id === 'S7' && s.rows.some(r => r[0] === 2484));
    const ref = v.reference(rider.rows, v.defaults);
    const last = rider.rows.findIndex(r => r[0] === 2484);
    const displayed = [last - 2, last - 1, last, last + 1];
    const base = v.report(runs, v.defaults).b;
    const slider = $('threshold');
    const digits = n => String(n).padStart(2, '0');
    const clock = i => digits(Math.floor(i / 30)) + ':' + digits(i * 2 % 60);
    const diff = (n, metric) => {
      const d = n - base[metric];
      if (!d) return 'Same as at 50';
      return (d > 0 ? '+' : '−') + Math.abs(d) + ' vs. 50';
    };
    const name = m => m.kind === 'held' ? 'Held' : m.kind === 'hit' ? 'On time' :
      m.kind === 'false' ? 'Late' : m.run > 3 ? 'Quiet' : m.run + ' of 3';
    const row = (label, cells, css = '') => '<div class="r '+css+'"><span>'+label+'</span>' +
      cells.map((x,j) => '<span class="c'+j+'">'+x+'</span>').join('') + '</div>';
    const render = () => {
      const gate = Number(slider.value), policy = {...v.defaults, gate};
      const {events, marks} = v.calc(rider, policy, 2, ref);
      const totals = v.report(runs, policy).b;
      const late = events.some(e => e.kind === 'false' && e.i === last + 1);
      const cases = displayed.map(i => rider.rows[i]);
      $('value').textContent = gate;
      slider.style.setProperty('--level', (gate - 40) * 5 + '%');
      $('hint').innerHTML = gate === 46 ? 'The first reading passes. Compare false alerts across all riders, or reset to <strong>50</strong>.' : 'Change the cutoff to <strong>46</strong>. Watch the first reading, then check the cost across all riders.';
      $('try').disabled = gate === 46;
      $('reset').disabled = gate === 50;
      $('timeline').innerHTML =
        row('Time', displayed.map(clock), 'time') +
        row('Chest ECG', cases.map(r => r[2].toFixed(1)), 'ecg') +
        row('Watch', cases.map(r => r[5]), 'bpm') +
        row('Quality', cases.map(r => '<b class="' + (r[6] >= gate ? 'pass' : 'stop') + '">' + r[6] + '</b>'), 'quality') +
        row('Count', displayed.map(i => '<b class="'+marks[i].kind+'">' + name(marks[i]) + '</b>'), 'count');
      $('timeline').setAttribute('aria-label', 'Rates in beats per minute. ' + displayed.map(i =>
        clock(i) + ', ECG ' + rider.rows[i][2].toFixed(1) + ', watch ' + rider.rows[i][5] +
        ', quality ' + rider.rows[i][6] + ', ' + name(marks[i]) + '.').join(' '));
      $('decision').textContent = late ? '2 s late' : 'On time';
      $('decision').classList.toggle('good', !late);
      $('explanation').textContent = late ?
        'A score of 46 breaks the run. By 05:32 the ECG is back in range. One miss and one false alert.' :
        'The score of 46 passes. The third reading triggers an alert at 05:30, inside the episode.';
      const score = (title, n, detail, tone = '') =>
        '<div><span>'+title+'</span><strong class="'+tone+'">'+n+'</strong><small>'+detail+'</small></div>';
      const color = k => totals[k] > base[k] ? 'loss' : totals[k] < base[k] ? 'gain' : '';
      $('results').innerHTML = score('Missed episodes', totals.miss, diff(totals.miss, 'miss'), color('miss')) +
        score('False alerts', totals.false, diff(totals.false, 'false'), color('false')) +
        score('Readings shown', totals.coverage.toFixed(1)+'%', totals.kept.toLocaleString('en-US') + ' of 3,424');
      $('live').textContent = 'Minimum ' + gate + '. ' + $('decision').textContent + '. ' +
        totals.miss + ' missed episodes, ' + totals.false + ' false alerts, ' + totals.coverage.toFixed(1) + '% of readings shown.';
    };
    slider.addEventListener('input', render);
    const choose = n => { slider.value = String(n); render(); };
    $('try').addEventListener('click', () => choose(46));
    $('reset').addEventListener('click', () => choose(50));
    render();
    $('experiment').hidden = false;
  } catch (error) {
    $('fail').hidden = false;
    console.error(error);
  }
})();
