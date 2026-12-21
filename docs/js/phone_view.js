/* Drumsheet's phone editor (the "new view").
   index.html uses it on phones (see the bridge in js/phone_view_bridge.js); lab-phone.html shows it on its own.
   benPhoneView(root, host): builds the view inside root. Without a host it is the stand-alone lab page with its
   own player; with a host (the main page) the groove, the player, undo and everything else belong to the main page. */
(function () {
  'use strict';
  function template(embed) {
    if (embed) return [
    '<div class="sheet-wrap" id="pv-sheetWrap">',
    '  <div class="sheet-bar">',
    '    <input class="title" id="pv-title" type="text" placeholder="Groove title" aria-label="Title of the groove" maxlength="60" enterkeyhint="done" title="Tap a bar in the sheet to edit it · hold it to move it">',
    '    <span class="pages" id="pv-pages"></span>',
    '    <button class="btn" id="pv-follow" type="button" title="While playing, the editor and the sheet move along">Follow</button>',
    '    <button class="btn" id="pv-sheetMode" type="button">All</button>',
    '    <button class="btn" id="pv-fullBtn" type="button" aria-label="Sheet full screen">&#x2922; Full</button>',
    '    <button class="btn fsbtn land-only" type="button" aria-label="Full screen" title="Full screen (hides the browser bars)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>',
    '  </div>',
    '  <div class="sheet" id="pv-sheet"></div>',
    '</div>',
    '<div class="editor" id="pv-editor"></div>',
    '<div class="full" id="pv-full">',
    '  <div class="bar"><b>Sheet</b><span style="flex:1"></span>',
    '    <button class="playbtn" id="pv-play2" type="button" aria-label="Play" style="width:34px;height:34px">&#9654;</button>',
    '    <button class="btn" id="pv-fullClose" type="button">Close</button></div>',
    '  <div class="sheet" id="pv-fullSheet"></div>',
    '</div>',
    '<div class="ghost" id="pv-ghost"></div>',
    '<div class="toast" id="pv-toast" role="status"><span></span><button type="button"></button></div>',
    '',
    '<div class="panel-bg" id="pv-panelBg"></div>',
    '<div class="panel" id="pv-panel" role="dialog" aria-label="Views">',
    '  <h3>Editor view</h3>',
    '  <p>How the editor moves on this phone. Your choices are remembered here.</p>',
    '  <div class="opt"><div class="t">Moving through a bar</div>',
    '    <div class="seg-ctl" data-opt="beats"><button data-v="snap2">2 beats at a time</button><button data-v="snap1">Per beat</button><button data-v="free">Free</button></div>',
    '    <small>Swipe sideways in the grid. "2 beats" and "Per beat" click into place; "Free" glides through the whole bar.</small></div>',
    '  <div class="opt"><div class="t">Moving between bars</div>',
    '    <div class="seg-ctl" data-opt="bars"><button data-v="vertical">Up / down</button><button data-v="horizontal">One long strip</button></div>',
    '    <small>Up / down: bars below each other, scroll the page. One long strip: keep swiping sideways from bar to bar.</small></div>',
    '  <div class="opt"><div class="t">Sheet music</div>',
    '    <div class="seg-ctl" data-opt="sheet"><button data-v="lock1">1 bar</button><button data-v="lock2">2 bars</button><button data-v="all">All</button></div>',
    '    <small>"1 bar" and "2 bars" go page by page, "All" scrolls freely. The sheet grows into any room the editor leaves. "Full" shows the whole groove on the whole screen. Hold a bar in the sheet to move it.</small></div>',
    '  <div class="opt"><div class="t">Phone on its side</div>',
    '    <div class="seg-ctl" data-opt="land"><button data-v="both">Sheet + editor</button><button data-v="editor">Editor only</button></div>',
    '    <small>Sheet + editor: the sheet always shows; on a short screen the rows get smaller and the bottom buttons move into the menu. The &#x26F6; button (Android) hides the browser bars for more room.</small></div>',
    '  <div class="opt"><div class="t">Drag to reorder bars in the editor (up / down view)</div>',
    '    <div class="seg-ctl" data-opt="reorder"><button data-v="off">Off</button><button data-v="on">On</button></div>',
    '    <small>On: hold the &#8801; handle of a bar and drag it up or down.</small></div>',
    '  <div class="opt"><div class="t">Editor on this phone</div>',
    '    <div class="seg-ctl" data-opt="editor"><button data-v="new">This new editor</button><button data-v="classic">Classic editor</button></div>',
    '    <small>Classic: the editor of the computer version, bar by bar. Switch back here or in the menu.</small></div>',
    '  <button class="btn primary" id="pv-panelClose" type="button" style="width:100%;justify-content:center;height:42px">Done</button>',
    '</div>',
    ].join('\n');
    return [
    '<div class="top">',
    '  <b>Drum<span>sheet</span></b><span class="tag">lab · phone views</span>',
    '  <span class="grow"></span>',
    '  <button class="btn fsbtn" type="button" aria-label="Full screen" title="Full screen (hides the browser bars)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>',
    '  <button class="btn primary viewsBtn" type="button">Views</button>',
    '</div>',
    '<div class="transport">',
    '  <button class="playbtn" id="pv-play" type="button" aria-label="Play">&#9654;</button>',
    '  <span class="bpm"><button type="button" id="pv-slower" aria-label="Slower">&minus;</button><b id="pv-bpm">90</b><button type="button" id="pv-faster" aria-label="Faster">+</button> BPM</span>',
    '  <button class="btn on" id="pv-follow" type="button" title="While playing, the editor and the sheet move along">Follow</button>',
    '  <span class="tmid" id="pv-transportMid"></span>',
    '  <span class="where" id="pv-where">Bar 1</span>',
    '  <button class="btn fsbtn land-only" type="button" aria-label="Full screen" title="Full screen (hides the browser bars)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>',
    '  <button class="btn primary viewsBtn land-only" type="button">Views</button>',
    '</div>',
    '<div class="sheet-wrap" id="pv-sheetWrap">',
    '  <div class="sheet-bar">',
    '    <input class="title" id="pv-title" type="text" placeholder="Groove title" aria-label="Title of the groove" maxlength="60" enterkeyhint="done" title="Tap a bar in the sheet to edit it · hold it to move it">',
    '    <span class="pages" id="pv-pages"></span>',
    '    <button class="btn" id="pv-sheetMode" type="button">All</button>',
    '    <button class="btn" id="pv-fullBtn" type="button" aria-label="Sheet full screen">&#x2922; Full</button>',
    '  </div>',
    '  <div class="sheet" id="pv-sheet"></div>',
    '</div>',
    '<div class="editor" id="pv-editor"></div>',
    '<div class="actions" id="pv-actions">',
    '  <button type="button" id="pv-dlBtn"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/></svg>DOWNLOAD</button>',
    '  <button type="button" id="pv-printBtn"><svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/></svg>PRINT</button>',
    '  <button type="button" id="pv-shareBtn"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>SHARE</button>',
    '  <span class="sep"></span>',
    '  <button type="button" id="pv-clearBtn" class="danger"><svg viewBox="0 0 24 24"><path d="M3 21h18M8 17l-4-4L14 3l7 7-6 6M8 17h6"/></svg><span>CLEAR ALL</span></button>',
    '</div>',
    '<div class="full" id="pv-full">',
    '  <div class="bar"><b>Sheet</b><span style="flex:1"></span>',
    '    <button class="playbtn" id="pv-play2" type="button" aria-label="Play" style="width:34px;height:34px">&#9654;</button>',
    '    <button class="btn" id="pv-fullClose" type="button">Close</button></div>',
    '  <div class="sheet" id="pv-fullSheet"></div>',
    '</div>',
    '<div class="ghost" id="pv-ghost"></div>',
    '<div class="toast" id="pv-toast" role="status"><span></span><button type="button"></button></div>',
    '',
    '<div class="panel-bg" id="pv-panelBg"></div>',
    '<div class="panel" id="pv-panel" role="dialog" aria-label="Views">',
    '  <h3>Try a view</h3>',
    '  <p>A test page: nothing here touches the real editor. Your choices are remembered on this phone.</p>',
    '  <div class="opt"><div class="t">Moving through a bar</div>',
    '    <div class="seg-ctl" data-opt="beats"><button data-v="snap2">2 beats at a time</button><button data-v="snap1">Per beat</button><button data-v="free">Free</button></div>',
    '    <small>Swipe sideways in the grid. "2 beats" and "Per beat" click into place; "Free" glides through the whole bar.</small></div>',
    '  <div class="opt"><div class="t">Moving between bars</div>',
    '    <div class="seg-ctl" data-opt="bars"><button data-v="vertical">Up / down</button><button data-v="horizontal">One long strip</button></div>',
    '    <small>Up / down: bars below each other, scroll the page. One long strip: keep swiping sideways from bar to bar.</small></div>',
    '  <div class="opt"><div class="t">Sheet music</div>',
    '    <div class="seg-ctl" data-opt="sheet"><button data-v="lock1">1 bar</button><button data-v="lock2">2 bars</button><button data-v="all">All</button></div>',
    '    <small>"1 bar" and "2 bars" go page by page, "All" scrolls freely. The sheet grows into any room the editor leaves. "Full" shows the whole groove on the whole screen. Hold a bar in the sheet to move it.</small></div>',
    '  <div class="opt"><div class="t">Phone on its side</div>',
    '    <div class="seg-ctl" data-opt="land"><button data-v="both">Sheet + editor</button><button data-v="editor">Editor only</button></div>',
    '    <small>Sheet + editor: the sheet always shows; on a short screen the rows get smaller and the bottom buttons move into the menu. The &#x26F6; button (Android) hides the browser bars for more room.</small></div>',
    '  <div class="opt"><div class="t">Drag to reorder bars in the editor (up / down view)</div>',
    '    <div class="seg-ctl" data-opt="reorder"><button data-v="off">Off</button><button data-v="on">On</button></div>',
    '    <small>On: hold the &#8801; handle of a bar and drag it up or down.</small></div>',
    '  <button class="btn primary" id="pv-panelClose" type="button" style="width:100%;justify-content:center;height:42px">Done</button>',
    '</div>',
    ].join('\n');
  }

  window.benPhoneView = function (root, HOST) {
    root.classList.add('pv', HOST ? 'pv-embed' : 'pv-lab');
    root.innerHTML = template(!!HOST);
    // rows top to bottom, like the real editor; 'grp' rows show with their button (or when they hold notes)
    var ROWS = [
      { k: 'sk', name: 'Sticking', grp: 'stick' },
      { k: 'cr', name: 'Crash', grp: 'crash' },
      { k: 'rd', name: 'Ride', grp: 'ride' },
      { k: 'hh', name: 'Hi-hat' },
      { k: 't1', name: 'Tom 1', grp: 't1' },
      { k: 't2', name: 'Tom 2', grp: 't2' },
      { k: 'sn', name: 'Snare' },
      { k: 't3', name: 'Tom 3', grp: 't3' },
      { k: 't4', name: 'Tom 4', grp: 't4' },
      { k: 'kk', name: 'Kick' },
      { k: 'k2', name: 'Kick L', grp: 'kick2' },
      { k: 'hf', name: 'HH foot', grp: 'foot' },
    ];
    var KEYS = ROWS.map(function (r) { return r.k; });
    // every note state of the real editor: [name, letter in the link, mark on the pad]
    var STATES = {
      hh: [null, ['Hi-hat', 'x', ''], ['Hi-hat open', 'o', 'o'], ['Hi-hat accent', 'X', '>'], ['Cowbell', 'm', 'cb'], ['Click', 'n', '•'], ['Click accent', 'N', '•>'], ['Hi-hat closed', '+', '+']],
      cr: [null, ['Crash', 'c', ''], ['Crash 2', 'C', '2'], ['Stacker / china', 's', 'st']],
      rd: [null, ['Ride', 'r', ''], ['Ride bell', 'b', 'bell']],
      sn: [null, ['Snare', 'o', ''], ['Snare accent', 'O', '>'], ['Ghost note', 'g', '( )'], ['Cross stick', 'x', 'x'], ['Buzz stroke', 'b', 'z'], ['Flam', 'f', 'fl'], ['Drag', 'd', 'dr'], ['Rim click', 'r', 'rim']],
      kk: [null, ['Kick', 'o', '']],
      // the left kick (K2= in a link) and the hi-hat foot have rows of their own; in a link the hi-hat foot is still
      // part of K= (x, or X with a kick)
      k2: [null, ['Kick L', 'o', '']],
      hf: [null, ['Hi-hat foot', 'x', '']],
      t1: [null, ['Tom 1', 'o', '']], t2: [null, ['Tom 2', 'o', '']], t3: [null, ['Tom 3', 'o', '']], t4: [null, ['Tom 4', 'o', '']],
      sk: [null, ['Right', 'R', 'R'], ['Left', 'L', 'L'], ['R/L (both)', 'B', 'R/L'], ['Count', 'c', 'c']],
    };
    function mark(k, v) { return v && STATES[k][v] ? STATES[k][v][2] : ''; }
    function stateClass(k, v) { return k === 'sn' && v === 3 ? ' gnote' : k === 'hf' && v ? ' foot' : k === 'sk' && v === 2 ? ' left' : ''; }
    // Grid levels, named like the real editor ('4' quarters ... '32' 32nds, '8t' triplets, '16t' sextuplets)
    var LEVELS = ['4', '8', '16', '32', '8t', '16t'];
    var LEVEL_NAME = { 4: 'Quarters', 8: '8ths', 16: '16ths', 32: '32nds', '8t': 'Triplets', '16t': 'Sextuplets' };
    var METERS = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [3, 8], [5, 8], [6, 8], [7, 8], [9, 8], [12, 8]];

    // Notes sit on a fine grid of 24 places per quarter note (room for 32nds, triplets and sextuplets).
    // A bar has its own time signature (bar.ts) and every beat its own grid (bar.dv[beat] = cells in
    // that beat). In x/8 a beat is an eighth note.
    var RES = 24;
    var lvl = '16'; // the grid for new bars (and the whole-groove selector)
    function U(b) { return (RES * 4) / b.ts[1]; } // places per beat
    function nBeats(b) { return b.ts[0]; }
    function barLen(b) { return nBeats(b) * U(b); }
    function dFor(level, bottom) {
      if (level === '8t' || level === '16t') return bottom === 4 ? (level === '8t' ? 3 : 6) : null;
      return Math.max(1, +level / bottom);
    }
    function levelOf(d, bottom) { return bottom === 4 && d === 3 ? '8t' : bottom === 4 && d === 6 ? '16t' : String(d * bottom); }
    function cellsOf(b, bt) { var u = U(b), st = u / b.dv[bt], out = []; for (var j = 0; j < b.dv[bt]; j++) out.push(bt * u + j * st); return out; }
    function pat(s) { var out = new Array(RES * 4).fill(0); s.split('').forEach(function (c, i) { if (c === 'x') out[i * 6] = 1; }); return out; }
    function emptyBar(ts) {
      ts = ts || [4, 4];
      var d = dFor(lvl, ts[1]) || dFor('16', ts[1]);
      var b = { ts: ts.slice(), dv: [] };
      for (var i = 0; i < ts[0]; i++) b.dv.push(d);
      KEYS.forEach(function (k) { b[k] = new Array(barLen(b)).fill(0); });
      return b;
    }
    function mk(hh, sn, kk, extra) {
      var b = emptyBar();
      b.hh = pat(hh); b.sn = pat(sn); b.kk = pat(kk);
      Object.keys(extra || {}).forEach(function (k) { b[k] = pat(extra[k]); });
      return b;
    }
    var bars = [
      mk('x-x-x-x-x-x-x-x-', '----x-------x---', 'x-------x-x-----'),
      mk('x-x-x-x-x-x-x-x-', '----x-------x---', 'x-----x-x-------'),
      mk('xxxxxxxxxxxxxxxx', '----x--x-x--x---', 'x-x-------x-----'),
      mk('x-x-x-x-x-x-----', '----x-------x---', 'x-------x-------'),
    ];
    // extra rows start closed: simple editing first, open them when you want them
    // every row opens on its own (each tom, the crash, the ride); the Instruments menu groups toms and cymbals
    var showGrp = { t1: false, t2: false, t3: false, t4: false, crash: false, ride: false, stick: false, kick2: false, foot: false };
    var GRP = {
      toms: { name: 'Toms', hint: 'all four, or only the ones you use', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>' },
      cym: { name: 'Cymbals', hint: 'crash and ride, or one of them', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>' },
      kick2: { name: 'Kick L', hint: 'second bass drum, left foot' },
      foot: { name: 'HH foot', hint: 'hi-hat played with the foot' },
      stick: { name: 'Stickings', hint: 'R / L under the notes', icon: '<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v6m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4.5 14a1.6 1.6 0 0 1 2.6-1.8L8 13"/></svg>' },
    };

    // ----- options (default: the view you liked: one long strip, free glide, whole sheet) -----
    var opts = { beats: 'free', bars: 'horizontal', sheet: 'all', reorder: 'off', land: 'both' };
    try { Object.assign(opts, JSON.parse(localStorage.getItem('benLabPhone2') || '{}')); } catch (e) { /* ignore */ }
    function saveOpts() { try { localStorage.setItem('benLabPhone2', JSON.stringify(opts)); } catch (e) { /* ignore */ } }

    var $ = function (id) { return document.getElementById('pv-' + id); };
    var landMQ = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
    var editor = $('editor'), sheet = $('sheet');
    var cur = { bar: 0, step: -1 };
    var selBar = 0;
    var follow = true, followPaused = false;

    var GRP_ORDER = ['toms', 'cym', 'stick', 'kick2', 'foot'];
    var GRP_MEMBERS = { toms: ['t1', 't2', 't3', 't4'], cym: ['crash', 'ride'] };
    var ROW_SHORT = { t1: 'Tom 1', t2: 'Tom 2', t3: 'Tom 3', t4: 'Tom 4', crash: 'Crash', ride: 'Ride' };
    function members(g) { return GRP_MEMBERS[g] || [g]; }
    function hasGrp(g) { return bars.some(function (b) { return ROWS.some(function (r) { return r.grp === g && b[r.k].some(Boolean); }); }); }
    function visibleRows() { return ROWS.filter(function (r) { return !r.grp || showGrp[r.grp]; }); }

    // ----- sizes: upright, two beats fill most of the width, so the next beat peeks in at the edge;
    // on its side, a whole bar of four beats fits across -----
    function layoutVars() {
      var w = editor.clientWidth - 16 - 54;
      var beatW = landMQ.matches ? (w - 4 * 10) / 4 : (w * 0.86) / 2;
      beatPx = beatW;
      visPx = w - 6;
      root.style.setProperty('--cell', cellFor(4) + 'px');
    }
    // row heights: what the editor gets at least (so it never shrinks for the sheet), at most and at the very least
    // upright, a row is at most its (square) pad plus a small gap, so the notes are never pulled apart vertically
    function rowSizes() {
      if (landMQ.matches) return { nat: 32, max: 36, min: 17 };
      layoutVars();
      var pad = Math.min(40, (parseFloat(root.style.getPropertyValue('--cell')) || 52) - 6);
      var max = Math.min(52, pad + 14);
      return { nat: Math.min(40, max), max: max, min: 21 };
    }

    var beatPx = 140, visPx = 320;
    // two beats on the screen; a beat that would not fit with comfortable cells (sextuplets, 32nds)
    // gets the whole width of the strip when the phone is upright
    function cellFor(d) {
      var c = Math.floor((beatPx - 10) / d) - 2;
      if (c >= 30) return Math.min(52, c);
      if (window.innerHeight > window.innerWidth) return Math.max(24, Math.min(52, Math.floor((visPx - 10) / d) - 2));
      return 30;
    }

    // ----- counting: 1 e & a, 1 & a, 1 la li & la li -----
    var WORDS = { 8: ['·', 'e', '·', '&', '·', 'a', '·'], 1: [], 2: ['&'], 3: ['&', 'a'], 4: ['e', '&', 'a'], 6: ['la', 'li', '&', 'la', 'li'] };
    function beatsHTML(b, bi, rows) {
      var h = '<div class="beats">';
      for (var bt = 0; bt < nBeats(b); bt++) {
        var snap = opts.beats === 'snap1' || (opts.beats === 'snap2' && bt % 2 === 0);
        var d = b.dv[bt], odd = d !== dFor(lvl, b.ts[1]);
        h += '<div class="beat' + (snap ? ' snap' : '') + (odd ? ' odd' : '') + '" style="--cell:' + cellFor(d) + 'px">';
        cellsOf(b, bt).forEach(function (s, k) {
          h += '<div class="step" data-bar="' + bi + '" data-s="' + s + '">' + (k ? '<div class="c">' + WORDS[d][k - 1] + '</div>' :
            '<button type="button" class="c b bnum" data-bar="' + bi + '" data-bt="' + bt + '" title="Grid for this beat">' + (bt + 1) + '</button>');
          rows.forEach(function (r) {
            var v = b[r.k][s];
            h += '<div class="p ' + r.k + (v ? ' on' : '') + stateClass(r.k, v) + '" data-r="' + r.k + '"><i>' + mark(r.k, v) + '</i></div>';
          });
          h += '</div>';
        });
        h += '</div>';
      }
      return h + '</div>';
    }
    function tsBtn(b, bi) {
      return '<button type="button" class="tsbtn" data-bar="' + bi + '" title="Time signature of this bar">' + b.ts[0] + '/' + b.ts[1] + '</button>' +
        '<button type="button" class="barmenu" data-bar="' + bi + '" aria-label="Bar ' + (bi + 1) + ' menu" title="Duplicate, insert, clear, delete">&#8943;</button>';
    }
    function labelsHTML(withHdr, rows) {
      return '<div class="labels">' + (withHdr ? '<div class="hdr"></div>' : '') + '<div class="cnt"></div>' +
        rows.map(function (r) { return '<div class="l-' + r.k + (muted[r.k] ? ' muted' : '') + '"><button type="button" class="rowname" data-r="' + r.k + '" title="Fill, convert, clear or mute this row">' + r.name + '</button></div>'; }).join('') + '</div>';
    }
    function edgesHTML() {
      return '<div class="edge l hide"></div><div class="edge r"></div>';
    }
    function mapHTML(list) {
      var h = '';
      list.forEach(function (bi) {
        for (var bt = 0; bt < nBeats(bars[bi]); bt++) {
          h += '<div class="seg' + (bt === 0 ? ' bar0' : '') + '">';
          cellsOf(bars[bi], bt).forEach(function (s) { h += '<i class="st" data-bar="' + bi + '" data-s="' + s + '"></i>'; });
          h += '</div>';
        }
      });
      return h + '<div class="win"></div>';
    }
    function toolsHTML() {
      var g = '<select id="pv-gridSel" aria-label="Grid for the whole groove" title="Grid for the whole groove">';
      var mixed = bars.some(function (b) { return b.dv.some(function (d) { return levelOf(d, b.ts[1]) !== lvl; }); });
      LEVELS.forEach(function (l) { g += '<option value="' + l + '"' + (l === lvl && !mixed ? ' selected' : '') + '>' + LEVEL_NAME[l] + '</option>'; });
      if (mixed) g += '<option value="mixed" selected disabled>Mixed</option>';
      g += '</select>';
      var n = Object.keys(showGrp).filter(function (k) { return showGrp[k]; }).length;
      return '<div class="tools">' + g + '<span class="rowbtns"><button type="button" class="rowbtn instbtn' + (n ? ' on' : '') + '" aria-haspopup="true" title="Toms, cymbals, stickings, left kick and hi-hat foot">' +
        '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg><span>Instruments</span>' + (n ? '<b class="instcnt">' + n + '</b>' : '') + '</button></span></div>';
    }

    function renderEditor(noFit) {
      layoutVars();
      var sb = root.querySelector('.sheet-bar');
      if (sb && editor.contains(sb)) $('sheetWrap').insertBefore(sb, sheet); // keep it out of the rebuild
      var rows = visibleRows();
      var h = opts.bars === 'vertical' ? '<div class="strip-card tools-card">' + toolsHTML() + '</div>' : '';
      editor.classList.toggle('reorder', opts.reorder === 'on' && opts.bars === 'vertical');
      editor.classList.toggle('vsnap', opts.bars === 'vertical');
      if (opts.bars === 'vertical') {
        bars.forEach(function (b, bi) {
          h += '<div class="card' + (bi === selBar ? ' cur' : '') + '" data-bar="' + bi + '">' +
            '<div class="card-head"><button class="handle" type="button" aria-label="Drag to move this bar">&#8801;</button><span class="name">Bar ' + (bi + 1) + '</span>' + tsBtn(b, bi) +
            '<div class="map" data-for="' + bi + '">' + mapHTML([bi]) + '</div></div>' +
            '<div class="hwrap">' + edgesHTML() + '<div class="hscroll' + (opts.beats !== 'free' ? ' snap' : '') + '" data-bar="' + bi + '"><div class="track">' + labelsHTML(false, rows) + beatsHTML(b, bi, rows) + '</div></div></div>' +
            '<div class="hint">' + hintText() + '</div></div>';
        });
      } else {
        h += '<div class="global-map"><span class="lbl">Groove</span><div class="map" data-for="all">' + mapHTML(bars.map(function (b, i) { return i; })) + '</div></div>';
        h += '<div class="strip-card">' + toolsHTML() + '<div class="hwrap">' + edgesHTML() + '<div class="hscroll' + (opts.beats !== 'free' ? ' snap' : '') + '" data-bar="all"><div class="track">' + labelsHTML(true, rows);
        bars.forEach(function (b, bi) {
          h += '<div class="bargroup' + (bi === selBar ? ' cur' : '') + '" data-bar="' + bi + '"><div class="hdr">Bar ' + (bi + 1) + ' of ' + bars.length + tsBtn(b, bi) + '</div>' + beatsHTML(b, bi, rows) + '</div>';
        });
        h += '</div></div></div><div class="hint">' + hintText() + '</div></div>';
      }
      h += '<button class="btn addbar" type="button" id="pv-addBar">+ Add bar</button>';
      var keep = editor.querySelector('.hscroll');
      var keepLeft = keep ? keep.scrollLeft : 0;
      editor.innerHTML = h;
      editor.querySelectorAll('.hscroll').forEach(function (sc) {
        if (sc.dataset.bar === 'all') sc.scrollLeft = keepLeft;
        sc.addEventListener('scroll', function () { updateScrollCues(sc); }, { passive: true });
        updateScrollCues(sc);
      });
      editor.querySelectorAll('.map').forEach(updateMapNotes);
      placeSheetBarInTools();
      if (!noFit) fitRows();
      $('gridSel').onchange = function () { if (this.value !== 'mixed') setGrid(this.value); };
      lastMarked = '';
      markPlaying();
    }
    // the height the editor's content takes at the current row height
    function editorNeed() {
      editor.style.flex = 'none';
      editor.style.height = 'auto';
      var h = editor.offsetHeight;
      editor.style.flex = '';
      editor.style.height = '';
      return h;
    }
    function rowH() { return parseFloat(root.style.getPropertyValue('--row-h')) || 36; }
    // grow or shrink the rows so the strip, kick row, hint and Add bar included, fills the editor exactly
    function fitRows() {
      if (opts.bars === 'vertical') return;
      var n = visibleRows().length, R = rowSizes();
      for (var i = 0; i < 3; i++) {
        var cur = rowH(), over = editorNeed() - editor.clientHeight;
        var h = Math.max(R.min, Math.min(R.max, Math.floor(cur - over / n)));
        if (h === cur) { if (over > 0 && h > R.min) h--; else break; }
        root.style.setProperty('--row-h', h + 'px');
      }
    }
    // the height the sheet and the editor share: the view minus its other parts
    function sharedHeight() {
      var h = root.clientHeight - ($('sheetWrap').offsetHeight - sheet.offsetHeight);
      Array.prototype.forEach.call(root.children, function (c) {
        if (c === editor || c.id === 'pv-sheetWrap') return;
        var cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.position === 'fixed' || cs.position === 'absolute') return;
        h -= c.offsetHeight;
      });
      return h;
    }
    // the whole view: the editor first gets the room it needs (rows at their natural height), the sheet gets the
    // rest (it draws bigger to fill it), and what the sheet cannot use goes back to the editor's rows
    function layout() {
      var R = rowSizes(), land = landMQ.matches;
      if (HOST && HOST.dock) HOST.dock(true);
      placeSheetBar();
      root.style.setProperty('--row-h', R.nat + 'px');
      root.classList.remove('pv-tight');
      $('sheetWrap').style.display = '';
      renderEditor(true);
      var total = sharedHeight(), minSheet = land ? Math.ceil(S_MIN * LINE_H) : 70; // the smallest sheet still shows a whole line
      var need = editorNeed();
      // a small screen: the swipe hint goes before the rows would get smaller
      if (total - need < minSheet && opts.bars !== 'vertical') { root.classList.add('pv-tight'); need = editorNeed(); }
      if (opts.bars === 'vertical') sheetRoom = land ? minSheet : LINE_H;
      else sheetRoom = Math.max(minSheet, total - need);
      // on its side: "Editor only" gives the editor everything ("Full" still shows the sheet). "Sheet + editor"
      // keeps the sheet; when even the smallest rows leave it no room, the main page's bottom buttons step aside
      if (land && opts.bars !== 'vertical' && !root.querySelector('#pv-sheetWrap .sheet-bar')) {
        if (opts.land === 'editor') sheetRoom = 0;
        else if (HOST && HOST.dock) {
          root.style.setProperty('--row-h', '24px'); // the buttons step aside before the pads get smaller than this
          if (total - editorNeed() < minSheet && HOST.dock(false)) {
            placeSheetBar();
            root.classList.add('pv-tight');
            total = sharedHeight();
            if (total - editorNeed() < minSheet) fsTip();
            root.style.setProperty('--row-h', R.nat + 'px');
            sheetRoom = Math.max(minSheet, total - editorNeed());
          }
          root.style.setProperty('--row-h', R.nat + 'px');
        }
      }
      renderSheet();
      fitRows();
      markPlaying();
    }
    // a phone on its side (main page): the sheet's title and buttons sit in the editor's tool row
    function placeSheetBarInTools() {
      if (!HOST) return;
      var sb = root.querySelector('.sheet-bar'), tools = editor.querySelector('.tools');
      if (landMQ.matches && tools) tools.insertBefore(sb, tools.querySelector('.rowbtns'));
      else if (sb.parentNode !== $('sheetWrap')) $('sheetWrap').insertBefore(sb, sheet);
    }
    function hintText() {
      var how = opts.beats === 'free' ? 'glide' : opts.beats === 'snap1' ? 'one beat at a time' : 'two beats at a time';
      return '<b>&#8596;</b> Swipe sideways: ' + how + (opts.bars === 'horizontal' ? ', on into the next bar' : '');
    }

    function scrollerFor(map) { return editor.querySelector('.hscroll[data-bar="' + map.dataset.for + '"]'); }
    function updateScrollCues(sc) {
      var wrap = sc.parentNode;
      var max = sc.scrollWidth - sc.clientWidth;
      wrap.querySelector('.edge.r').classList.toggle('hide', max <= 2 || sc.scrollLeft >= max - 2);
      wrap.querySelector('.edge.l').classList.toggle('hide', sc.scrollLeft <= 2);
      var map = editor.querySelector('.map[data-for="' + sc.dataset.bar + '"]');
      if (!map) return;
      var win = map.querySelector('.win');
      var lw = 54, content = sc.scrollWidth - lw;
      var a = Math.max(0, sc.scrollLeft) / content, w = (sc.clientWidth - lw) / content;
      win.classList.toggle('full', w >= 0.999);
      var inner = map.clientWidth - 6;
      win.style.left = 3 + a * inner + 'px';
      win.style.width = Math.min(1, w) * inner + 'px';
      if (sc.dataset.bar === 'all') {
        var mid = sc.scrollLeft + lw + (sc.clientWidth - lw) / 3;
        var groups = sc.querySelectorAll('.bargroup');
        for (var i = 0; i < groups.length; i++) if (groups[i].offsetLeft + groups[i].offsetWidth > mid) { setSel(i, false); break; }
      }
    }
    function updateMapNotes(map) {
      map.querySelectorAll('.st').forEach(function (st) {
        var b = bars[+st.dataset.bar], s = +st.dataset.s;
        st.classList.toggle('has', !!b && KEYS.some(function (k) { return k !== 'sk' && b[k][s]; }));
      });
    }
    function where(t) { var w = $('where'); if (w) w.textContent = t; }
    function setSel(bi, scroll) {
      if (bi === selBar && !scroll) return;
      selBar = bi;
      if (!playing) sheetShowBar(bi);
      editor.querySelectorAll('.card, .bargroup').forEach(function (el) { el.classList.toggle('cur', +el.dataset.bar === bi); });
      renderSheetHighlight();
      if (scroll) showBar(bi, true);
      if (cur.step < 0) where('Bar ' + (bi + 1));
    }

    // ----- the whole groove on another grid (8ths, 16ths, triplets, sextuplets) -----
    // one beat onto another grid: notes that fall between the new places move to the nearest one
    // notes that fall between a beat's places move to the nearest place (onto the next beat's 1 if that is nearer)
    function snapBeat(b, bt, count) {
      var u = U(b), st = u / b.dv[bt], lo = bt * u, hi = lo + u, len = barLen(b);
      KEYS.forEach(function (k) {
        for (var p = lo; p < hi; p++) {
          var v = b[k][p];
          if (!v || (p - lo) % st === 0) continue;
          var np = lo + Math.round((p - lo) / st) * st;
          if (np >= len) np = lo + (b.dv[bt] - 1) * st;
          b[k][p] = 0;
          count.moved++;
          if (b[k][np]) count.merged++;
          b[k][np] = v;
        }
      });
    }
    function notesMsg(count) {
      return count.moved ? ' · ' + count.moved + ' note' + (count.moved > 1 ? 's' : '') + ' moved to the nearest place' + (count.merged ? ' (' + count.merged + ' merged)' : '') : '';
    }
    // 32nds and triplets/sextuplets can't share a groove (the real editor can't save that mix)
    function clash(level, skip) {
      var want32 = level === '32', wantT = level === '8t' || level === '16t';
      if (!want32 && !wantT) return '';
      for (var bi = 0; bi < bars.length; bi++) {
        var b = bars[bi];
        for (var bt = 0; bt < nBeats(b); bt++) {
          if (skip && skip(bi, bt)) continue;
          var l = levelOf(b.dv[bt], b.ts[1]);
          if (want32 && (l === '8t' || l === '16t')) return 'Not together with triplets or sextuplets in one groove';
          if (wantT && l === '32') return 'Not together with 32nds in one groove';
        }
      }
      return '';
    }
    function regrid(list, level, what) {
      var snap = snapshot(), count = { moved: 0, merged: 0 }, skipped = 0, other = 0;
      var inList = {};
      list.forEach(function (it) { inList[it[0] + ':' + it[1]] = 1; });
      // the real editor can't keep 32nds and triplets/sextuplets in one groove: the other kind becomes 16ths
      var clashWith = level === '32' ? ['8t', '16t'] : level === '8t' || level === '16t' ? ['32'] : [];
      if (clashWith.length) bars.forEach(function (b, bi) {
        for (var bt = 0; bt < nBeats(b); bt++) if (!inList[bi + ':' + bt] && clashWith.indexOf(levelOf(b.dv[bt], b.ts[1])) >= 0) { b.dv[bt] = dFor('16', b.ts[1]); snapBeat(b, bt, count); other++; }
      });
      list.forEach(function (it) {
        var b = bars[it[0]], d = dFor(level, b.ts[1]);
        if (!d) { skipped++; return; }
        b.dv[it[1]] = d;
        snapBeat(b, it[1], count);
      });
      renderAll();
      commit();
      if (list.length && list.length < 13) showBeat(list[0][0], list[0][1]);
      toast(what + ': ' + LEVEL_NAME[level].toLowerCase() + (other ? ' · ' + other + ' other beat' + (other > 1 ? 's' : '') + ' to 16ths (32nds and triplets can’t mix)' : '') + notesMsg(count) + (skipped ? ' · x/8 bars keep their grid' : ''), 'Undo', function () { restore(snap); });
    }
    function allBeats(filter) {
      var list = [];
      bars.forEach(function (b, bi) { for (var bt = 0; bt < nBeats(b); bt++) if (!filter || filter(bi)) list.push([bi, bt]); });
      return list;
    }
    function setGrid(level) {
      lvl = level;
      regrid(allBeats(), level, 'Whole groove');
    }
    function setBeatGrid(bi, bt, level) { regrid([[bi, bt]], level, 'Bar ' + (bi + 1) + ', beat ' + (bt + 1)); }
    function setBarGrid(bi, level) { regrid(allBeats(function (i) { return i === bi; }), level, 'Bar ' + (bi + 1)); }

    // a bar onto another time signature: notes keep their time; what falls past the new end is cut
    function setMeter(list, ts) {
      var snap = snapshot(), count = { moved: 0, merged: 0 }, cut = 0;
      list.forEach(function (bi) {
        var ob = bars[bi], nb = { ts: ts.slice(), dv: [] };
        var nu = (RES * 4) / ts[1], ou = U(ob);
        for (var bt = 0; bt < ts[0]; bt++) {
          var obt = Math.floor((bt * nu) / ou);
          var l = obt < nBeats(ob) ? levelOf(ob.dv[obt], ob.ts[1]) : lvl;
          nb.dv.push(dFor(l, ts[1]) || dFor('16', ts[1]));
        }
        var len = ts[0] * nu;
        KEYS.forEach(function (k) {
          nb[k] = new Array(len).fill(0);
          ob[k].forEach(function (v, p) { if (!v) return; if (p < len) nb[k][p] = v; else if (k !== 'sk') cut++; });
        });
        for (var bt2 = 0; bt2 < ts[0]; bt2++) snapBeat(nb, bt2, count);
        bars[bi] = nb;
      });
      renderAll();
      commit();
      var what = list.length > 1 ? 'Every bar' : 'Bar ' + (list[0] + 1);
      toast(what + ': ' + ts[0] + '/' + ts[1] + (cut ? ' · ' + cut + ' note' + (cut > 1 ? 's' : '') + ' past the end cut' : '') + notesMsg(count), 'Undo', function () { restore(snap); });
    }

    // small menus under a button: a beat's grid, a bar's time signature
    function popMenu(anchor, html, onPick) {
      closeBeatMenu();
      var m = document.createElement('div');
      m.id = 'pv-beatMenu';
      m.innerHTML = html;
      root.appendChild(m);
      var R = anchor.getBoundingClientRect();
      m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, R.left - 20)) + 'px';
      var top = R.bottom + 6;
      if (top + m.offsetHeight > window.innerHeight - 8) top = Math.max(8, R.top - m.offsetHeight - 6);
      m.style.top = top + 'px';
      m.addEventListener('click', function (e) {
        var o = e.target.closest('button');
        if (!o || o.disabled) return;
        if (o.dataset.keep) { onPick(o, m); return; }
        closeBeatMenu();
        onPick(o, m);
      });
      setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 0);
    }
    function levelRow(label, b, cur, fn, skip) {
      var allowed = b.ts[1] === 4 ? LEVELS : ['8', '16', '32'];
      return '<div class="bm-t">' + label + '</div><div class="bm-row">' + allowed.map(function (l) {
        var why = clash(l, skip);
        return '<button type="button" class="' + (l === cur ? 'on' : '') + '" data-fn="' + fn + '" data-l="' + l + '"' + (why ? ' title="' + why + ': those beats become 16ths"' : '') + '>' + LEVEL_NAME[l] + (why ? ' *' : '') + '</button>';
      }).join('') + '</div>';
    }
    function beatMenu(btn) {
      var bi = +btn.dataset.bar, bt = +btn.dataset.bt, b = bars[bi];
      var cur = levelOf(b.dv[bt], b.ts[1]);
      var barSame = b.dv.every(function (d) { return d === b.dv[0]; }) ? cur : '';
      var html = levelRow('Beat ' + (bt + 1) + ' of bar ' + (bi + 1), b, cur, 'beat', function (i, j) { return i === bi && j === bt; }) +
        levelRow('Whole bar ' + (bi + 1), b, barSame, 'bar', function (i) { return i === bi; });
      popMenu(btn, html, function (o) {
        var l = o.dataset.l;
        if (o.dataset.fn === 'beat') { if (l !== cur) setBeatGrid(bi, bt, l); } else setBarGrid(bi, l);
      });
    }
    function meterMenu(btn) {
      var bi = +btn.dataset.bar, b = bars[bi], every = false;
      var grid = function () {
        return '<div class="bm-t">Time signature</div><div class="bm-seg"><button type="button" data-keep="1" data-to="bar" class="' + (every ? '' : 'on') + '">Bar ' + (bi + 1) +
          '</button><button type="button" data-keep="1" data-to="all" class="' + (every ? 'on' : '') + '">Every bar</button></div><div class="bm-grid">' +
          METERS.map(function (ts) { return '<button type="button" data-ts="' + ts.join('/') + '" class="' + (!every && ts[0] === b.ts[0] && ts[1] === b.ts[1] ? 'on' : '') + '">' + ts[0] + '/' + ts[1] + '</button>'; }).join('') + '</div>' +
          '<div class="bm-note">Triplets and sextuplets work in x/4 bars.</div>';
      };
      popMenu(btn, grid(), function (o, m) {
        if (o.dataset.to) { every = o.dataset.to === 'all'; m.innerHTML = grid(); return; }
        var ts = o.dataset.ts.split('/').map(Number);
        setMeter(every ? bars.map(function (x, i) { return i; }) : [bi], ts);
      });
    }
    function outside(e) { var m = $('beatMenu'); if (m && !m.contains(e.target) && !e.target.closest('.bnum, .tsbtn, .barmenu, .rowname')) closeBeatMenu(); }
    function closeBeatMenu() { var m = $('beatMenu'); if (m) m.remove(); document.removeEventListener('pointerdown', outside, true); }

    // ----- tapping, swiping, mini-map -----
    editor.addEventListener('click', function (e) {
      var bn = e.target.closest('.bnum');
      if (bn) { if ($('beatMenu')) closeBeatMenu(); else beatMenu(bn); return; }
      var tb = e.target.closest('.tsbtn');
      if (tb) { if ($('beatMenu')) closeBeatMenu(); else meterMenu(tb); return; }
      var p = e.target.closest('.p');
      if (p) {
        var st = p.parentNode, b = bars[+st.dataset.bar], r = p.dataset.r, s = +st.dataset.s;
        if (holdFired) { holdFired = false; return; }
        setNote(p, r === 'sk' ? (b[r][s] + 1) % 3 : b[r][s] ? 0 : 1);
        return;
      }
      var rn = e.target.closest('.rowname');
      if (rn) { if ($('beatMenu')) closeBeatMenu(); else rowMenu(rn); return; }
      var bm = e.target.closest('.barmenu');
      if (bm) { if ($('beatMenu')) closeBeatMenu(); else barMenu(bm); return; }
      var ib = e.target.closest('.tools .instbtn');
      if (ib) { if ($('beatMenu')) closeBeatMenu(); else instMenu(ib); return; }
      if (e.target.id === 'pv-addBar') {
        if ($('beatMenu')) { closeBeatMenu(); return; }
        // a new bar at the end: empty (same meter and grid as the last bar) or a copy of the last bar
        var n = bars.length;
        popMenu(e.target, '<div class="bm-t">Add a bar</div><div class="bm-list">' +
          '<button type="button" data-a="empty">Empty bar</button><button type="button" data-a="copy">Copy of bar ' + n + '</button></div>', function (o) {
          var last = bars[bars.length - 1], nb;
          if (o.dataset.a === 'copy') nb = JSON.parse(JSON.stringify(last));
          else { nb = emptyBar(last.ts); nb.dv = last.dv.slice(); }
          bars.push(nb);
          renderAll();
          commit(true);
          setSel(bars.length - 1, true);
        });
      }
    });
    // put a state on a pad, redraw what depends on it
    function setNote(p, v) {
      var st = p.parentNode, bi = +st.dataset.bar, b = bars[bi], r = p.dataset.r, s = +st.dataset.s;
      b[r][s] = v;
      p.className = 'p ' + r + (v ? ' on' : '') + stateClass(r, v);
      p.querySelector('i').textContent = mark(r, v);
      if (v && r !== 'sk') preview(r, v);
      editor.querySelectorAll('.map').forEach(updateMapNotes);
      renderSheet();
      setSel(bi, false);
      commit();
    }
    // the Instruments menu: which extra rows the editor shows (a row that holds notes can be closed: its notes
    // still play and stay on the sheet)
    function instMenu(btn) {
      var html = function (note) {
        return '<div class="bm-t">Rows in the editor</div><div class="bm-list bm-inst">' + GRP_ORDER.map(function (k) {
          var ms = members(k), on = ms.filter(function (x) { return showGrp[x]; }).length;
          var has = ms.some(hasGrp), all = on === ms.length;
          var h = '<button type="button" data-keep="1" data-grp="' + k + '" class="' + (all ? 'on' : on ? 'some' : '') + '" role="menuitemcheckbox" aria-checked="' + (all ? 'true' : on ? 'mixed' : 'false') + '">' +
            '<span class="ck"></span><span class="tx"><b>' + GRP[k].name + (has ? ' <i class="dot"></i>' : '') + '</b><small>' + GRP[k].hint + '</small></span></button>';
          // each tom, the crash and the ride on their own
          if (ms.length > 1) h += '<div class="chips">' + ms.map(function (x) {
            return '<button type="button" data-keep="1" data-row="' + x + '" class="chip' + (showGrp[x] ? ' on' : '') + (hasGrp(x) ? ' has' : '') + '" aria-pressed="' + showGrp[x] + '">' + ROW_SHORT[x] + '</button>';
          }).join('') + '</div>';
          return h;
        }).join('') + '</div>' + (note ? '<div class="bm-note">' + note + '</div>' : '');
      };
      popMenu(btn, html(), function (o, m) {
        var g = o.dataset.grp, x = o.dataset.row, list;
        if (g) {
          list = members(g);
          var open = !list.every(function (k) { return showGrp[k]; });
          list.forEach(function (k) { showGrp[k] = open; });
        } else if (x) {
          list = [x];
          showGrp[x] = !showGrp[x];
        } else return;
        layout();
        var closedWithNotes = list.filter(function (k) { return !showGrp[k] && hasGrp(k); });
        m.innerHTML = html(closedWithNotes.length ? closedWithNotes.map(function (k) { return ROW_SHORT[k] || GRP[k].name; }).join(', ') + ' closed: the notes still play and stay on the sheet.' : '');
      });
    }
    var WORD_AT = function (b, s) { var u = U(b), bt = Math.floor(s / u), k = Math.round((s % u) / (u / b.dv[bt])); return k ? WORDS[b.dv[bt]][k - 1] : String(bt + 1); };
    function noteMenu(p) {
      var st = p.parentNode, bi = +st.dataset.bar, b = bars[bi], r = p.dataset.r, s = +st.dataset.s, cur = b[r][s];
      var list = STATES[r];
      var html = '<div class="bm-t">' + ROWS.filter(function (x) { return x.k === r; })[0].name + ' · bar ' + (bi + 1) + ', “' + WORD_AT(b, s) + '”</div><div class="bm-list">' +
        list.map(function (it, v) { return '<button type="button" data-v="' + v + '" class="' + (v === cur ? 'on' : '') + '">' + (v ? it[0] : 'Off') + '</button>'; }).join('') + '</div>';
      popMenu(p, html, function (o) { setNote(p, +o.dataset.v); });
    }
    var holdT = 0, holdFired = false, holdAt = null;
    editor.addEventListener('pointerdown', function (e) {
      var p = e.target.closest('.p');
      if (!p) return;
      holdAt = { x: e.clientX, y: e.clientY };
      clearTimeout(holdT);
      holdT = setTimeout(function () { holdFired = true; if (navigator.vibrate) navigator.vibrate(12); noteMenu(p); }, 430);
    });
    editor.addEventListener('pointermove', function (e) { if (holdAt && Math.hypot(e.clientX - holdAt.x, e.clientY - holdAt.y) > 8) { clearTimeout(holdT); holdAt = null; } });
    ['pointerup', 'pointercancel'].forEach(function (ev) { editor.addEventListener(ev, function () { clearTimeout(holdT); holdAt = null; }); });
    editor.addEventListener('scroll', function () { clearTimeout(holdT); }, true);
    editor.addEventListener('contextmenu', function (e) {
      var p = e.target.closest('.p');
      if (!p) return;
      e.preventDefault();
      clearTimeout(holdT);
      if (!$('beatMenu')) noteMenu(p);
    });

    var muted = {};
    // the beat grid must have a place at p: if not, the beat gets a finer grid that has it
    function ensurePlace(b, p, count) {
      var u = U(b), bt = Math.floor(p / u), cw = u / b.dv[bt], off = p - bt * u;
      if (off % cw === 0) return;
      var gcd = function (a, c) { return c ? gcd(c, a % c) : a; };
      var nd = u / gcd(cw, off), ok = b.ts[1] === 4 ? [1, 2, 3, 4, 6, 8] : [1, 2, 4];
      if (ok.indexOf(nd) < 0) nd = u / gcd(u, off);
      b.dv[bt] = nd;
      snapBeat(b, bt, count);
    }
    function placesOf(b) { var out = []; for (var bt = 0; bt < nBeats(b); bt++) out = out.concat(cellsOf(b, bt)); return out; }
    // fill a row every `step` places (24 = a quarter note); val(p) gives the state
    function fillRow(b, r, step, val, count) {
      b[r].fill(0);
      for (var p = 0; p < barLen(b); p += step) { ensurePlace(b, p, count); var v = val ? val(p) : 1; if (v) b[r][p] = v; }
    }
    function rowActions(r) {
      var A = [];
      var add = function (label, fn, sep) { A.push({ label: label, fn: fn, sep: sep }); };
      var conv = function (v) { return function (b) { b[r] = b[r].map(function (x) { return x ? v : 0; }); }; };
      var allOn = function (v) { return function (b) { placesOf(b).forEach(function (p) { b[r][p] = v; }); }; };
      var name = ROWS.filter(function (x) { return x.k === r; })[0].name;
      var clear = function () { add('Clear ' + name.toLowerCase(), function (b) { b[r].fill(0); }, A.length > 0); };
      if (r !== 'hh') clear();
      if (r === 'sk') {
        add('Alternate R / L', function (b) { placesOf(b).forEach(function (p, i) { b.sk[p] = i % 2 ? 2 : 1; }); });
        add('All R', allOn(1)); add('All L', allOn(2)); add('Count', allOn(4));
      } else if (r === 'sn') {
        add('All accented', allOn(2)); add('All normal', allOn(1)); add('All ghosts', allOn(3));
        [[1, 'Normal'], [2, 'Accent'], [3, 'Ghost'], [6, 'Flam'], [7, 'Drag'], [4, 'Cross stick'], [8, 'Rim'], [5, 'Buzz']].forEach(function (c, i) { add('→ convert to ' + c[1], conv(c[0]), i === 0); });
      } else if (r === 'kk' || r === 'k2') {
        add('All kicks on', allOn(1));
      } else if (r === 'hf') {
        var foot = function (want) { return function (b, count) { for (var p = 0; p < barLen(b); p += 12) { if ((p % 24 === 0) !== want) continue; ensurePlace(b, p, count); b.hf[p] = 1; } }; };
        add('Hi-hat foot on the numbers', foot(true)); add('Hi-hat foot on the &s', foot(false)); add('All hi-hat foot on', allOn(1));
      } else if (r === 'hh') {
        add('Quarter notes (on the beat)', function (b, c) { fillRow(b, 'hh', 24, null, c); });
        add('8th notes', function (b, c) { fillRow(b, 'hh', 12, null, c); });
        add('16th notes', function (b, c) { fillRow(b, 'hh', 6, null, c); });
        add('8th-note triplets', function (b, c) { if (b.ts[1] === 4) fillRow(b, 'hh', 8, null, c); });
        add('Off-beats (only the &s)', function (b, c) { fillRow(b, 'hh', 12, function (p) { return p % 24 ? 1 : 0; }, c); });
        add('8ths, accent on the beat', function (b, c) { fillRow(b, 'hh', 12, function (p) { return p % 24 ? 1 : 3; }, c); });
        add('8ths, open on the &s (disco)', function (b, c) { fillRow(b, 'hh', 12, function (p) { return p % 24 ? 2 : 1; }, c); });
        add('8ths, open on the last &', function (b, c) { fillRow(b, 'hh', 12, function (p) { return p === barLen(b) - 12 ? 2 : 1; }, c); });
        clear();
        add('All hi-hats on', allOn(1));
        [[1, 'Normal'], [3, 'Accent'], [2, 'Open']].forEach(function (c, i) { add('→ convert to ' + c[1], conv(c[0]), i === 0); });
        var move = function (to, v) { return function (b) { b.hh.forEach(function (x, p) { if (x) { b[to][p] = v; b.hh[p] = 0; } }); showGrp[to === 'rd' ? 'ride' : 'crash'] = true; }; };
        add('→ convert to Ride', move('rd', 1)); add('→ convert to Ride bell', move('rd', 2)); add('→ convert to Crash', move('cr', 1));
      } else {
        add('All ' + name + ' on', allOn(1));
        STATES[r].forEach(function (st, v) { if (v && STATES[r].length > 2) add('→ convert to ' + st[0], conv(v), v === 1); });
      }
      add(muted[r] ? 'Unmute ' + name.toLowerCase() + ' sound' : 'Mute ' + name.toLowerCase() + ' sound', 'mute', true);
      return A;
    }
    function rowMenu(btn) {
      var r = btn.dataset.r, card = btn.closest('.card');
      var bi = card ? +card.dataset.bar : selBar, every = false;
      var acts = rowActions(r);
      var html = function () {
        return '<div class="bm-t">' + ROWS.filter(function (x) { return x.k === r; })[0].name + '</div>' +
          '<div class="bm-seg"><button type="button" data-keep="1" data-to="bar" class="' + (every ? '' : 'on') + '">Bar ' + (bi + 1) + '</button><button type="button" data-keep="1" data-to="all" class="' + (every ? 'on' : '') + '">Every bar</button></div>' +
          '<div class="bm-list">' + acts.map(function (a, i) { return (a.sep ? '<hr>' : '') + '<button type="button" data-i="' + i + '">' + a.label.replace(/&/g, '&amp;') + '</button>'; }).join('') + '</div>';
      };
      popMenu(btn, html(), function (o, m) {
        if (o.dataset.to) { every = o.dataset.to === 'all'; m.innerHTML = html(); return; }
        var a = acts[+o.dataset.i];
        if (a.fn === 'mute') { muted[r] = !muted[r]; if (HOST) HOST.mute(r, muted[r]); renderEditor(); return; }
        var snap = snapshot(), count = { moved: 0, merged: 0 };
        var list = every ? bars.map(function (x, i) { return i; }) : [bi];
        list.forEach(function (i) { a.fn(bars[i], count); });
        renderAll();
        commit();
        toast((every ? 'Every bar' : 'Bar ' + (bi + 1)) + ': ' + a.label.replace(/^→ /, '') + notesMsg(count), 'Undo', function () { restore(snap); });
      });
    }

    // a bar's own menu: duplicate, insert, clear, delete
    function barMenu(btn) {
      var bi = +btn.dataset.bar;
      var html = '<div class="bm-t">Bar ' + (bi + 1) + '</div><div class="bm-list">' +
        '<button type="button" data-a="dup">Duplicate bar</button><button type="button" data-a="ins">Insert empty bar after</button>' +
        '<button type="button" data-a="clr">Clear notes in this bar</button><button type="button" data-a="del" class="danger"' + (bars.length < 2 ? ' disabled' : '') + '>Delete bar</button>' +
        (HOST ? '<hr><button type="button" data-a="from">' + (HOST.playState().from === bi ? '&#10003; ' : '') + 'Play from this bar</button><button type="button" data-a="loop">' + (HOST.playState().loops[bi] ? '&#10003; ' : '') + 'Loop this bar</button>' : '') + '</div>';
      popMenu(btn, html, function (o) {
        var snap = snapshot(), a = o.dataset.a, b = bars[bi], msg;
        if (a === 'dup') { bars.splice(bi + 1, 0, JSON.parse(JSON.stringify(b))); msg = 'Bar ' + (bi + 1) + ' duplicated'; selBar = bi + 1; }
        if (a === 'ins') { bars.splice(bi + 1, 0, emptyBar(b.ts)); bars[bi + 1].dv = b.dv.slice(); msg = 'Empty bar added after bar ' + (bi + 1); selBar = bi + 1; }
        if (a === 'clr') { KEYS.forEach(function (k) { b[k].fill(0); }); msg = 'Bar ' + (bi + 1) + ' cleared'; }
        if (a === 'del') { bars.splice(bi, 1); msg = 'Bar ' + (bi + 1) + ' deleted'; selBar = Math.min(bi, bars.length - 1); }
        if (a === 'loop' || a === 'from') { HOST[a === 'loop' ? 'toggleLoop' : 'playFrom'](bi); return; }
        renderAll();
        commit(a !== 'clr');
        showBar(selBar, false);
        toast(msg, 'Undo', function () { restore(snap); });
      });
    }
    editor.addEventListener('pointerdown', function (e) {
      var map = e.target.closest('.map');
      if (!map) return;
      var sc = scrollerFor(map);
      if (!sc) return;
      pauseFollow();
      map.setPointerCapture(e.pointerId);
      var go = function (ev, smooth) {
        var R = map.getBoundingClientRect();
        var f = Math.max(0, Math.min(1, (ev.clientX - R.left - 3) / (R.width - 6)));
        var content = sc.scrollWidth - 54, vis = sc.clientWidth - 54;
        if (opts.beats !== 'free') sc.style.scrollSnapType = 'none';
        sc.scrollTo({ left: f * content - vis / 2, behavior: smooth ? 'smooth' : 'auto' });
      };
      go(e, true);
      var move = function (ev) { go(ev, false); };
      var up = function () {
        map.removeEventListener('pointermove', move);
        map.removeEventListener('pointerup', up);
        map.removeEventListener('pointercancel', up);
        if (opts.beats !== 'free') { var l = sc.scrollLeft; sc.style.scrollSnapType = ''; sc.scrollLeft = l; }
      };
      map.addEventListener('pointermove', move);
      map.addEventListener('pointerup', up);
      map.addEventListener('pointercancel', up);
    });
    // a mouse: the wheel scrolls the strip sideways (a trackpad's sideways swipe already does), and dragging the
    // strip moves it like a finger does; a click without dragging still sets a note
    editor.addEventListener('wheel', function (e) {
      var sc = e.target.closest('.hscroll');
      if (!sc || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      // up / down view: the wheel keeps scrolling the bars up and down, unless Shift is held
      if (opts.bars === 'vertical' && !e.shiftKey) return;
      var max = sc.scrollWidth - sc.clientWidth;
      if (max <= 0) return;
      var d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? sc.clientWidth : 1);
      if ((d < 0 && sc.scrollLeft <= 0) || (d > 0 && sc.scrollLeft >= max - 1)) return;
      e.preventDefault();
      sc.style.scrollSnapType = 'none';
      sc.scrollLeft += d;
      clearTimeout(sc._wheelT);
      sc._wheelT = setTimeout(function () { var l = sc.scrollLeft; sc.style.scrollSnapType = ''; sc.scrollLeft = l; }, 150);
    }, { passive: false });
    var drag = null, dragClick = false;
    editor.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var sc = e.target.closest('.hscroll');
      if (!sc || e.target.closest('button, select, input, .rowname, .labels')) return;
      drag = { sc: sc, x: e.clientX, left: sc.scrollLeft, id: e.pointerId, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        clearTimeout(holdT);
        drag.sc.style.scrollSnapType = 'none';
        drag.sc.classList.add('dragging');
        pauseFollow();
      }
      drag.sc.scrollLeft = drag.left - dx;
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var d = drag;
        drag = null;
        if (!d.moved) return;
        dragClick = true;   // the click that follows the drag is not a note
        setTimeout(function () { dragClick = false; }, 0);
        d.sc.classList.remove('dragging');
        var l = d.sc.scrollLeft; d.sc.style.scrollSnapType = ''; d.sc.scrollLeft = l;
      });
    });
    editor.addEventListener('click', function (e) { if (dragClick) { e.stopPropagation(); e.preventDefault(); dragClick = false; } }, true);
    ['touchstart', 'wheel'].forEach(function (ev) {
      editor.addEventListener(ev, function (e) { if (!e.target.closest('.edge, .tools')) pauseFollow(); }, { passive: true });
      sheet.addEventListener(ev, pauseFollow, { passive: true });
    });
    function pauseFollow() { if (cur.step >= 0 && follow) { followPaused = true; updFollowBtn(); } }
    function updFollowBtn() {
      var b = $('follow');
      b.classList.toggle('on', follow && !followPaused);
      b.textContent = !follow ? 'Stay' : followPaused ? 'Follow (paused)' : 'Follow';
    }
    $('follow').onclick = function () {
      if (followPaused) followPaused = false; else follow = !follow;
      updFollowBtn();
    };
    // bring a beat to the left edge of its strip
    function showBeat(bi, bt) {
      var st = editor.querySelector('.step[data-bar="' + bi + '"][data-s="' + bt * U(bars[bi]) + '"]');
      var sc = st && st.closest('.hscroll');
      if (sc) sc.scrollLeft = st.parentNode.offsetLeft - 54;
    }
    function showBar(bi, smooth) {
      if (opts.bars === 'vertical') {
        var card = editor.querySelector('.card[data-bar="' + bi + '"]');
        if (card) editor.scrollTo({ top: card.offsetTop - 8, behavior: smooth ? 'smooth' : 'auto' });
      } else {
        var sc = editor.querySelector('.hscroll');
        var g = sc && sc.querySelector('.bargroup[data-bar="' + bi + '"]');
        if (g) sc.scrollTo({ left: g.offsetLeft - 54, behavior: smooth ? 'smooth' : 'auto' });
      }
    }

    // ----- moving bars -----
    function moveBar(from, to) {
      if (to === from || to === from + 1) return false; // to = insert position (0..n)
      var b = bars.splice(from, 1)[0];
      var at = to > from ? to - 1 : to;
      bars.splice(at, 0, b);
      selBar = at;
      renderAll();
      commit(true);
      showBar(at, false);
      toast('Bar ' + (from + 1) + ' is now bar ' + (at + 1), '', null);
      return true;
    }
    // in the editor (up / down view): drag the handle
    editor.addEventListener('pointerdown', function (e) {
      var h = e.target.closest('.handle');
      if (!h) return;
      e.preventDefault();
      var card = h.closest('.card');
      var from = +card.dataset.bar;
      var cards = Array.prototype.slice.call(editor.querySelectorAll('.card'));
      var startY = e.clientY, startTop = editor.scrollTop;
      var mids = cards.map(function (c) { return c.offsetTop + c.offsetHeight / 2; });
      var hgt = card.offsetHeight + 10;
      card.classList.add('lift');
      editor.style.scrollSnapType = 'none';
      h.setPointerCapture(e.pointerId);
      var to = from, lastY = e.clientY, raf = 0;
      var place = function () {
        var dy = lastY - startY + (editor.scrollTop - startTop);
        card.style.transform = 'translateY(' + dy + 'px)';
        var center = card.offsetTop + card.offsetHeight / 2 + dy;
        to = 0;
        mids.forEach(function (m, i) { if (i !== from && center > m) to = i >= from ? i : i + 1; });
        cards.forEach(function (c, i) {
          if (c === card) return;
          var shift = from < to && i > from && i <= to ? -hgt : from > to && i >= to && i < from ? hgt : 0;
          c.style.transition = 'transform .15s';
          c.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
        });
      };
      var edgeScroll = function () {
        var R = editor.getBoundingClientRect();
        var v = lastY < R.top + 40 && lastY < startY ? -8 : lastY > R.bottom - 40 && lastY > startY ? 8 : 0;
        if (v) { editor.scrollTop += v; place(); }
        raf = requestAnimationFrame(edgeScroll);
      };
      raf = requestAnimationFrame(edgeScroll);
      var move = function (ev) { lastY = ev.clientY; place(); };
      var up = function () {
        cancelAnimationFrame(raf);
        h.removeEventListener('pointermove', move);
        h.removeEventListener('pointerup', up);
        h.removeEventListener('pointercancel', up);
        editor.style.scrollSnapType = '';
        if (!moveBar(from, to > from ? to + 1 : to)) renderEditor();
      };
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up);
      h.addEventListener('pointercancel', up);
    });

    // in the sheet: hold a bar (about half a second), then drag it to where it should go
    function sheetDrag(el) {
      var press = null, drag = null;
      var mark = document.createElement('div');
      mark.className = 'drop-mark';
      el.appendChild(mark);
      var ghost = $('ghost');
      function hits() {
        return Array.prototype.map.call(el.querySelectorAll('.svg-hit'), function (r) { return { bi: +r.dataset.bar, R: r.getBoundingClientRect(), el: r }; });
      }
      // the insert position under the finger: before or after the bar it is over
      function slotAt(x, y) {
        var best = null;
        hits().forEach(function (h) {
          var dy = y < h.R.top ? h.R.top - y : y > h.R.bottom ? y - h.R.bottom : 0;
          var dx = x < h.R.left ? h.R.left - x : x > h.R.right ? x - h.R.right : 0;
          var d = dy * 3 + dx;
          if (!best || d < best.d) best = { d: d, h: h };
        });
        if (!best) return null;
        var after = x > best.h.R.left + best.h.R.width / 2;
        return { to: best.h.bi + (after ? 1 : 0), x: after ? best.h.R.right : best.h.R.left, R: best.h.R };
      }
      function end() {
        clearTimeout(press && press.t);
        press = null;
        if (drag) { drag.hit.classList.remove('lifted'); drag = null; }
        mark.style.display = 'none';
        ghost.style.display = 'none';
      }
      el.addEventListener('pointerdown', function (e) {
        var r = e.target.closest('.svg-hit');
        if (!r) return;
        press = { x: e.clientX, y: e.clientY, bi: +r.dataset.bar, hit: r, id: e.pointerId };
        press.t = setTimeout(function () {
          if (!press) return;
          drag = press;
          drag.hit.classList.add('lifted');
          try { el.setPointerCapture(drag.id); } catch (err) { /* ignore */ }
          if (navigator.vibrate) navigator.vibrate(15);
          ghost.textContent = 'Bar ' + (drag.bi + 1);
          ghost.style.display = 'block';
          ghost.style.left = drag.x + 'px';
          ghost.style.top = drag.y + 'px';
        }, 450);
      });
      el.addEventListener('pointermove', function (e) {
        if (press && !drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { end(); return; }
        if (!drag) return;
        ghost.style.left = e.clientX + 'px';
        ghost.style.top = e.clientY + 'px';
        // near the top or bottom: the sheet scrolls along
        var R = el.getBoundingClientRect();
        if (e.clientY < R.top + 24) el.scrollTop -= 6; else if (e.clientY > R.bottom - 24) el.scrollTop += 6;
        var s = slotAt(e.clientX, e.clientY);
        drag.to = s ? s.to : null;
        if (!s || s.to === drag.bi || s.to === drag.bi + 1) { mark.style.display = 'none'; return; }
        var ER = el.getBoundingClientRect();
        mark.style.display = 'block';
        mark.style.left = s.x - ER.left - 2 + 'px';
        mark.style.top = s.R.top - ER.top + el.scrollTop + 6 + 'px';
        mark.style.height = s.R.height - 12 + 'px';
      });
      // while a bar is carried, the finger must not scroll the sheet
      el.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });
      el.addEventListener('pointerup', function () {
        var d = drag;
        end();
        if (d && d.to != null) { d.moved = moveBar(d.bi, d.to); el._justDragged = true; setTimeout(function () { el._justDragged = false; }, 50); }
        else if (d) { el._justDragged = true; setTimeout(function () { el._justDragged = false; }, 50); }
      });
      el.addEventListener('pointercancel', end);
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    // ----- sheet music (a simple drawing, enough to try the layout) -----
    var LINE_H = 88; // one line of the drawing, at scale 1 (its lowest mark, a sticking letter, ends at 82)
    var MIN_BAR_VB = 220, S_MAX = 1.8, S_MIN = 0.42; // a bar is drawn at least this wide (drawing units) when scaled up
    function perLine(w) { return w > 700 ? 4 : 2; }
    function locked() { return opts.sheet === 'lock1' || opts.sheet === 'lock2'; }
    // how big a scale p bars side by side in W pixels allow (never below 1 for that reason)
    function capFor(W, p) { return Math.min(S_MAX, Math.max(1, W / (p * MIN_BAR_VB + 16))); }
    // bars per line, scale and how many lines show, so the sheet fills its room without leaving the width empty
    function sheetPlan(W, room) {
      var n = bars.length, maxP = Math.min(perLine(W), n);
      if (locked()) {
        // a page of 1 or 2 bars; 2 bars go side by side, or one above the other when that draws them bigger
        var per = Math.min(opts.sheet === 'lock1' ? 1 : 2, n), pick = null;
        [[per, 1], [1, per]].forEach(function (o) {
          var sl = Math.max(S_MIN, Math.min(room / (o[1] * LINE_H), capFor(W, o[0])));
          if (!pick || sl > pick.s + 0.05) pick = { p: o[0], k: o[1], s: sl, h: Math.round(o[1] * LINE_H * sl) };
        });
        return pick;
      }
      var best = null;
      for (var p = 1; p <= maxP; p++) {
        var lines = Math.ceil(n / p), fit = room / (lines * LINE_H);
        if (fit < 1) continue; // with p bars a line, the groove does not fit at full size
        var sc = Math.min(fit, capFor(W, p));
        if (!best || sc > best.s + 0.01) best = { p: p, s: sc, h: Math.round(lines * LINE_H * sc) };
      }
      if (best) return best;
      // too long for the room: the widest lines, as many whole lines as fit, scrolled
      var lns = Math.ceil(n / maxP), k = Math.max(1, Math.min(lns, Math.floor(room / LINE_H)));
      var s2 = Math.max(S_MIN, Math.min(room / (k * LINE_H), capFor(W, maxP)));
      return { p: maxP, s: s2, h: Math.round(k * LINE_H * s2) }; // whole lines only, the rest scrolls
    }
    function barSVG(b, bi, x0, w, first) {
      var g = '';
      var top = 38, sp = 7;
      for (var l = 0; l < 5; l++) g += '<line class="svg-staff" x1="' + x0 + '" x2="' + (x0 + w) + '" y1="' + (top + l * sp) + '" y2="' + (top + l * sp) + '"/>';
      var prev = bars[bi - 1], showTs = !prev || prev.ts[0] !== b.ts[0] || prev.ts[1] !== b.ts[1];
      var pad = showTs ? 30 : 10;
      if (showTs) g += '<text class="svg-ts" text-anchor="middle" x="' + (x0 + 14) + '" y="' + (top + 13) + '">' + b.ts[0] + '</text><text class="svg-ts" text-anchor="middle" x="' + (x0 + 14) + '" y="' + (top + 27) + '">' + b.ts[1] + '</text>';
      g += '<text class="svg-num" x="' + (x0 + 2) + '" y="' + (top - 26) + '">' + (bi + 1) + '</text>';
      var inner = w - pad - 8, nb = nBeats(b), bw = inner / nb, u = U(b);
      // a place in the bar -> x: each beat's own cells spread over the beat
      var sx = function (s) { var bt = Math.floor(s / u), d = b.dv[bt], j = Math.round((s % u) / (u / d)); return x0 + pad + bt * bw + ((j + 0.5) / d) * bw; };
      // where each instrument sits on the staff (drum notation)
      var Y = { cr: top - sp, hh: top - 0.5 * sp, rd: top, t1: top + 0.5 * sp, t2: top + sp, sn: top + 1.5 * sp, t3: top + 2 * sp, t4: top + 2.5 * sp, kk: top + 3.5 * sp, k2: top + 4 * sp, hf: top + 4.5 * sp };
      var X = { hh: 1, rd: 1, cr: 1, hf: 1 };
      var yStem = top - 20;
      // how many beams a beat needs
      var beams = function (bt) {
        var d = b.dv[bt];
        if (b.ts[1] === 8) return { 1: 1, 2: 2, 4: 3 }[d];
        if (d === 4) return cellsOf(b, bt).some(function (s, k) { return k % 2 && KEYS.some(function (key) { return key !== 'sk' && b[key][s]; }); }) ? 2 : 1;
        return { 1: 0, 2: 1, 3: 1, 6: 2, 8: 3 }[d];
      };
      // beats beamed together: one beat in x/4; in x/8 groups of three (6/8, 9/8, 12/8) or two
      var groups = [];
      if (b.ts[1] === 4) for (var q = 0; q < nb; q++) groups.push([q]);
      else { var gs = nb % 3 === 0 && nb > 3 ? 3 : 2; for (var q2 = 0; q2 < nb; q2 += gs) { var gr = []; for (var z = q2; z < Math.min(nb, q2 + gs); z++) gr.push(z); groups.push(gr); } }
      groups.forEach(function (gr) {
        var xs = [], nbm = 0;
        gr.forEach(function (bt) {
          nbm = Math.max(nbm, beams(bt));
          cellsOf(b, bt).forEach(function (s) {
            var x = sx(s), low = null;
            if (b.sk[s]) g += '<text class="svg-num" style="font-size:8px" text-anchor="middle" x="' + x + '" y="' + (top + 4 * sp + 14) + '">' + mark('sk', b.sk[s]) + '</text>';
            KEYS.forEach(function (key) {
              if (!b[key][s] || key === 'sk') return;
              if (key === 'cr') g += '<line class="svg-staff" x1="' + (x - 6) + '" x2="' + (x + 6) + '" y1="' + (top - sp) + '" y2="' + (top - sp) + '"/>';
              var v = b[key][s], y = Y[key];
              var xh = function (yy) { return '<path class="svg-x" d="M' + (x - 3) + ' ' + (yy - 3) + 'l6 6m0 -6l-6 6"/>'; };
              var head = function (yy) { return '<ellipse class="svg-note" cx="' + x + '" cy="' + yy + '" rx="4" ry="3" transform="rotate(-20 ' + x + ' ' + yy + ')"/>'; };
              var above = function (t) { return '<text class="svg-tup" text-anchor="middle" x="' + x + '" y="' + (yStem - 4 - (key === 'sn' ? 0 : 8)) + '">' + t + '</text>'; };
              if (key === 'rd' && v === 2) g += '<path class="svg-note" d="M' + x + ' ' + (y - 4) + 'l4 4l-4 4l-4 -4z"/>'; // ride bell: a diamond
              else if (key === 'hh' && v === 4) g += '<path class="svg-x" d="M' + (x - 4) + ' ' + (y + 3) + 'l4 -7l4 7z"/>'; // cowbell: a triangle
              else if (key === 'hh' && v >= 5) g += '<circle class="svg-note" cx="' + x + '" cy="' + y + '" r="3"/>'; // click
              else if (key === 'cr' && v === 3) g += xh(y) + '<circle class="svg-x" cx="' + x + '" cy="' + y + '" r="5"/>'; // stacker
              else if (key === 'cr' && v === 2) g += xh(y - sp);
              else if (key === 'sn' && v === 4) g += xh(y); // cross stick: an x, like the main sheet
              else if (key === 'sn' && v === 8) g += xh(y) + '<circle class="svg-x" cx="' + x + '" cy="' + y + '" r="5"/>'; // rim click: a circled x
              else if (X[key]) g += xh(y);
              else g += head(y);
              if (key === 'sn' && v === 3) g += '<text class="svg-num" text-anchor="middle" x="' + (x - 8) + '" y="' + (y + 3) + '">(</text><text class="svg-num" text-anchor="middle" x="' + (x + 8) + '" y="' + (y + 3) + '">)</text>';
              if (key === 'sn' && v === 5) g += '<path class="svg-x" d="M' + (x + 1) + ' ' + (y - 12) + 'l5 -3m-5 6l5 -3"/>'; // buzz: marks on the stem
              if (key === 'sn' && v === 7) g += [14, 8].map(function (dx) { return '<ellipse class="svg-note" cx="' + (x - dx) + '" cy="' + (y - 2) + '" rx="2.4" ry="1.8"/>'; }).join('') + '<line class="svg-bar" x1="' + (x - 15) + '" x2="' + (x - 6) + '" y1="' + (y - 13) + '" y2="' + (y - 13) + '"/>'; // drag: two grace notes
              if (key === 'sn' && v === 6) g += '<ellipse class="svg-note" cx="' + (x - 9) + '" cy="' + (y - 2) + '" rx="2.6" ry="2" /><line class="svg-bar" x1="' + (x - 7) + '" x2="' + (x - 7) + '" y1="' + (y - 2) + '" y2="' + (y - 14) + '"/>'; // flam: a grace note
              if ((key === 'sn' && v === 2) || (key === 'hh' && (v === 3 || v === 6))) g += above('&gt;');
              if (key === 'hh' && v === 7) g += above('+');
              if (key === 'hh' && v === 2) g += '<circle class="svg-x" cx="' + x + '" cy="' + (yStem - 10) + '" r="2.5"/>'; // open hi-hat
              if (low === null || y > low) low = y;
            });
            if (low !== null) {
              g += '<line class="svg-bar" x1="' + (x + 3.5) + '" x2="' + (x + 3.5) + '" y1="' + low + '" y2="' + yStem + '"/>';
              xs.push(x + 3.5);
            }
          });
        });
        if (xs.length > 1) {
          for (var k = 0; k < Math.max(1, nbm); k++) g += '<line class="svg-bar" stroke-width="3" x1="' + xs[0] + '" x2="' + xs[xs.length - 1] + '" y1="' + (yStem + k * 5) + '" y2="' + (yStem + k * 5) + '"/>';
        } else if (xs.length === 1) { // a single note gets its own flag(s)
          for (var k2 = 0; k2 < nbm; k2++) g += '<path class="svg-x" d="M' + xs[0] + ' ' + (yStem + k2 * 5) + 'q6 5 4 12"/>';
        }
        var d0 = b.dv[gr[0]];
        if (gr.length === 1 && (d0 === 3 || d0 === 6) && xs.length) {
          var cs = cellsOf(b, gr[0]);
          g += '<text class="svg-tup" text-anchor="middle" x="' + (sx(cs[0]) + sx(cs[d0 - 1])) / 2 + '" y="' + (yStem - 4) + '">' + d0 + '</text>';
        }
      });
      g += '<line class="svg-bar" x1="' + (x0 + w) + '" x2="' + (x0 + w) + '" y1="' + top + '" y2="' + (top + 4 * sp) + '"/>';
      g += '<rect class="svg-hit" data-bar="' + bi + '" x="' + x0 + '" y="0" width="' + w + '" height="' + LINE_H + '"/>';
      g += '<line class="svg-play" data-bar="' + bi + '" x1="0" x2="0" y1="' + (top - 28) + '" y2="' + (top + 4 * sp + 8) + '" style="display:none" data-x0="' + (x0 + pad) + '" data-w="' + inner + '"/>';
      return g;
    }
    // the sheet as lines of n bars; scale > 1 draws bigger (the drawing is W / scale units wide)
    function sheetLines(W, n, scale, k) {
      n = n || perLine(W);
      scale = scale || 1;
      k = k || 1; // lines per page: only a page's first line is a snap point
      var out = [], VW = W / scale, H = LINE_H * scale;
      var bw = (VW - 16) / n;
      for (var i = 0; i < bars.length; i += n) {
        var g = '';
        for (var j = 0; j < n && i + j < bars.length; j++) g += barSVG(bars[i + j], i + j, 8 + j * bw, bw, i + j === 0);
        out.push('<svg class="line' + ((i / n) % k ? ' nosnap' : '') + '" data-line="' + i / n + '" viewBox="0 0 ' + VW.toFixed(1) + ' ' + LINE_H + '" height="' + H.toFixed(1) + '" xmlns="http://www.w3.org/2000/svg">' + g + '</svg>');
      }
      return { html: out, n: n, h: H };
    }
    function renderSheetInto(el, plan) {
      var W = Math.max(280, el.clientWidth || el.parentNode.clientWidth);
      var s = plan ? sheetLines(W, plan.p, plan.s, plan.k) : sheetLines(W, Math.min(perLine(W), bars.length), 1);
      var mark = el.querySelector('.drop-mark');
      el.innerHTML = s.html.join('');
      if (mark) el.appendChild(mark);
      el._perLine = s.n;
      el._lineH = s.h;
      el._k = (plan && plan.k) || 1;
    }
    var SHEET_LABEL = { lock1: '1 bar', lock2: '2 bars', all: 'All' };
    var sheetRoom = LINE_H;
    // draws the sheet in sheetRoom pixels of height (layout() works that out); returns the height it uses
    function renderSheet() {
      if (!SHEET_LABEL[opts.sheet]) opts.sheet = 'all';
      sheet.classList.toggle('locked', locked());
      $('sheetMode').textContent = SHEET_LABEL[opts.sheet];
      var W = Math.max(280, sheet.clientWidth || sheet.parentNode.clientWidth);
      var plan = sheetPlan(W, sheetRoom || LINE_H);
      renderSheetInto(sheet, plan);
      sheet.style.height = (sheetRoom ? plan.h : 0) + 'px';
      $('sheetWrap').style.display = sheetRoom ? '' : 'none';
      if ($('full').classList.contains('on')) renderSheetInto($('fullSheet'));
      renderSheetHighlight();
      renderPages();
      return plan.h;
    }
    // scroll the sheet to a bar's line when that line is (partly) out of view
    // where a line sits inside its sheet (SVG elements have no offsetTop)
    function lineTop(el, ln) { return ln.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop; }
    function sheetShowBar(bi) {
      [sheet, $('fullSheet')].forEach(function (el) {
        if (el !== sheet && !$('full').classList.contains('on')) return;
        var li = Math.floor(bi / (el._perLine || 2));
        if (el === sheet && locked()) li -= li % (el._k || 1); // page by page: the page's first line
        var ln = el.querySelector('.line[data-line="' + li + '"]');
        if (!ln) return;
        var lh = el._lineH || LINE_H, top = lineTop(el, ln), bottom = top + lh;
        if (top >= el.scrollTop - 1 && bottom <= el.scrollTop + el.clientHeight + 1) return;
        el.scrollTo({ top: el === sheet && locked() ? top : Math.max(0, top - (bottom > el.scrollTop + el.clientHeight ? el.clientHeight - lh : 0)), behavior: 'smooth' });
      });
    }
    function renderPages() {
      var lines = sheet.querySelectorAll('.line').length;
      var k = sheet._k || 1;
      lines = Math.ceil(lines / k);
      var page = Math.round(sheet.scrollTop / ((sheet._lineH || LINE_H) * k));
      var h = '';
      if (locked() && lines > 1) for (var i = 0; i < lines; i++) h += '<i class="' + (i === page ? 'on' : '') + '"></i>';
      $('pages').innerHTML = h;
    }
    sheet.addEventListener('scroll', renderPages, { passive: true });
    function renderSheetHighlight() {
      root.querySelectorAll('.svg-hit').forEach(function (r) { r.classList.toggle('cur', +r.dataset.bar === selBar); });
    }
    function sheetClick(e) {
      if (e.currentTarget._justDragged) return;
      var r = e.target.closest('.svg-hit');
      if (r) setSel(+r.dataset.bar, true);
    }
    sheet.addEventListener('click', sheetClick);
    $('fullSheet').addEventListener('click', sheetClick);
    sheetDrag(sheet);
    sheetDrag($('fullSheet'));
    $('sheetMode').onclick = function () { opts.sheet = { all: 'lock1', lock1: 'lock2', lock2: 'all' }[opts.sheet] || 'all'; saveOpts(); layout(); syncPanel(); };
    $('fullBtn').onclick = function () { $('full').classList.add('on'); renderSheetInto($('fullSheet')); renderSheetHighlight(); };
    $('fullClose').onclick = function () { $('full').classList.remove('on'); };

    // ----- bottom bar: Download, Print, Share, Clear all -----
    function snapshot() { return { lvl: lvl, bars: JSON.parse(JSON.stringify(bars)) }; }
    function title() { return $('title').value.trim(); }
    function restore(s) { lvl = s.lvl; bars.length = 0; s.bars.forEach(function (b) { bars.push(b); }); renderAll(); commit(true); }
    var toastT = 0;
    function toast(text, btn, fn) {
      var t = $('toast');
      t.firstChild.textContent = text;
      var b = t.querySelector('button');
      b.textContent = btn || '';
      b.onclick = function () { t.classList.remove('on'); if (fn) fn(); };
      t.classList.add('on');
      clearTimeout(toastT);
      toastT = setTimeout(function () { t.classList.remove('on'); }, fn ? 7000 : 2500);
    }
    // the link in Drumsheet's own format, so Share opens the groove in the real editor
    function grooveQuery() {
      var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
      // L = cells per quarter note that fits every beat; the real editor's Div is 4 * L
      var L = 1, levels = {};
      bars.forEach(function (b) { b.dv.forEach(function (d) { var cpq = (d * b.ts[1]) / 4; L = (L * cpq) / gcd(L, cpq); levels[levelOf(d, b.ts[1])] = 1; }); });
      var n0 = Object.keys(levels).length > 1, st = RES / L;
      // the base time signature: the longest bar, rounded up to quarters, when bars differ
      var meters = bars.map(function (b) { return b.ts; });
      var same = meters.every(function (t) { return t[0] === meters[0][0] && t[1] === meters[0][1]; });
      var maxQ = 0;
      meters.forEach(function (t) { maxQ = Math.max(maxQ, (t[0] * 4) / t[1]); });
      var base = same ? meters[0] : [Math.ceil(maxQ - 1e-9), 4];
      var n = Math.round(((L * 4) / base[1]) * base[0]); // slots in a bar of the base meter
      var places = function (b, fn) { var o = ''; for (var j = 0; j < n; j++) { var p = j * st; o += p < barLen(b) ? fn(b, p) : '-'; } return o; };
      var ch = function (key, v) { return v ? STATES[key][v][1] : '-'; };
      var row = function (key) { return '|' + bars.map(function (b) { return places(b, function (b, p) { return ch(key, b[key][p]); }); }).join('|') + '|'; };
      var H = '|' + bars.map(function (b) { return places(b, function (b, s) { return b.cr[s] ? ch('cr', b.cr[s]) : b.rd[s] ? ch('rd', b.rd[s]) : ch('hh', b.hh[s]); }); }).join('|') + '|';
      // the kick and the hi-hat foot share K= in a link: o kick, x hi-hat foot, X both
      var K = '|' + bars.map(function (b) { return places(b, function (b, p) { return b.kk[p] && b.hf[p] ? 'X' : b.hf[p] ? 'x' : b.kk[p] ? 'o' : '-'; }); }).join('|') + '|';
      var q = 'TimeSig=' + base.join('/') + '&Div=' + 4 * L + '&Measures=' + bars.length + '&H=' + H + '&S=' + row('sn') + '&K=' + K;
      if (bars.some(function (b) { return b.k2.some(Boolean); })) q += '&K2=' + row('k2');
      ['t1', 't2', 't3', 't4'].forEach(function (k, i) { if (bars.some(function (b) { return b[k].some(Boolean); })) q += '&T' + (i + 1) + '=' + row(k); });
      if (bars.some(function (b) { return b.sk.some(Boolean); }))
        q += '&Stickings=' + row('sk');
      if (!same) q += '&Meters=' + meters.map(function (t) { return t.join('/'); }).join(',');
      // the grid of every beat, as the real editor keeps it: per quarter note (in x/8 two eighth-note beats share one)
      if (n0) q += '&Grid=' + bars.map(function (b) {
        if (b.ts[1] === 4) return b.dv.map(function (d) { return levelOf(d, 4); }).join('.');
        var out = [];
        for (var i = 0; i < b.dv.length; i += 2) out.push(levelOf(Math.max(b.dv[i], b.dv[i + 1] || 0), 8));
        return out.join('.');
      }).join(',');
      return q.replace(/\|/g, '%7C').replace(/\+/g, '%2B');
    }
    function grooveLink() {
      var q = grooveQuery().replace('&Measures=', '&Tempo=' + bpm + '&Measures=');
      if (title()) q += '&Title=' + encodeURIComponent(title());
      return location.origin + '/?' + q;
    }
    $('title').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
    $('title').addEventListener('change', function () {
      if (HOST) HOST.setTitle(this.value.trim());
      else try { localStorage.setItem('benLabTitle', this.value); } catch (err) { /* ignore */ }
    });
    if (!HOST) try { $('title').value = localStorage.getItem('benLabTitle') || ''; } catch (err) { /* ignore */ }
    if (!HOST) {
      $('shareBtn').onclick = function () {
        var url = grooveLink();
        if (navigator.share) navigator.share({ title: (title() || 'Drum groove') + ' · Drumsheet', url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Link copied: it opens in the Drumsheet editor', '', null); });
        else prompt('Link to this groove', url);
      };
      $('printBtn').onclick = function () { document.title = title() || 'Drum groove'; window.print(); };
      $('dlBtn').onclick = function () {
        // the sheet as one picture (SVG), black on white
        var s = sheetLines(760), T = title() ? 44 : 0, H = s.html.length * LINE_H + T;
        var esc = function (t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
        var body = (T ? '<text x="380" y="30" text-anchor="middle" style="font:700 20px sans-serif;fill:#000">' + esc(title()) + '</text>' : '') +
          s.html.map(function (l, i) { return l.replace('<svg class="line"', '<svg y="' + (T + i * LINE_H) + '" width="760"'); }).join('');
        var css = '.svg-staff{stroke:#555;stroke-width:1}.svg-note{fill:#000}.svg-x{stroke:#000;stroke-width:1.6;fill:none}.svg-bar{stroke:#000;stroke-width:1.2}' +
          '.svg-num{fill:#555;font:10px sans-serif}.svg-tup{fill:#000;font:italic 700 9px Georgia,serif}.svg-ts{fill:#000;font:700 15px Georgia,serif}.svg-hit,.svg-play{display:none}';
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="' + H + '" viewBox="0 0 760 ' + H + '"><style>' + css + '</style><rect width="100%" height="100%" fill="#fff"/>' + body + '</svg>';
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        a.download = (title() || 'drum-groove').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.svg';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        toast('Sheet saved as a picture (SVG)', '', null);
      };
      var askT = 0;
      $('clearBtn').onclick = function () {
        var b = this, lbl = b.querySelector('span');
        if (!b.classList.contains('ask')) {
          b.classList.add('ask');
          lbl.textContent = 'TAP AGAIN';
          askT = setTimeout(function () { b.classList.remove('ask'); lbl.textContent = 'CLEAR ALL'; }, 3000);
          return;
        }
        clearTimeout(askT);
        b.classList.remove('ask');
        lbl.textContent = 'CLEAR ALL';
        var snap = snapshot();
        bars.length = 0;
        bars.push(emptyBar(bars[0] ? bars[0].ts : [4, 4]));
        selBar = 0;
        renderAll();
        commit(true);
        showBar(0, false);
        toast('All notes cleared', 'Undo', function () { restore(snap); });
      };
    }

    // ----- sound (the real Drumsheet drum samples) and the play clock -----
    var ac = null, bpm = 90, playing = false, startT = 0, nextStep = 0, timer = 0, noiseBuf = null;
    function ensureAudio() {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.2, ac.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
      loadKit();
    }
    // The real Drumsheet drum kit: the same samples (and notes) the main app plays
    var KIT_NOTE = {
      hh: [0, 'Gb2', 'Bb2', 'C8', 'A7', 'F5', 'E5', 'Gb2'],
      cr: [0, 'Db3', 'A3', 'E3'],
      rd: [0, 'Eb3', 'F3'],
      sn: [0, 'D2', 'Bb0', 'A0', 'Db2', 'Ab7', 'B7', 'G7', 'Bb7'],
      kk: [0, 'B1'], k2: [0, 'B1'], hf: [0, 'Ab2'],
      t1: [0, 'C3'], t2: [0, 'B2'], t3: [0, 'A2'], t4: [0, 'G2'],
    };
    var KIT_VEL = { hh: [0, 85, 85, 120, 85, 85, 120, 85], sn: [0, 85, 120, 50, 85, 85, 85, 85, 85] };
    var kit = {}, kitLoading = false;
    function loadKit() {
      var font = window.MIDI && MIDI.Soundfont && MIDI.Soundfont.gunshot;
      if (kitLoading || !font) return;
      kitLoading = true;
      var keys = {};
      Object.keys(KIT_NOTE).forEach(function (r) { KIT_NOTE[r].forEach(function (k) { if (k) keys[k] = 1; }); });
      Object.keys(keys).forEach(function (k) {
        var url = font[k];
        if (!url) return;
        var bin = atob(url.split(',')[1]), buf = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        var done = function (ab) { kit[k] = ab; };
        var pr = ac.decodeAudioData(buf.buffer, done, function () {});
        if (pr && pr.catch) pr.catch(function () {});
      });
    }
    function sample(k, t, vel) {
      var b = kit[k];
      if (!b) return false;
      var src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = b; g.gain.value = vel / 127;
      src.connect(g); g.connect(ac.destination); src.start(t);
      return true;
    }
    function kitHit(r, t, v) {
      var k = KIT_NOTE[r] && KIT_NOTE[r][v];
      if (!k || !kit[k]) return false;
      var vel = (KIT_VEL[r] && KIT_VEL[r][v]) || 85;
      sample(k, t, vel);
      return true;
    }
    var TOM_HZ = { t1: 220, t2: 170, t3: 130, t4: 95 };
    function tone(t, f, len, gain, type) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    }
    function noise(t, type, freq, len, gain) {
      var n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      n.connect(f); f.connect(g); g.connect(ac.destination); n.start(t); n.stop(t + len + 0.02);
    }
    function hit(r, t, v) {
      if (!ac) return;
      t = t || ac.currentTime;
      v = v || 1;
      if (r === 'hh' && v === 7) v = 1; // closed: the normal hi-hat sound
      if (kitHit(r, t, v)) return;
      // fallback synth, only until the samples have loaded
      if (r === 'hh' && v === 2) return noise(t, 'highpass', 6500, 0.35, 0.35);
      if (r === 'hh' && v === 3) return noise(t, 'highpass', 7000, 0.07, 0.6);
      if (r === 'hh' && v === 4) { tone(t, 560, 0.25, 0.25, 'square'); return tone(t, 845, 0.25, 0.18, 'square'); }
      if (r === 'hh' && v >= 5) return tone(t, v === 6 ? 1500 : 1000, 0.05, 0.4);
      if (r === 'rd' && v === 2) { tone(t, 2400, 0.5, 0.12); return noise(t, 'highpass', 6000, 0.3, 0.1); }
      if (r === 'cr' && v === 3) return noise(t, 'bandpass', 3000, 0.5, 0.45);
      if (r === 'sn' && v === 2) return noise(t, 'bandpass', 1800, 0.18, 1);
      if (r === 'sn' && v === 3) return noise(t, 'bandpass', 1800, 0.08, 0.18);
      if (r === 'sn' && v === 4) return noise(t, 'bandpass', 3500, 0.03, 0.8);
      if (r === 'sn' && v === 8) return noise(t, 'bandpass', 5000, 0.02, 0.7);
      if (r === 'sn' && v === 5) return noise(t, 'bandpass', 2200, 0.4, 0.35);
      if (r === 'sn' && v === 7) { [0.05, 0.025].forEach(function (d) { if (t - d > ac.currentTime) noise(t - d, 'bandpass', 1800, 0.05, 0.25); }); return noise(t, 'bandpass', 1800, 0.16, 0.7); }
      if (r === 'sn' && v === 6) { noise(t - 0.025 > ac.currentTime ? t - 0.025 : t, 'bandpass', 1800, 0.08, 0.3); return noise(t, 'bandpass', 1800, 0.16, 0.7); }
      if (r === 'hf') return noise(t, 'highpass', 6000, 0.04, 0.3);
      if (r === 'k2') r = 'kk';
      var g = ac.createGain();
      g.connect(ac.destination);
      if (r === 'kk' || TOM_HZ[r]) {
        var o = ac.createOscillator();
        var f0 = r === 'kk' ? 140 : TOM_HZ[r] * 1.4, f1 = r === 'kk' ? 45 : TOM_HZ[r];
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
        g.gain.setValueAtTime(r === 'kk' ? 0.9 : 0.6, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (r === 'kk' ? 0.25 : 0.35));
        o.connect(g); o.start(t); o.stop(t + 0.4);
      } else {
        var n = ac.createBufferSource();
        n.buffer = noiseBuf;
        var f = ac.createBiquadFilter();
        f.type = r === 'sn' ? 'bandpass' : 'highpass';
        f.frequency.value = r === 'sn' ? 1800 : r === 'rd' ? 5000 : r === 'cr' ? 4000 : 7000;
        var len = r === 'hh' ? 0.05 : r === 'rd' ? 0.6 : r === 'cr' ? 1.1 : 0.16;
        g.gain.setValueAtTime(r === 'hh' ? 0.35 : r === 'rd' ? 0.18 : r === 'cr' ? 0.3 : 0.7, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        n.connect(f); f.connect(g); n.start(t); n.stop(t + len + 0.02);
      }
    }
    function stepDur() { return 60 / bpm / RES; }
    function barStart(bi) { var t = 0; for (var i = 0; i < bi; i++) t += barLen(bars[i]); return t; }
    function totalLen() { return barStart(bars.length); }
    // a moment of the groove (in places) -> which bar, and where in it
    function locate(i) {
      i = i % totalLen();
      for (var bi = 0; bi < bars.length; bi++) { var l = barLen(bars[bi]); if (i < l) return { bar: bi, p: i }; i -= l; }
      return { bar: 0, p: 0 };
    }
    function schedule() {
      while (startT + nextStep * stepDur() < ac.currentTime + 0.12) {
        var t = startT + nextStep * stepDur(), at = locate(nextStep), b = bars[at.bar];
        if (b) KEYS.forEach(function (k) { if (b[k][at.p] && k !== 'sk' && !muted[k]) hit(k, t, b[k][at.p]); });
        nextStep++;
      }
    }
    function togglePlay() {
      if (HOST) { HOST.togglePlay(); return; }
      ensureAudio();
      playing = !playing;
      $('play').innerHTML = $('play2').innerHTML = playing ? '&#10073;&#10073;' : '&#9654;';
      if (playing) {
        followPaused = false; updFollowBtn();
        nextStep = barStart(selBar);
        startT = ac.currentTime + 0.06 - nextStep * stepDur();
        lastBar = -1;
        timer = setInterval(schedule, 25);
        schedule();
        requestAnimationFrame(frame);
      } else {
        clearInterval(timer);
        cur.step = -1;
        markPlaying();
      }
    }
    if (!HOST) {
      $('play').onclick = togglePlay;
      $('slower').onclick = function () { setBpm(bpm - 5); };
      $('faster').onclick = function () { setBpm(bpm + 5); };
    }
    $('play2').onclick = togglePlay;
    function setBpm(v) {
      v = Math.max(40, Math.min(220, v));
      if (playing) { var pos = (ac.currentTime - startT) / stepDur(); bpm = v; startT = ac.currentTime - pos * stepDur(); } else bpm = v;
      $('bpm').textContent = bpm;
    }

    // on the main page its own player plays the groove: it tells where it is (bar, part of the bar)
    function hostPos(bi, frac) {
      var b = bars[bi];
      if (!b) return;
      if (!playing) { playing = true; followPaused = false; updFollowBtn(); lastBar = -1; $('play2').innerHTML = '&#10073;&#10073;'; }
      var pos = Math.max(0, Math.min(0.99999, frac)) * barLen(b), p = Math.floor(pos);
      var u = U(b), bt = Math.min(nBeats(b) - 1, Math.floor(p / u)), cw = u / b.dv[bt];
      cur.bar = bi;
      cur.step = bt * u + Math.floor((p - bt * u) / cw) * cw;
      cur.pos = pos;
      markPlaying();
      sheetPlayhead();
      if (follow && !followPaused) followPlayhead((pos - cur.step) / cw);
    }
    function hostStop() {
      if (!playing) return;
      playing = false;
      $('play2').innerHTML = '&#9654;';
      cur.step = -1;
      markPlaying();
    }
    var lastBar = -1;
    function frame() {
      if (!playing) return;
      var pos = Math.max(0, (ac.currentTime - startT) / stepDur());
      var at = locate(Math.floor(pos)), frac = pos - Math.floor(pos), b = bars[at.bar];
      cur.bar = at.bar;
      var p = at.p, u = U(b), bt = Math.floor(p / u), cw = u / b.dv[bt];
      cur.step = bt * u + Math.floor((p % u) / cw) * cw; // the beat's own cell that holds this moment
      cur.pos = p + frac;
      markPlaying();
      sheetPlayhead();
      if (follow && !followPaused) followPlayhead((p - cur.step + frac) / cw);
      requestAnimationFrame(frame);
    }
    var lastMarked = '';
    function markPlaying() {
      var key = cur.step < 0 ? '' : cur.bar + ':' + cur.step;
      if (key === lastMarked) return;
      lastMarked = key;
      root.querySelectorAll('.step.now, .st.now').forEach(function (el) { el.classList.remove('now'); });
      if (cur.step < 0) {
        root.querySelectorAll('.svg-play').forEach(function (l) { l.style.display = 'none'; });
        where('Bar ' + (selBar + 1));
        return;
      }
      root.querySelectorAll('.step[data-bar="' + cur.bar + '"][data-s="' + cur.step + '"], .st[data-bar="' + cur.bar + '"][data-s="' + cur.step + '"]').forEach(function (el) { el.classList.add('now'); });
      where('Bar ' + (cur.bar + 1) + ' · beat ' + (Math.floor(cur.step / U(bars[cur.bar])) + 1));
    }
    function sheetPlayhead() {
      root.querySelectorAll('.svg-play').forEach(function (l) {
        if (+l.dataset.bar !== cur.bar) { l.style.display = 'none'; return; }
        var x = +l.dataset.x0 + (cur.pos / barLen(bars[cur.bar])) * +l.dataset.w;
        l.setAttribute('x1', x); l.setAttribute('x2', x);
        l.style.display = '';
      });
    }
    function followPlayhead(frac) {
      if (cur.bar !== lastBar) {
        lastBar = cur.bar;
        setSel(cur.bar, false);
        if (opts.bars === 'vertical') showBar(cur.bar, true);
        [sheet, $('fullSheet')].forEach(function (el) {
          if (el === $('fullSheet') && !$('full').classList.contains('on')) return;
          var li = Math.floor(cur.bar / (el._perLine || 2));
          if (el === sheet && locked()) li -= li % (el._k || 1);
          var ln = el.querySelector('.line[data-line="' + li + '"]');
          if (!ln) return;
          var lt = lineTop(el, ln);
          if (el === sheet && locked()) { el.scrollTo({ top: lt, behavior: 'smooth' }); return; }
          if (lt < el.scrollTop || lt + (el._lineH || LINE_H) > el.scrollTop + el.clientHeight) el.scrollTo({ top: Math.max(0, lt - 10), behavior: 'smooth' });
        });
      }
      var sc = opts.bars === 'vertical' ? editor.querySelector('.hscroll[data-bar="' + cur.bar + '"]') : editor.querySelector('.hscroll');
      if (!sc) return;
      var st = sc.querySelector('.step[data-bar="' + cur.bar + '"][data-s="' + cur.step + '"]');
      if (!st) return;
      var x = st.offsetLeft + frac * (st.offsetWidth + 2);
      var vis0 = sc.scrollLeft + 54, vis1 = sc.scrollLeft + sc.clientWidth;
      if (opts.beats === 'free') {
        sc.scrollLeft = Math.max(0, x - 54 - (sc.clientWidth - 54) / 3); // glide: the playhead stays a third into the screen
      } else if (x + st.offsetWidth > vis1 - 4 || x < vis0) {
        var beat = st.parentNode;
        if (opts.beats === 'snap2') {
          var bs = Array.prototype.slice.call(beat.parentNode.children);
          var bi = bs.indexOf(beat);
          if (bi % 2) beat = bs[bi - 1];
        }
        sc.scrollTo({ left: beat.offsetLeft - 54, behavior: 'smooth' });
      }
    }

    // ----- views panel -----
    function syncPanel() {
      root.querySelectorAll('.seg-ctl').forEach(function (c) {
        var val = c.dataset.opt === 'editor' ? 'new' : opts[c.dataset.opt];
        c.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', val === b.dataset.v); });
      });
    }
    root.querySelectorAll('.seg-ctl').forEach(function (c) {
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (c.dataset.opt === 'editor') { if (HOST) HOST.setEditor(b.dataset.v); return; }
        opts[c.dataset.opt] = b.dataset.v;
        saveOpts();
        syncPanel();
        renderAll();
        showBar(selBar, false);
      });
    });
    function openPanel(on) { $('panel').classList.toggle('on', on); $('panelBg').classList.toggle('on', on); }
    root.querySelectorAll('.viewsBtn').forEach(function (b) { b.onclick = function () { openPanel(true); }; });
    // full screen: hides the browser's own bars (Android Chrome); not offered where it does not exist (iPhone)
    var de = document.documentElement;
    var canFs = !!(de.requestFullscreen || de.webkitRequestFullscreen);
    root.querySelectorAll('.fsbtn').forEach(function (b) {
      if (!canFs) { b.remove(); return; }
      b.onclick = function () {
        if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' });
      };
    });
    document.addEventListener('fullscreenchange', function () {
      root.querySelectorAll('.fsbtn').forEach(function (b) { b.classList.toggle('on', !!document.fullscreenElement); });
      setTimeout(renderAll, 200);
    });
    $('panelClose').onclick = $('panelBg').onclick = function () { openPanel(false); };

    function placeSheetBar() {
      if (HOST) { root.style.height = Math.max(160, window.innerHeight - HOST.chromeHeight()) + 'px'; return; }
      var bar = root.querySelector('.sheet-bar'), mid = $('transportMid');
      if (landMQ.matches) { if (bar.parentNode !== mid) mid.appendChild(bar); }
      else if (bar.parentNode !== $('sheetWrap')) $('sheetWrap').insertBefore(bar, sheet);
    }
    function renderAll() { layout(); }
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(renderAll, 150); });
    // a short screen on its side: once, point at full screen (where the browser offers it)
    var fsTipped = false;
    function fsTip() {
      if (fsTipped || document.fullscreenElement || !root.querySelector('.fsbtn')) return;
      fsTipped = true;
      setTimeout(function () { toast('Short on room: the full-screen button next to Full gives the sheet and the editor more space', '', null); }, 600);
    }
    // ----- the main page: its groove in, every change out -----
    function preview(r, v) {
      if (HOST) return HOST.preview(r, v);
      ensureAudio();
      hit(r, ac.currentTime, v);
    }
    function commit(structural) { if (HOST) HOST.changed(!!structural); }
    // a Drumsheet link (or its ?query) -> bars; null when it holds no groove
    function parseLink(url) {
      var q = String(url || ''), qi = q.indexOf('?');
      if (qi >= 0) q = q.slice(qi + 1);
      var P = {};
      q.split('&').forEach(function (kv) {
        var i = kv.indexOf('=');
        if (i < 0) return;
        var k = kv.slice(0, i), v = kv.slice(i + 1);
        try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* keep it as it is */ }
        P[k] = v;
      });
      if (!P.H && !P.S && !P.K) return null;
      var ts0 = (P.TimeSig || '4/4').split('/').map(Number);
      if (!(ts0[0] > 0 && (ts0[1] === 4 || ts0[1] === 8 || ts0[1] === 2 || ts0[1] === 16))) ts0 = [4, 4];
      var div = +P.Div || 16, L = div / 4; // cells per quarter note
      var lines = {}, nBars = 0;
      ['H', 'S', 'K', 'K2', 'T1', 'T2', 'T3', 'T4', 'Stickings'].forEach(function (k) {
        if (!P[k]) return;
        var parts = P[k].split('|').filter(function (x, i, a) { return !(x === '' && (i === 0 || i === a.length - 1)); });
        lines[k] = parts;
        nBars = Math.max(nBars, parts.length);
      });
      nBars = Math.max(1, Math.min(+P.Measures || nBars, nBars || 1));
      var meters = P.Meters ? P.Meters.split(',').map(function (m) { var t = m.split('/').map(Number); return t[0] > 0 && t[1] > 0 ? t : null; }) : [];
      var grid = P.Grid ? P.Grid.split(',').map(function (s) { return s.split('.'); }) : [];
      var out = [], levels = {};
      var LET = {};
      Object.keys(STATES).forEach(function (k) { LET[k] = {}; STATES[k].forEach(function (st, v) { if (st) LET[k][st[1]] = v; }); });
      for (var m = 0; m < nBars; m++) {
        var ts = meters[m] || ts0;
        if (ts[1] !== 4 && ts[1] !== 8) ts = [Math.max(1, Math.round((ts[0] * 4) / ts[1])), 4];
        var b = { ts: [ts[0], ts[1]], dv: [] };
        KEYS.forEach(function (k) { b[k] = new Array(barLen(b)).fill(0); });
        var st = RES / L, len = barLen(b), hits = [];
        var put = function (k, j, v) { var p = Math.round(j * st); if (p < len && v) { b[k][p] = v; hits.push(p); } };
        var row = function (key) { return (lines[key] && lines[key][m]) || ''; };
        row('H').split('').forEach(function (c, j) {
          if (c === '-') return;
          if (c === 'c' || c === 'C' || c === 's') put('cr', j, LET.cr[c]);
          else if (c === 'r' || c === 'b') put('rd', j, LET.rd[c]);
          else put('hh', j, LET.hh[c] || 1);
        });
        row('S').split('').forEach(function (c, j) { if (c !== '-') put('sn', j, LET.sn[c] || 1); });
        row('K').split('').forEach(function (c, j) {
          if (c === '-') return;
          if (c === 'x' || c === 'X') put('hf', j, 1);
          if (c !== 'x') put('kk', j, 1);
        });
        row('K2').split('').forEach(function (c, j) { if (c !== '-') put('k2', j, 1); });
        ['T1', 'T2', 'T3', 'T4'].forEach(function (T, i) { row(T).split('').forEach(function (c, j) { if (c !== '-') put('t' + (i + 1), j, 1); }); });
        row('Stickings').split('').forEach(function (c, j) { if (c !== '-') put('sk', j, LET.sk[c] || LET.sk[c.toUpperCase()] || LET.sk[c.toLowerCase()] || 0); });
        // every beat: its grid from &Grid=, else the coarsest one that holds its notes
        var u = U(b);
        for (var bt = 0; bt < nBeats(b); bt++) {
          var want = grid[m] && grid[m][ts[1] === 8 ? Math.floor(bt / 2) : bt], d = want ? dFor(want, ts[1]) : null;
          if (!d) {
            var opts2 = ts[1] === 4 ? [1, 2, 4, 3, 6, 8] : [1, 2, 4];
            var base = Math.max(1, Math.round((L * 4) / ts[1])); // the link's own grid in this beat
            // a link with one grid for everything (16ths...): its beats keep it; a mixed one (Div=48): 16ths
            // first, else what holds the notes
            var order = opts2.indexOf(base) >= 0 ? opts2 : ts[1] === 4 ? [4, 3, 6, 8, 2, 1] : [2, 4, 1];
            d = order.filter(function (x) { return hits.every(function (p) { return p < bt * u || p >= (bt + 1) * u || ((p - bt * u) % (u / x)) === 0; }); })[0];
            if (!d) d = ts[1] === 4 ? 8 : 4;
            // keep the link's grid when it is finer, so an empty 16th bar stays a 16th bar
            if (opts2.indexOf(base) >= 0 && base > d && (base % d === 0)) d = base;
          }
          b.dv.push(d);
          levels[levelOf(d, ts[1])] = (levels[levelOf(d, ts[1])] || 0) + 1;
        }
        for (var bt2 = 0; bt2 < nBeats(b); bt2++) snapBeat(b, bt2, { moved: 0, merged: 0 });
        out.push(b);
      }
      var top = Object.keys(levels).sort(function (a, c) { return levels[c] - levels[a]; })[0] || '16';
      return { bars: out, lvl: top, title: P.Title || '' };
    }
    // replace the groove with one from the main page (a library groove, undo, clear all...)
    function load(url, fresh) {
      var g = parseLink(url);
      if (!g) return false;
      bars.length = 0;
      g.bars.forEach(function (b) { bars.push(b); });
      lvl = g.lvl;
      if (fresh) Object.keys(showGrp).forEach(function (k) { showGrp[k] = showGrp[k] || hasGrp(k); });
      if (selBar >= bars.length) selBar = bars.length - 1;
      if (document.activeElement !== $('title')) $('title').value = HOST ? HOST.title() : g.title;
      closeBeatMenu();
      renderAll();
      return true;
    }
    function openPanel2(on) { syncPanel(); openPanel(on); }

    if (HOST) load(HOST.url(), true);
    syncPanel();
    renderAll();
    updFollowBtn();
    var api = { load: load, query: grooveQuery, playPos: hostPos, playStop: hostStop, openPanel: openPanel2, renderAll: renderAll, bars: bars, opts: opts,
      state: function () { return { selBar: selBar, cur: cur, playing: playing, lvl: lvl, muted: muted, showGrp: showGrp }; } };
    if (HOST) return api;
    window.benLab = { kitSize: function () { return Object.keys(kit).length; }, opts: opts, bars: bars, renderAll: renderAll, togglePlay: togglePlay, setGrid: setGrid, link: grooveLink,
      setBeatGrid: setBeatGrid, setMeter: setMeter, parse: parseLink, load: load, state: function () { return { selBar: selBar, cur: cur, playing: playing, lvl: lvl }; } };
    return api;
  };
})();
