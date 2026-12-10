/* ============================================================================
   AMOR — bouquet.js
   Port web del "Blooming 3D ASCII Flower Bouquet" (ascii_flower.py).
   Renderiza el ramo en un <canvas> con glifos coloreados (z-buffer).
   Respeta prefers-reduced-motion y pausa fuera de vista / pestaña oculta.
   ========================================================================== */
(function () {
  "use strict";

  var A = window.AMOR || {};
  var reduceMotion = A.reduceMotion || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- PRNG determinista (seed) ---------- */
  function mkRand(seed) {
    var s = seed >>> 0;
    return function () {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function rndRange(rnd, a, b) { return a + (b - a) * rnd(); }
  function rndChoice(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }

  /* ---------- math vec3 ---------- */
  function norm(v) {
    var m = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]) || 1;
    return [v[0]/m, v[1]/m, v[2]/m];
  }
  function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function add(p,d,k){ return [p[0]+d[0]*k, p[1]+d[1]*k, p[2]+d[2]*k]; }

  /* ---------- paletas (xterm-256 ids) ---------- */
  var WHITE = [244,248,251,254,255,231];
  var PINK = [125,162,168,205,211,218,225];
  var RED = [52,88,124,160,196,203];
  var PURPLE = [54,91,97,134,140,183];
  var YELLOW = [136,178,214,220,226,229];
  var ORANGE = [130,166,202,208,214,216];
  var GOLD_CENTER = [94,136,178,214,220];
  var DARK_CENTER = [52,58,94,130,136];
  var GREENS = [22,28,28,34,35,71,77,114];
  var PAPER = [101,144,187,223,230,231];
  var RIBBON = [88,125,161,197,204,211];
  var HEART_COLORS = [161,197,204,205,211,218];
  var MSG_COLORS = [161,168,205,211,218,225,218,211,205,168];

  var SHADE = ".:-=+*%@";
  var PETAL_SHADE = "+*#%";

  var DISC_TYPES = [
    [WHITE, GOLD_CENTER, 13],
    [PINK, GOLD_CENTER, 8],
    [RED, DARK_CENTER, 6],
    [PURPLE, GOLD_CENTER, 7],
    [YELLOW, DARK_CENTER, 12],
    [ORANGE, DARK_CENTER, 9]
  ];
  var TULIP_COLORS = [RED, PINK, YELLOW];
  var TULIP_SLOTS = {3:true, 8:true};

  var FPS = 24;
  var SPIN_SPEED = 0.6;
  var TILT = 0.30;
  var CAM_DIST = 4.0;
  var PIVOT_Y = 0.2;
  var NUM_HEARTS = 18;

  var _L = norm([-0.45, 0.6, 0.66]);
  var LX = _L[0], LY = _L[1], LZ = _L[2];

  /* ---------- xterm 256 -> rgb ---------- */
  var _xtermCache = {};
  function xterm256(n) {
    n = n|0;
    if (_xtermCache[n]) return _xtermCache[n];
    var r,g,b;
    if (n < 16) {
      var base = [[0,0,0],[128,0,0],[0,128,0],[128,128,0],[0,0,128],[128,0,128],[0,128,128],[192,192,192],
                  [128,128,128],[255,0,0],[0,255,0],[255,255,0],[0,0,255],[255,0,255],[0,255,255],[255,255,255]];
      r=base[n][0]; g=base[n][1]; b=base[n][2];
    } else if (n >= 16 && n <= 231) {
      var idx = n - 16;
      var levels = [0,95,135,175,215,255];
      r = levels[Math.floor(idx/36)%6];
      g = levels[Math.floor(idx/6)%6];
      b = levels[idx%6];
    } else {
      var gr = 8 + (n - 232) * 10;
      r=g=b=gr;
    }
    var rgb = "rgb(" + r + "," + g + "," + b + ")";
    _xtermCache[n] = rgb;
    return rgb;
  }

  /* ---------- scene ---------- */
  function buildScene() {
    var rnd = mkRand(21);
    var pts = [];
    var neck = [0.0, -0.12, 0.0];
    var C = [0.0, 0.12, 0.0];
    var D = 0.64;
    var N = 10;
    var golden = Math.PI * (3 - Math.sqrt(5));
    var heads = [];
    for (var i = 0; i < N; i++) {
      var elv = (88 - 60 * Math.sqrt(i / (N - 1))) * Math.PI / 180;
      var az = i * golden;
      var d = norm([Math.cos(elv) * Math.cos(az), Math.sin(elv), Math.cos(elv) * Math.sin(az)]);
      var pos = add(C, d, D * rndRange(rnd, 0.92, 1.05));
      heads.push([pos, d]);
    }

    var flowers = [];
    var disc_i = 0;
    for (var idx = 0; idx < heads.length; idx++) {
      var posh = heads[idx][0], axis = heads[idx][1];
      var base = add(posh, axis, -0.03);
      for (var j = 0; j < 70; j++) {
        var t = j / 69;
        var p = [base[0] + (neck[0]-base[0])*t, base[1] + (neck[1]-base[1])*t, base[2] + (neck[2]-base[2])*t];
        pts.push([p[0], p[1], p[2], axis[0], 0.0, axis[2], GREENS, -0.15, true, null]);
      }
      if (TULIP_SLOTS[idx]) {
        var n_t = 0; for (var k in TULIP_SLOTS) { if (Number(k) < idx) n_t++; }
        flowers.push([posh, "tulip", TULIP_COLORS[n_t % TULIP_COLORS.length], null, 0, 0.11, rndRange(rnd,0,6.28)]);
      } else {
        var dt = DISC_TYPES[disc_i % DISC_TYPES.length];
        disc_i++;
        flowers.push([posh, "disc", dt[0], dt[1], dt[2], rndRange(rnd,0.12,0.14), rndRange(rnd,0,6.28)]);
      }
    }

    // paper wrap
    var y0=-0.20, y1=0.30, r0=0.06, r1=0.36;
    var kk = (r1-r0)/(y1-y0);
    var rings = 50;
    for (var i = 0; i < rings; i++) {
      var tt = i/(rings-1);
      var rr = r0 + (r1-r0)*tt;
      var count = Math.max(8, Math.floor(170*rr));
      for (var j = 0; j < count; j++) {
        var ph = (j + rnd()) / count * 2*Math.PI;
        var c = Math.cos(ph), s = Math.sin(ph);
        var yy = y0 + (y1-y0)*tt;
        if (tt > 0.9) yy += 0.03 * Math.sin(9*ph);
        var fold = 0.3 * (Math.abs(Math.sin(5*ph)) - 0.6);
        var nn = norm([c, -kk, s]);
        pts.push([rr*c, yy, rr*s, nn[0], nn[1], nn[2], PAPER, fold, false, null]);
      }
    }

    // bottom stems
    for (var i = 0; i < 7; i++) {
      var a = i/7 * 2*Math.PI;
      var sx = 0.025*Math.cos(a), sz = 0.025*Math.sin(a);
      for (var j = 0; j < 40; j++) {
        var tt = j/39;
        pts.push([sx*(1+1.2*tt), -0.20 - 0.30*tt, sz*(1+1.2*tt), Math.cos(a), 0.0, Math.sin(a), GREENS, -0.1, true, null]);
      }
    }

    // ribbon
    var by = -0.12;
    var br = r0 + kk*(by-y0) + 0.01;
    for (var j = 0; j < 90; j++) {
      var ph = j/90 * 2*Math.PI;
      for (var di = 0; di < 3; di++) {
        var dy = [-0.012, 0.0, 0.012][di];
        pts.push([br*Math.cos(ph), by+dy, br*Math.sin(ph), Math.cos(ph), 0.0, Math.sin(ph), RIBBON, 0.0, false, null]);
      }
    }
    var knot = [0.0, by, br+0.01];
    var sides = [-1, 1];
    for (var si = 0; si < sides.length; si++) {
      var side = sides[si];
      for (var j = 0; j < 70; j++) {
        var a = j/70 * 2*Math.PI;
        var lx = side*(0.07 + 0.07*Math.cos(a));
        var ly = 0.04*Math.sin(a) + 0.02*(0.07 + 0.07*Math.cos(a))/0.14;
        for (var fi = 0; fi < 2; fi++) {
          var fill = [1.0, 0.7][fi];
          pts.push([knot[0]+lx*fill, knot[1]+ly*fill, knot[2]+0.01, side*0.3, 0.2, 0.93, RIBBON, 0.1, true, null]);
        }
      }
      for (var j = 0; j < 30; j++) {
        var tt = j/29;
        pts.push([knot[0]+side*0.06*tt, knot[1]-0.15*tt, knot[2]+0.015, side*0.2, 0.0, 0.98, RIBBON, -0.05 + 0.05*Math.sin(tt*9), true, null]);
      }
    }
    var dxs = [-0.01, 0.0, 0.01];
    for (var i = 0; i < dxs.length; i++) pts.push([dxs[i], by, knot[2]+0.02, 0,0,1, RIBBON, 0.2, true, "@"]);

    // baby's breath
    var babies = [];
    for (var i = 0; i < 90; i++) {
      var a = rnd() * 2*Math.PI;
      var elv = rndRange(rnd,0.3,1.4);
      var rr = rndRange(rnd,0.40,0.58);
      babies.push([rr*Math.cos(a)*Math.cos(elv), C[1]+rr*Math.sin(elv), rr*Math.sin(a)*Math.cos(elv), rndRange(rnd,0,6.28)]);
    }
    // sparkles
    var sparkles = [];
    for (var i = 0; i < 30; i++) {
      var a = rnd()*2*Math.PI;
      var rr = rndRange(rnd,0.75,0.95);
      sparkles.push([rr*Math.cos(a), rndRange(rnd,-0.3,1.0), rr*Math.sin(a), rndRange(rnd,0,6.28), rndRange(rnd,1.5,4.0)]);
    }
    return {pts:pts, flowers:flowers, babies:babies, sparkles:sparkles};
  }

  function updateHearts(hearts, dt, rnd) {
    while (hearts.length < NUM_HEARTS) {
      hearts.push([rnd(), 1.0 + rnd(), rndRange(rnd,0.03,0.08), rndRange(rnd,0,6.28), rndChoice(rnd, HEART_COLORS)]);
    }
    for (var i = 0; i < hearts.length; i++) {
      var h = hearts[i];
      h[1] -= h[2] * dt;
      if (h[1] < 0) { h[0]=rnd(); h[1]=1.0; h[4]=rndChoice(rnd, HEART_COLORS); }
    }
  }

  function renderFrame(scene, t, cols, rows, hearts, message) {
    var pts = scene.pts, flowers = scene.flowers, babies = scene.babies, sparkles = scene.sparkles;
    var chars = [];
    var colors = [];
    var zbuf = [];
    for (var r = 0; r < rows; r++) {
      var cr = [], co = [], zb = [];
      for (var c = 0; c < cols; c++) { cr.push(" "); co.push(0); zb.push(-1e9); }
      chars.push(cr); colors.push(co); zbuf.push(zb);
    }

    var view_rows = rows - 2;
    var scale = Math.max(1.0, Math.min((view_rows - 2) / 1.45, (cols - 2) / 2.7));
    var sx_scale = scale * 2.0;
    var cx = cols / 2;
    var cy = 1 + 0.78 * scale;

    var ang = t * SPIN_SPEED;
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var ct = Math.cos(TILT), st = Math.sin(TILT);

    function project(x,y,z){
      var xr = x*ca - z*sa;
      var zr = x*sa + z*ca;
      var yp = y - PIVOT_Y;
      var yt = yp*ct - zr*st;
      var zt = yp*st + zr*ct;
      var f = CAM_DIST / (CAM_DIST - zt);
      return [Math.floor(cx + xr*f*sx_scale), Math.floor(cy - yt*f*scale), zt];
    }
    function projectF(x,y,z){
      var xr = x*ca - z*sa;
      var zr = x*sa + z*ca;
      var yp = y - PIVOT_Y;
      var yt = yp*ct - zr*st;
      var zt = yp*st + zr*ct;
      var f = CAM_DIST / (CAM_DIST - zt);
      return [cx + xr*f*sx_scale, cy - yt*f*scale, zt, f];
    }
    function plot(col,row,z,ch,color){
      row = row|0; col = col|0;
      if (row >= 0 && row < view_rows && col >= 0 && col < cols && z > zbuf[row][col]) {
        zbuf[row][col] = z; chars[row][col] = ch; colors[row][col] = color;
      }
    }

    // hearts
    for (var i = 0; i < hearts.length; i++) {
      var h = hearts[i];
      var hx=h[0], hy=h[1], phase=h[3], color=h[4];
      var col = Math.floor((hx + 0.015*Math.sin(t*1.2 + phase)) * cols) % cols;
      if (col < 0) col += cols;
      plot(col, Math.floor(hy * view_rows), -50, "\u2665", color);
    }

    // points
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var x=p[0],y=p[1],z=p[2],nx=p[3],ny=p[4],nz=p[5],pal=p[6],tone=p[7],two_sided=p[8],override=p[9];
      var pr = project(x,y,z);
      var colp=pr[0], rowp=pr[1], zt=pr[2];
      var nxr = nx*ca - nz*sa;
      var nzr = nx*sa + nz*ca;
      var nyt = ny*ct - nzr*st;
      var nzt = ny*st + nzr*ct;
      var dot = nxr*LX + nyt*LY + nzt*LZ;
      if (two_sided && dot < 0) dot = -dot * 0.55;
      var b = 0.25 + 0.75*Math.max(0.0,dot) + tone;
      b = Math.min(0.999, Math.max(0.0,b));
      var ch = override || SHADE.charAt(Math.floor(b * SHADE.length));
      plot(colp, rowp, zt, ch, pal[Math.floor(b * pal.length)]);
    }

    // flowers
    for (var i = 0; i < flowers.length; i++) {
      var fl = flowers[i];
      var fpos=fl[0], kind=fl[1], pal=fl[2], cpal=fl[3], n_pet=fl[4], R=fl[5], seed=fl[6];
      var pf = projectF(fpos[0], fpos[1], fpos[2]);
      var fx=pf[0], fy=pf[1], zt=pf[2], fsc=pf[3];
      var rx = R * fsc * sx_scale;
      var ry = R * fsc * scale;
      var dim = -0.4 * (1 - Math.min(1.0, Math.max(0.0, (zt + 0.6) / 1.2)));
      var rot = seed + ang * 0.7;
      var rowStart = Math.floor(fy - ry) - 1;
      var rowEnd = Math.floor(fy + ry) + 2;
      var colStart = Math.floor(fx - rx) - 1;
      var colEnd = Math.floor(fx + rx) + 2;
      for (var row = rowStart; row <= rowEnd; row++) {
        var dy = (row + 0.5 - fy) / ry;
        for (var col = colStart; col <= colEnd; col++) {
          var dx = (col + 0.5 - fx) / rx;
          if (kind === "disc") {
            var s = Math.sqrt(dx*dx + dy*dy);
            if (s > 1.0) continue;
            if (s < 0.3) {
              var bb = 0.55 - 0.35*dx - 0.35*dy + dim;
              bb = Math.min(0.999, Math.max(0.0, bb));
              plot(col, row, zt + 0.06, s < 0.17 ? "@" : "o", cpal[Math.floor(bb*cpal.length)]);
              continue;
            }
            var ph = Math.atan2(dy, dx);
            var reach = 0.32 + 0.68 * Math.pow(Math.abs(Math.cos(n_pet*(ph+rot)/2)), 0.7);
            if (s > reach) continue;
            var edge = (s > reach - 0.14) ? -0.22 : 0.0;
            var bb2 = 0.62 - 0.22*dx - 0.28*dy + 0.12*s + edge + dim;
            bb2 = Math.min(0.999, Math.max(0.0, bb2));
            plot(col, row, zt + 0.04*(1-s), PETAL_SHADE.charAt(Math.floor(bb2*PETAL_SHADE.length)), pal[Math.floor(bb2*pal.length)]);
          } else {
            var v = (1 - dy) / 2;
            if (v < 0 || v > 1) continue;
            var hw = 0.62 * Math.sin(Math.PI * 0.5 * Math.min(1.0, v*1.5 + 0.05));
            if (hw <= 0 || Math.abs(dx) > hw) continue;
            var xn = dx / hw;
            if (v > 0.72 + 0.28 * Math.pow(Math.cos(1.5*Math.PI*xn), 2)) continue;
            var seam = (Math.abs(Math.abs(xn) - 0.33) < 0.12 && v > 0.3) ? -0.25 : 0.0;
            var bb3 = 0.55 - 0.3*xn + 0.1*v + seam + dim;
            bb3 = Math.min(0.999, Math.max(0.0, bb3));
            plot(col, row, zt + 0.03, PETAL_SHADE.charAt(Math.floor(bb3*PETAL_SHADE.length)), pal[Math.floor(bb3*pal.length)]);
          }
        }
      }
    }

    // babies
    for (var i = 0; i < babies.length; i++) {
      var bbp = babies[i];
      var prb = project(bbp[0], bbp[1], bbp[2]);
      var star = Math.sin(t*2 + bbp[3]) > 0.6;
      plot(prb[0], prb[1], prb[2] + 0.02, star ? "*" : "\u00b7", star ? 231 : 255);
    }
    // sparkles
    for (var i = 0; i < sparkles.length; i++) {
      var sp = sparkles[i];
      var prs = project(sp[0], sp[1], sp[2]);
      var tw = Math.sin(t*sp[4] + sp[3]);
      if (tw > 0.85) plot(prs[0], prs[1], prs[2], "*", 231);
      else if (tw > 0.4) plot(prs[0], prs[1], prs[2], "+", 225);
      else if (tw > 0.0) plot(prs[0], prs[1], prs[2], "\u00b7", 218);
    }

    // message
    var mrow = rows - 2;
    if (mrow >= 0 && message) {
      var start = Math.max(0, Math.floor((cols - message.length) / 2));
      var shift = Math.floor(t * 6);
      for (var i = 0; i < message.length; i++) {
        var cc = start + i;
        if (cc < cols) {
          chars[mrow][cc] = message.charAt(i);
          colors[mrow][cc] = MSG_COLORS[(i + shift) % MSG_COLORS.length];
        }
      }
    }

    return {chars:chars, colors:colors, rows:rows, cols:cols};
  }

  function drawToCanvas(canvas, frame, fontSize, cellW, cellH) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.font = fontSize + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    for (var r = 0; r < frame.rows; r++) {
      var rowChars = frame.chars[r];
      var rowCols = frame.colors[r];
      for (var c = 0; c < frame.cols; c++) {
        var ch = rowChars[c];
        if (ch === " ") continue;
        var colorId = rowCols[c] || 231;
        ctx.fillStyle = xterm256(colorId);
        ctx.fillText(ch, c * cellW, r * cellH);
      }
    }
  }

  function mount() {
    var canvas = document.getElementById("bouquetCanvas");
    if (!canvas) return;
    var container = canvas.parentElement;
    var scene = buildScene();
    var hearts = [];
    var rnd = mkRand(7); // for hearts runtime
    var start = null;
    var last = 0;
    var raf = null;
    var visible = true;
    var inView = true;

    var cfg = (window.AMOR_CONFIG || {});
    var message = (cfg.home && cfg.home.bouquetMessage) || "para vos \u2665";

    function sizeCanvas() {
      var rect = container.getBoundingClientRect();
      var cssW = Math.max(240, Math.floor(rect.width));
      var cssH = Math.max(260, Math.floor(rect.height));
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      canvas.style.width = cssW + "px";
      canvas.style.height = cssH + "px";
      return {w: canvas.width, h: canvas.height, dpr: dpr, cssW: cssW, cssH: cssH};
    }

    function computeGrid(sz) {
      // pick font size based on width
      var targetCols = cssCols(sz.cssW);
      var fontSize = Math.max(7, Math.floor(sz.w / targetCols * 1.65));
      // measure cell
      var ctx = canvas.getContext("2d");
      ctx.font = fontSize + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      var cellW = ctx.measureText("M").width;
      var cellH = fontSize * 1.05;
      var cols = Math.max(20, Math.floor(sz.w / cellW));
      var rows = Math.max(12, Math.floor(sz.h / cellH));
      return {cols: cols, rows: rows, fontSize: fontSize, cellW: cellW, cellH: cellH};
    }

    function cssCols(w) {
      if (w < 340) return 46;
      if (w < 480) return 58;
      if (w < 700) return 68;
      return 78;
    }

    var dims = sizeCanvas();
    var grid = computeGrid(dims);

    function drawAt(timeSec) {
      var frame = renderFrame(scene, timeSec, grid.cols, grid.rows, hearts, message);
      drawToCanvas(canvas, frame, grid.fontSize, grid.cellW, grid.cellH);
    }

    function step(ts) {
      if (!visible || !inView) { raf = null; return; }
      if (!start) start = ts;
      var elapsed = (ts - start) / 1000;
      var dt = last ? (ts - last) / 1000 : 1/FPS;
      last = ts;
      // cap dt
      if (dt > 0.2) dt = 0.05;
      updateHearts(hearts, dt, rnd);
      drawAt(elapsed);
      var delay = Math.max(0, (1000/FPS) - (performance.now() - ts));
      raf = setTimeout(function(){ raf = requestAnimationFrame(step); }, delay);
    }

    function startLoop() {
      if (raf || reduceMotion) return;
      last = 0;
      raf = requestAnimationFrame(step);
    }
    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); clearTimeout(raf); raf = null; }
    }

    // initial static render
    updateHearts(hearts, 0.5, rnd);
    drawAt(2.2); // a nice angle

    if (!reduceMotion) {
      // visibility
      document.addEventListener("visibilitychange", function(){
        visible = !document.hidden;
        if (visible && inView) startLoop(); else stopLoop();
      });
      // in-view
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function(entries){
          inView = entries[0] && entries[0].isIntersecting;
          if (visible && inView) startLoop(); else stopLoop();
        }, {threshold: 0.05});
        io.observe(canvas);
      } else {
        startLoop();
      }
      // start if visible
      if (!document.hidden) startLoop();
    }

    // resize
    var resizeTimer = null;
    window.addEventListener("resize", function(){
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function(){
        dims = sizeCanvas();
        grid = computeGrid(dims);
        if (reduceMotion) drawAt(2.2);
      }, 120);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();

  window.AMOR = window.AMOR || A;
  window.AMOR.mountBouquet = mount;
})();
