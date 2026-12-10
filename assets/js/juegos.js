/* ============================================================================
   AMOR — juegos.js
   Mini juegos: memoria, atrapa corazones, quiz.
   ========================================================================== */
(function () {
  "use strict";

  var A = window.AMOR || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var menu = $("#gamesMenu");
  var panel = $("#gamePanel");
  var backBtn = $("#backToMenu");
  var gameName = $("#gameName");
  var gameStat = $("#gameStat");

  function showMenu() {
    panel.classList.remove("is-open");
    $$(".game-view").forEach(function (v) { v.hidden = true; });
    menu.style.display = "";
    stopCatch();
  }

  function openGame(name) {
    menu.style.display = "none";
    panel.classList.add("is-open");
    $$(".game-view").forEach(function (v) { v.hidden = v.id !== "game-" + name; });
    var titles = { memoria: "Memoria", corazones: "Atrapa corazones", quiz: "Quiz de nosotros" };
    gameName.textContent = titles[name] || "";
    gameStat.textContent = "";
    if (name === "memoria") initMemory();
    if (name === "corazones") initCatch();
    if (name === "quiz") initQuiz();
  }

  $$(".game-pick").forEach(function (btn) {
    btn.addEventListener("click", function () { openGame(btn.getAttribute("data-game")); });
  });
  backBtn.addEventListener("click", showMenu);

  /* -------------------- MEMORIA -------------------- */
  var memoryGrid = $("#memoryGrid");
  var memoryRestart = $("#memoryRestart");
  var memFirst = null, memLock = false, memMatches = 0, memMoves = 0, memTotal = 8;

  var memIcons = ["🌸","🧸","🍓","🎀","🌙","✨","💌","🍰"]; // 8 pares

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function initMemory() {
    memFirst = null; memLock = false; memMatches = 0; memMoves = 0;
    var deck = shuffle(memIcons.concat(memIcons));
    memoryGrid.innerHTML = "";
    deck.forEach(function (icon) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "memory-card";
      card.setAttribute("data-icon", icon);
      card.setAttribute("aria-label", "Carta oculta");
      var face = document.createElement("span");
      face.className = "card-face";
      face.textContent = icon;
      card.appendChild(face);
      card.addEventListener("click", function () { flipCard(card); });
      memoryGrid.appendChild(card);
    });
    updateMemStat();
  }

  function updateMemStat() {
    gameStat.textContent = "Movimientos: " + memMoves + " · Parejas: " + memMatches + "/" + memTotal;
  }

  function flipCard(card) {
    if (memLock) return;
    if (card.classList.contains("is-flipped") || card.classList.contains("is-matched")) return;
    card.classList.add("is-flipped");
    card.setAttribute("aria-label", "Carta " + card.getAttribute("data-icon"));

    if (!memFirst) {
      memFirst = card;
      return;
    }
    memMoves++;
    var second = card;
    var a = memFirst.getAttribute("data-icon");
    var b = second.getAttribute("data-icon");
    if (a === b) {
      memFirst.classList.add("is-matched");
      second.classList.add("is-matched");
      memFirst.classList.remove("is-flipped");
      second.classList.remove("is-flipped");
      memMatches++;
      memFirst = null;
      updateMemStat();
      if (memMatches === memTotal) {
        gameStat.textContent = "¡Completado en " + memMoves + " movimientos! 💕";
        if (A.toast) A.toast("¡Muy bien! Encontraste todas las parejas. <b>Te amo</b> ♥");
      }
      return;
    }
    memLock = true;
    updateMemStat();
    setTimeout(function () {
      memFirst.classList.remove("is-flipped");
      second.classList.remove("is-flipped");
      memFirst.setAttribute("aria-label", "Carta oculta");
      second.setAttribute("aria-label", "Carta oculta");
      memFirst = null;
      memLock = false;
    }, 750);
  }

  memoryRestart.addEventListener("click", initMemory);

  /* -------------------- ATRAPA CORAZONES -------------------- */
  var catchCanvas = $("#catchCanvas");
  var catchScoreEl = $("#catchScore");
  var catchTimeEl = $("#catchTime");
  var catchStart = $("#catchStart");
  var catchCtx = catchCanvas ? catchCanvas.getContext("2d") : null;
  var catchRunning = false;
  var catchScore = 0;
  var catchTimeLeft = 30;
  var catchHearts = [];
  var catchRAF = null;
  var catchTimer = null;
  var catchLast = 0;
  var catchSpawn = 0;

  function initCatch() {
    stopCatch();
    catchScore = 0;
    catchTimeLeft = 30;
    catchHearts = [];
    catchScoreEl.textContent = "0";
    catchTimeEl.textContent = "30";
    catchStart.textContent = "Empezar";
    drawCatch();
  }

  function stopCatch() {
    catchRunning = false;
    if (catchRAF) { cancelAnimationFrame(catchRAF); catchRAF = null; }
    if (catchTimer) { clearInterval(catchTimer); catchTimer = null; }
  }

  function spawnHeart() {
    var w = catchCanvas.width, h = catchCanvas.height;
    var size = 18 + Math.random() * 22;
    catchHearts.push({
      x: size + Math.random() * (w - size * 2),
      y: h + size,
      vy: -(60 + Math.random() * 70),
      vx: (Math.random() - 0.5) * 40,
      size: size,
      rot: (Math.random() - 0.5) * 0.6,
      vr: (Math.random() - 0.5) * 1.2,
      color: ["#d889a5","#e8a9be","#c96f8d","#f0bfd0","#d46a8c"][Math.floor(Math.random()*5)],
      life: 1
    });
  }

  function drawHeart(ctx, x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(size/30, size/30);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(0, -5, -20, -5, -20, 8);
    ctx.bezierCurveTo(-20, 22, 0, 28, 0, 38);
    ctx.bezierCurveTo(0, 28, 20, 22, 20, 8);
    ctx.bezierCurveTo(20, -5, 0, -5, 0, 10);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawCatch() {
    if (!catchCtx) return;
    var w = catchCanvas.width, h = catchCanvas.height;
    catchCtx.clearRect(0,0,w,h);

    // soft ground
    var grad = catchCtx.createLinearGradient(0, h-80, 0, h);
    grad.addColorStop(0, "rgba(232,220,205,0)");
    grad.addColorStop(1, "rgba(220,200,180,0.25)");
    catchCtx.fillStyle = grad;
    catchCtx.fillRect(0, h-80, w, 80);

    catchHearts.forEach(function (p) {
      drawHeart(catchCtx, p.x, p.y, p.size, p.rot, p.color, p.life);
    });

    if (!catchRunning && catchTimeLeft === 30 && catchScore === 0) {
      catchCtx.fillStyle = "rgba(85,72,63,0.75)";
      catchCtx.font = "28px Georgia, serif";
      catchCtx.textAlign = "center";
      catchCtx.fillText("Toca \"Empezar\" y atrapa los corazones", w/2, h/2);
    }
    if (!catchRunning && catchTimeLeft === 0) {
      catchCtx.fillStyle = "rgba(85,72,63,0.85)";
      catchCtx.font = "32px Georgia, serif";
      catchCtx.textAlign = "center";
      catchCtx.fillText("¡Tiempo! Puntos: " + catchScore, w/2, h/2 - 10);
      catchCtx.font = "20px Georgia, serif";
      catchCtx.fillText("Toca Empezar para jugar otra vez", w/2, h/2 + 28);
    }
  }

  function stepCatch(ts) {
    if (!catchRunning) return;
    if (!catchLast) catchLast = ts;
    var dt = Math.min(0.05, (ts - catchLast) / 1000);
    catchLast = ts;
    catchSpawn += dt;
    if (catchSpawn > 0.55) { spawnHeart(); catchSpawn = 0; }
    var w = catchCanvas.width, h = catchCanvas.height;
    catchHearts.forEach(function (p) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      // gentle float
      p.vx += Math.sin(ts/500 + p.y*0.01) * 2;
      if (p.y < -60 || p.x < -80 || p.x > w + 80) p.life = 0;
    });
    catchHearts = catchHearts.filter(function (p) { return p.life > 0; });
    drawCatch();
    catchRAF = requestAnimationFrame(stepCatch);
  }

  function startCatch() {
    stopCatch();
    catchScore = 0;
    catchTimeLeft = 30;
    catchHearts = [];
    catchScoreEl.textContent = "0";
    catchTimeEl.textContent = "30";
    catchRunning = true;
    catchLast = 0;
    catchSpawn = 0;
    catchStart.textContent = "Reiniciar";
    catchTimer = setInterval(function () {
      catchTimeLeft--;
      catchTimeEl.textContent = String(catchTimeLeft);
      if (catchTimeLeft <= 0) {
        catchTimeLeft = 0;
        stopCatch();
        gameStat.textContent = "Puntaje final: " + catchScore;
        if (A.toast) A.toast("¡Buen juego! Atrapaste <b>" + catchScore + "</b> corazones ♥");
        drawCatch();
      }
    }, 1000);
    catchRAF = requestAnimationFrame(stepCatch);
  }

  function catchHit(clientX, clientY) {
    if (!catchRunning) return;
    var rect = catchCanvas.getBoundingClientRect();
    var scaleX = catchCanvas.width / rect.width;
    var scaleY = catchCanvas.height / rect.height;
    var x = (clientX - rect.left) * scaleX;
    var y = (clientY - rect.top) * scaleY;
    for (var i = catchHearts.length - 1; i >= 0; i--) {
      var p = catchHearts[i];
      var dx = x - p.x;
      var dy = y - (p.y + p.size*0.3);
      if (Math.sqrt(dx*dx + dy*dy) < p.size * 1.1) {
        catchHearts.splice(i, 1);
        catchScore++;
        catchScoreEl.textContent = String(catchScore);
        gameStat.textContent = "Puntos: " + catchScore;
        return;
      }
    }
  }

  catchStart.addEventListener("click", startCatch);
  catchCanvas.addEventListener("pointerdown", function (e) {
    catchHit(e.clientX, e.clientY);
  });

  /* -------------------- QUIZ -------------------- */
  var quizQuestion = $("#quizQuestion");
  var quizOptions = $("#quizOptions");
  var quizFeedback = $("#quizFeedback");
  var quizProgress = $("#quizProgress");
  var quizNext = $("#quizNext");
  var quizRestart = $("#quizRestart");
  var quizIndex = 0;
  var quizScore = 0;
  var quizAnswered = false;

  function getQuiz() {
    var fromConfig = window.AMOR_CONFIG && window.AMOR_CONFIG.games && window.AMOR_CONFIG.games.quiz;
    if (fromConfig && fromConfig.length) return fromConfig;
    // Default questions (personalízalas en config.js -> games.quiz)
    return [
      {
        q: "¿Quién te hizo esta página con mucho amor?",
        options: ["Tu osito Polar", "Un extraño", "Una app random"],
        answer: 0,
        ok: "¡Exacto! Hecha a mano, con mucho amor.",
        nope: "Nop… fue tu osito Polar ♥"
      },
      {
        q: "¿Qué lugar es mi favorito?",
        options: ["Cualquier lugar lejos", "A tu lado", "La fila del banco"],
        answer: 1,
        ok: "Sí. Mi lugar favorito siempre es a tu lado.",
        nope: "Cerca… pero mi lugar favorito es a tu lado."
      },
      {
        q: "¿Qué se siente lo cotidiano contigo?",
        options: ["Aburrido", "Algo mágico", "Igual que siempre"],
        answer: 1,
        ok: "Así es: contigo lo cotidiano se siente mágico.",
        nope: "Contigo lo cotidiano se siente mágico ✨"
      },
      {
        q: "¿Cuánto te amo?",
        options: ["Un poquito", "Más de lo que las palabras pueden decir", "Solo los lunes"],
        answer: 1,
        ok: "Siempre más de lo que las palabras pueden decir.",
        nope: "Mucho más que eso. Más de lo que las palabras pueden decir."
      },
      {
        q: "Si pudiera elegir de nuevo…",
        options: ["Elegiría otra cosa", "Volvería a encontrarte en cada vida", "Me quedaría dormido"],
        answer: 1,
        ok: "En cada vida, te volvería a elegir.",
        nope: "Te elegiría en cada vida, siempre."
      }
    ];
  }

  var quizData = [];

  function initQuiz() {
    quizData = getQuiz();
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    quizRestart.hidden = true;
    renderQuiz();
  }

  function renderQuiz() {
    quizAnswered = false;
    quizNext.hidden = true;
    quizRestart.hidden = true;
    quizFeedback.textContent = "";
    if (quizIndex >= quizData.length) {
      quizProgress.textContent = "Resultado";
      quizQuestion.textContent = "Obtuviste " + quizScore + " de " + quizData.length + " ♥";
      quizOptions.innerHTML = "";
      quizFeedback.textContent = quizScore === quizData.length
        ? "Perfecto. Nos conocemos bonito."
        : "Lo importante es que nos elegimos todos los días.";
      quizRestart.hidden = false;
      gameStat.textContent = "Puntaje: " + quizScore + "/" + quizData.length;
      if (A.toast && quizScore === quizData.length) A.toast("¡Puntaje perfecto! <b>Nos conocemos demasiado bien</b> ♥");
      return;
    }
    var item = quizData[quizIndex];
    quizProgress.textContent = "Pregunta " + (quizIndex + 1) + " de " + quizData.length;
    quizQuestion.textContent = item.q;
    quizOptions.innerHTML = "";
    item.options.forEach(function (opt, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "quiz-option";
      b.textContent = opt;
      b.addEventListener("click", function () { answerQuiz(i); });
      quizOptions.appendChild(b);
    });
    gameStat.textContent = "Puntaje: " + quizScore + "/" + quizData.length;
  }

  function answerQuiz(i) {
    if (quizAnswered) return;
    quizAnswered = true;
    var item = quizData[quizIndex];
    var buttons = $$(".quiz-option", quizOptions);
    buttons.forEach(function (b, idx) {
      b.disabled = true;
      if (idx === item.answer) b.classList.add("is-correct");
      if (idx === i && i !== item.answer) b.classList.add("is-wrong");
    });
    if (i === item.answer) {
      quizScore++;
      quizFeedback.textContent = item.ok || "¡Correcto!";
    } else {
      quizFeedback.textContent = item.nope || "Casi, pero con amor.";
    }
    gameStat.textContent = "Puntaje: " + quizScore + "/" + quizData.length;
    quizNext.hidden = false;
    quizNext.textContent = (quizIndex === quizData.length - 1) ? "Ver resultado" : "Siguiente";
  }

  quizNext.addEventListener("click", function () {
    quizIndex++;
    renderQuiz();
  });
  quizRestart.addEventListener("click", initQuiz);

  // Expose for debug
  window.AMOR_GAMES = { openGame: openGame, showMenu: showMenu };
})();
