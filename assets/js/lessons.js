/* СилаВолія — уроки школи «ШляхдоМрій» як міні-ігри.
   Сторінка уроку: lesson.html?id=<id>. Прогрес (зірки) — у localStorage. Дані канону — window.SAGA. */
(function () {
  "use strict";
  const SV = window.SV;
  if (!SV) return;
  const { C, D, $, esc, byId, story, readable, store } = SV;
  const rnd = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, n) => shuffle(a).slice(0, n);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* Ігровий таймер: рахує лише час, коли сторінку видно (вкладка у фоні — гра на паузі). */
  function gameClock(seconds, onTick, onEnd) {
    let elapsed = 0, last = null, stopped = false;
    function frame(now) {
      if (stopped) return;
      if (last !== null && !document.hidden) elapsed += Math.min(now - last, 100);
      last = now;
      const left = Math.max(0, 1 - elapsed / (seconds * 1000));
      onTick(left);
      if (left <= 0) { stopped = true; onEnd(); } else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return { stop() { stopped = true; } };
  }

  /* ---------- звук (синтез, без файлів) ---------- */
  let ac = null;
  const muted = () => store.get("mute", false);
  function tone(freq, dur = 0.25, type = "sine", vol = 0.18, when = 0) {
    if (muted()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
    } catch (e) { /* без звуку */ }
  }
  const sfx = {
    bell: () => { tone(1318, 0.5, "sine", 0.15); tone(1976, 0.4, "sine", 0.06, 0.02); },
    good: () => { tone(784, 0.15, "triangle"); tone(1046, 0.25, "triangle", 0.18, 0.12); },
    soft: () => tone(220, 0.25, "sine", 0.12),
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.16, i * 0.12)),
    note: (i) => tone([523, 659, 784, 988, 1175][i % 5], 0.35, "sine", 0.18),
  };

  /* ---------- вчителі (анімовані портрети з «Пригоди Фіна/персони») і картинки ---------- */
  const IMG = "assets/img/";
  const LIMG = (n) => `${IMG}lessons/${n}.webp`;   // стилізовані картинки уроків (Пригоди Фіна/уроки)
  const TEACH = {
    owl: { name: "Сова-Всезнайка", talk: IMG + "school/owl-talk.gif", happy: IMG + "school/owl-happy.gif" },
    aria: { name: "Професорка Арія", talk: IMG + "school/aria-talk.gif", happy: IMG + "school/aria-happy.gif" },
    founder: { name: "Засновник школи", talk: IMG + "school/founder-talk.gif", happy: IMG + "school/founder-happy.gif" },
    fin: { name: "Фін", talk: IMG + "heroes/fin.jpg", happy: IMG + "heroes/fin.jpg", still: true },
    crash: { name: "Краш", talk: IMG + "heroes/crash.jpg", happy: IMG + "heroes/crash.jpg", still: true },
    luna: { name: "Луна", talk: IMG + "heroes/luna.jpg", happy: IMG + "heroes/luna.jpg", still: true },
  };
  /* стилізована іконка уроку (замість емодзі) */
  const LICO_IMG = { joy: "joy-sun", potion: "potion-ready", friendship: "friendship-warmth", faith: "faith-gem-on", knowledge: "knowledge-key",
    exam: "exam-word-scroll", journal: "journal-jar", riddles: "riddles-crystal-frame", emotions: "emotion-gear", workshop: "forge-flask" };
  const LICO = (les) => (LICO_IMG[les.id] ? `<img class="bi" src="${LIMG(LICO_IMG[les.id])}" alt="">` : les.icon);
  const artImg = (id, gif) => `${IMG}artifacts/${id}${gif ? ".gif" : "-s.jpg"}`;
  const vImg = (id, after) => `${IMG}villains/${id}-${after ? "after" : "before"}-s.jpg`;
  /* вчитель говорить: анімований портрет + бульбашка */
  function teacherSay(who, text, mood = "talk", cls = "") {
    const t = TEACH[who] || TEACH.owl;
    return `<div class="tsay ${cls}${t.still ? " still" : ""}"><img class="tsay-pic" src="${mood === "happy" ? t.happy : t.talk}" alt="${esc(t.name)}"><div class="tsay-bubble"><b>${esc(t.name)}</b><span>${text}</span></div></div>`;
  }
  /* банер уроку — ілюстрація з казки, за якою урок */
  function lessonBanner(les) {
    const s = story(les.story);
    if (!s || !readable(s)) return "";
    const p = s.pages.find((x, k) => k >= (les.page || 1) && x.img) || s.pages[0];
    return p && p.img ? (p.img_s || p.img) : "";
  }

  /* ---------- прогрес ---------- */
  const stars = () => store.get("stars", {});
  const giveStar = (id) => { const s = stars(); s[id] = true; store.set("stars", s); if (SV.refreshCounters) { SV.refreshCounters(); SV.checkBadges(); } };

  /* ---------- уроки ---------- */
  const LESSONS = [];
  const L = (o) => LESSONS.push(o);

  /* 1. Заклинання Радості — розфарбуй сірі хмаринки Дзвіночком Радості Краша.
     Сумна хмаринка +1, золота +3, грозова (НаноПут) −2; серія з 5 влучань — бонус;
     Краш заряджається і може розфарбувати всі хмаринки разом. Небо, сонце і школа оживають. */
  L({
    id: "joy", guide: "owl", art: "", page: 1, icon: "☀️", title: "Заклинання Радості", teacher: "Сова-Всезнайка та Краш", story: "B00",
    skill: "Уважність і швидкість",
    intro: "Над школою пливуть сірі сумні хмаринки — і школа втрачає кольори! Торкайся хмаринок: Дзвіночок Радості Краша перетворить сум на веселку. Золоті хмаринки дають 3 очки, а грозові хмари НаноПута — не чіпай! Набери 20 очок, і над школою засяє веселка.",
    moral: "Навіть найменша радість перемагає найбільший смуток.",
    run(area, done) {
      const GOAL = 20, TIME = 45, CHARGE = 6;
      const JOY = ["🌈", "⭐", "🌸", "🦋", "🌻", "✨", "🎈", "💛"];
      area.innerHTML = `<div class="hud joy-hud"><span>🌈 <b id="sc">0</b> / ${GOAL}</span><span class="joy-combo" id="cb"></span><div class="timer"><i id="tm"></i></div></div>
        <div class="joy-sky" id="sky" style="--jp:0">
          <div class="joy-sun" aria-hidden="true"><img src="${LIMG("joy-sun")}" alt=""></div>
          <div class="joy-rainbow" aria-hidden="true"></div>
          <img class="joy-school" src="${IMG}school-s.jpg" alt="">
          <button class="joy-crash" id="cr" type="button" disabled aria-label="Дзвіночок Радості Краша (ще заряджається)" style="--c:0">
            <img src="${LIMG("joy-crash-bell")}" alt=""><small id="crt">заряджаю…</small></button>
        </div>`;
      const sky = $("#sky", area), sc = $("#sc", area), tm = $("#tm", area), cb = $("#cb", area), cr = $("#cr", area), crt = $("#crt", area);
      let score = 0, over = false, clock = null, every = 950, combo = 0, lastHit = 0, charge = 0;
      const setScore = (d) => {
        score = Math.max(0, score + d); sc.textContent = Math.min(score, GOAL);
        sky.style.setProperty("--jp", Math.min(1, score / GOAL));
        if (score >= GOAL) finish(true);
      };
      const pop = (x, y, text, cls = "") => {
        const r = sky.getBoundingClientRect(), f = document.createElement("span");
        f.className = "joy-pop " + cls; f.textContent = text; f.style.left = (x - r.left) + "px"; f.style.top = (y - r.top) + "px";
        sky.append(f); setTimeout(() => f.remove(), 900);
      };
      const ring = (x, y, big) => {
        const r = sky.getBoundingClientRect(), w = document.createElement("span");
        w.className = "joy-ring" + (big ? " big" : ""); w.style.left = (x - r.left) + "px"; w.style.top = (y - r.top) + "px";
        sky.append(w); setTimeout(() => w.remove(), big ? 1000 : 600);
      };
      const addCharge = () => {
        if (charge >= CHARGE) return;
        charge++; cr.style.setProperty("--c", charge / CHARGE);
        if (charge >= CHARGE) { cr.disabled = false; cr.classList.add("ready"); crt.textContent = "Дзвінь!"; cr.setAttribute("aria-label", "Дзвіночок Радості Краша готовий — натисни!"); }
      };
      // розфарбувати хмаринку (рахує очки; bySpell — від дзвіночка Краша, без серії)
      function brighten(c, x, y, bySpell) {
        if (c.dataset.done || over) return;
        c.dataset.done = 1;
        const kind = c.dataset.kind;
        if (kind === "storm") {                          // грозову хмару дзвіночок просто розвіює, а дотик карає
          c.classList.add("gone"); setTimeout(() => c.remove(), 400);
          if (!bySpell) { sfx.soft(); combo = 0; cb.textContent = ""; pop(x, y, "−2", "bad"); sky.classList.add("thunder"); setTimeout(() => sky.classList.remove("thunder"), 450); setScore(-2); }
          return;
        }
        const gold = kind === "gold";
        c.classList.add("happy"); c.innerHTML = `<img src="${LIMG(gold ? "joy-cloud-gold" : "joy-cloud-happy")}" alt=""><span>${gold ? "🌈" : JOY[rnd(JOY.length)]}</span>`;
        setTimeout(() => c.remove(), 650);
        let pts = gold ? 3 : 1;
        if (!bySpell) {
          sfx.bell(); ring(x, y);
          const now = performance.now(); combo = now - lastHit < 1100 ? combo + 1 : 1; lastHit = now;
          if (combo >= 2) cb.textContent = `🔥 ×${combo}`;
          if (combo > 0 && combo % 5 === 0) { pts += 2; pop(x, y - 34, "Серія! +2", "combo"); sfx.win(); }
          addCharge();
        }
        pop(x, y, "+" + pts, gold ? "gold" : "");
        setScore(pts);
      }
      function spawn() {
        if (over) return;
        if (document.hidden) { setTimeout(spawn, 500); return; }
        const roll = Math.random(), kind = roll < 0.13 ? "gold" : roll < 0.29 ? "storm" : "sad";
        const c = document.createElement("button");
        c.type = "button"; c.className = "cloud joy-cloud " + kind; c.dataset.kind = kind;
        c.setAttribute("aria-label", kind === "storm" ? "Грозова хмара НаноПута — не чіпай!" : kind === "gold" ? "Золота хмаринка" : "Сіра хмаринка");
        c.innerHTML = `<img src="${LIMG("joy-cloud-" + kind)}" alt="">`;
        c.style.left = 3 + rnd(70) + "%";
        const dur = Math.max(2600, (kind === "gold" ? 3800 : 5600) - score * 120);
        c.style.animationDuration = dur + "ms";
        setTimeout(() => c.remove(), dur + 300);
        c.addEventListener("pointerdown", (e) => brighten(c, e.clientX, e.clientY, false));
        c.addEventListener("animationend", (e) => { if (e.target === c) c.remove(); });
        sky.append(c);
        every = Math.max(430, every - 18);
        setTimeout(spawn, every);
      }
      cr.addEventListener("click", () => {
        if (charge < CHARGE || over) return;
        charge = 0; cr.disabled = true; cr.classList.remove("ready"); cr.style.setProperty("--c", 0); crt.textContent = "заряджаю…";
        const r = cr.getBoundingClientRect(); ring(r.left + r.width / 2, r.top + r.height / 2, true);
        sfx.bell(); setTimeout(sfx.bell, 160); setTimeout(sfx.win, 320);
        sky.querySelectorAll(".joy-cloud").forEach((c) => { const b = c.getBoundingClientRect(); brighten(c, b.left + b.width / 2, b.top + b.height / 2, true); });
      });
      function finish(ok) {
        if (over) return;
        over = true; clock && clock.stop();
        if (ok) { sky.classList.add("won"); sfx.win(); }
        setTimeout(() => done(ok, ok ? `Над школою засяяла веселка — ${GOAL} хмаринок радості!` : `Набрано ${score} з ${GOAL} очок. Спробуй ще — і клич Краша на допомогу!`), ok ? 1300 : 0);
      }
      spawn();
      clock = gameClock(TIME, (left) => { tm.style.width = left * 100 + "%"; }, () => finish(false));
    },
  });

  /* 2. Зілля Зоряного Сяйва — лабораторія Професорки Арії: запам'ятай порядок інгредієнтів.
     Флакони світяться і співають, краплі падають у казанок, рідина змінює колір; з 3-го кроку — 6 інгредієнтів;
     медальйон Луни повторює підказку (3 рази за урок). */
  const POTION_ING = [
    ["⭐", "Зоряний пил", "#ffd23f"], ["🌙", "Місячна роса", "#7fb7e8"], ["🌸", "Пелюстка мрії", "#f3a9b9"],
    ["🍯", "Сонячний мед", "#f6a33b"], ["🍀", "Лист сміливості", "#77c9b1"], ["🔮", "Краплина мудрості", "#a78bd2"],
  ];
  const POTION_VIAL = ["stardust", "moondew", "dreampetal", "sunhoney", "courage", "wisdom"];
  const POTION_SAY = ["Чудово! Зілля вже мерехтить.", "Так! Казанок співає від радості.", "Блискуче — оце майстерність!", "Ще трішки — і зорі засяють!", "Неймовірно! Зілля майже готове."];
  L({
    id: "potion", guide: "aria", art: "", page: 2, icon: "🧪", title: "Зілля Зоряного Сяйва", teacher: "Професорка Арія та Луна", story: "B05",
    skill: "Пам'ять",
    intro: "Ласкаво просимо до моєї лабораторії! Флакони засвітяться у певному порядку — запам'ятай його і повтори, кидаючи інгредієнти в казанок. З кожним кроком рецепт довшає, а з третього кроку на полиці з'являться нові інгредієнти. Медальйон Луни тричі підкаже, якщо забудеш.",
    moral: "Знання народжуються у сміливості, доброті та дружбі.",
    run(area, done) {
      const ROUNDS = 5;
      let hints = 3;
      area.innerHTML = `<div class="hud"><span>Крок <b id="rd">1</b> / ${ROUNDS}</span>
          <div class="pt-meter" title="Зоряне сяйво"><i id="pm"></i></div>
          <button class="pt-hint" id="hint" type="button" title="Медальйон Луни: показати рецепт ще раз">🔮 <b id="hn">${hints}</b></button></div>
        <div class="pt-lab">
          <div class="pt-aria"><img src="${TEACH.aria.talk}" alt="Професорка Арія"><p class="pt-say" id="msg" aria-live="polite">Дивись уважно…</p></div>
          <div class="pt-cauldron" id="cd" style="--liq:#6c5c9a"><div class="pt-steam"><i></i><i></i><i></i></div><div class="pt-liquid"><i></i><i></i><i></i></div><img class="pt-pot-img" src="${LIMG("potion-cauldron")}" alt=""></div>
          <div class="pt-shelf" id="shelf"></div>
        </div>`;
      const shelf = $("#shelf", area), msg = $("#msg", area), rd = $("#rd", area), cd = $("#cd", area), pm = $("#pm", area), hintB = $("#hint", area), hn = $("#hn", area), aria = $(".pt-aria img", area);
      let round = 1, seq = [], pos = 0, input = false, count = 4;
      const say = (t, happy) => { msg.textContent = t; aria.src = happy ? TEACH.aria.happy : TEACH.aria.talk; };
      function drawShelf() {
        shelf.innerHTML = POTION_ING.slice(0, count).map(([e, n, c], i) => `<button class="pt-vial" data-i="${i}" type="button" aria-label="${n}" style="--v:${c}" disabled>
          <span class="pt-glass img"><img src="${LIMG("vial-" + POTION_VIAL[i])}" alt=""></span><small>${n}</small></button>`).join("");
        shelf.querySelectorAll(".pt-vial").forEach((b) => b.addEventListener("click", () => pick(+b.dataset.i)));
      }
      const vials = () => [...shelf.querySelectorAll(".pt-vial")];
      // крапля летить з флакона в казанок, рідина набуває його кольору
      function drop(i) {
        const v = vials()[i]; if (!v) return;
        const a = v.getBoundingClientRect(), c = cd.getBoundingClientRect(), lab = $(".pt-lab", area).getBoundingClientRect(), d = document.createElement("span");
        d.className = "pt-drop"; d.style.setProperty("--v", POTION_ING[i][2]);
        d.style.left = (a.left + a.width / 2 - lab.left) + "px"; d.style.top = (a.top - lab.top) + "px";
        d.style.setProperty("--dx", (c.left + c.width / 2 - a.left - a.width / 2) + "px"); d.style.setProperty("--dy", (c.top + c.height * 0.35 - a.top) + "px");
        $(".pt-lab", area).append(d); setTimeout(() => d.remove(), 650);
        setTimeout(() => { cd.style.setProperty("--liq", POTION_ING[i][2]); cd.classList.remove("splash"); void cd.offsetWidth; cd.classList.add("splash"); }, 450);
      }
      const flash = async (i) => { const v = vials()[i]; v.classList.add("lit"); sfx.note(i); await wait(520); v.classList.remove("lit"); await wait(200); };
      async function show(text) {
        input = false; vials().forEach((b) => (b.disabled = true)); hintB.disabled = true;
        say(text || "Дивись уважно… 👀");
        await wait(700);
        for (const i of seq) await flash(i);
        input = true; pos = 0; say("Тепер твоя черга — кидай інгредієнти в казанок!"); vials().forEach((b) => (b.disabled = false)); hintB.disabled = hints <= 0;
      }
      async function next() {
        if (round === 3 && count < 6) { count = 6; drawShelf(); say("Ого! На полиці з'явилися нові інгредієнти: Лист сміливості і Краплина мудрості! 🍀🔮"); await wait(1500); }
        seq.push(rnd(count)); rd.textContent = round; show();
      }
      async function pick(i) {
        if (!input) return;
        const v = vials()[i];
        v.classList.add("lit"); setTimeout(() => v.classList.remove("lit"), 220);
        if (i !== seq[pos]) {
          input = false; sfx.soft(); cd.classList.add("puff"); say("Пуф! Не той інгредієнт… Подивимось рецепт ще раз 🌫️");
          await wait(900); cd.classList.remove("puff"); cd.style.setProperty("--liq", "#6c5c9a");
          return show("Дивись уважно ще раз… 👀");
        }
        sfx.note(i); drop(i); pos++;
        if (pos === seq.length) {
          input = false; vials().forEach((b) => (b.disabled = true));
          pm.style.width = (round / ROUNDS) * 100 + "%";
          await wait(650); cd.classList.add("bubble"); sfx.good(); say(POTION_SAY[(round - 1) % POTION_SAY.length], true);
          await wait(900); cd.classList.remove("bubble");
          if (round === ROUNDS) {
            cd.classList.add("ready"); cd.style.setProperty("--liq", "#ffe066"); cd.insertAdjacentHTML("beforeend", `<img class="pt-ready" src="${LIMG("potion-ready")}" alt="Зілля Зоряного Сяйва">`); sfx.win(); say("Зілля Зоряного Сяйва готове! ✨", true);
            await wait(1400);
            return done(true, "Зілля Зоряного Сяйва готове — воно сяє, як ціле небо!");
          }
          round++; next();
        }
      }
      hintB.addEventListener("click", () => {
        if (!input || hints <= 0) return;
        hints--; hn.textContent = hints; sfx.bell();
        show("Медальйон Луни світиться… 🔮 Ось рецепт!");
      });
      drawShelf();
      seq = []; next();
    },
  });

  /* 3. Мова Дружби — зрозумій серцем, що допоможе */
  const FRIEND = [
    ["tinsum", "Сіра тінь краде радісні мрії у мішок.", "Показати, що радість можна створювати самому, і дати їй крейду", ["Відібрати мішок і прогнати", "Сховатися й нічого не робити"]],
    ["spider", "Павук обплутав Дерево Кольорових Мрій: «Вони всі мої!»", "Показати, як сумують діти без мрій", ["Порвати павутину й насварити Павука", "Віддати йому всі мрії"]],
    ["sleepy_bugs", "Сонні Жучки забрали світло зірок для теплих подушок.", "Пояснити, що зорі потрібні дітям, і навчити робити подушки з хмар", ["Розбудити й насварити", "Забрати подушки силою"]],
    ["zabuvaka", "Маленький Забувака обійняв шкільний дзвін, і всі забувають уроки.", "Зігріти його й показати, що він не один", ["Прогнати з вежі", "Розбити дзвін"]],
    ["hurry_ghost", "Привид-Поспішайко змушує весь світ бігти швидше.", "Зробити разом щось нове й веселе — і навчити вчасно зупинятися", ["Бігти ще швидше за ним", "Наказати йому зникнути"]],
    ["jester", "Блазень Хихотун жартує так, що всі сміються без упину.", "Тихо розповісти лагідну історію", ["Сміятися ще голосніше", "Накричати на нього"]],
    ["storm", "Морські Коники бояться говорити, і з невимовлених слів росте Шторм Образи.", "Підтримати їх, щоб вони наважилися сказати «Дякую» і «Пробач»", ["Говорити замість них", "Сховатися від шторму назавжди"]],
    ["nyukhokrad", "НюхоКрад зібрав усі запахи міста в баночки, бо втратив свій.", "Створити для нього новий «Запах Дружби»", ["Відібрати всі баночки", "Замкнути його печеру"]],
    ["crooked_mirror", "Криве Дзеркало висміює найменшу помилку.", "Не боятися помилок і бути собою", ["Ховати всі свої помилки", "Розбити дзеркало"]],
    ["fear_shadows", "З Дзеркального Озера встали Тіні Страху — у кожного своя.", "Допомогти друзям подолати їхні страхи", ["Втекти від озера", "Битися зі своєю тінню самому"]],
  ];
  L({
    id: "friendship", guide: "owl", art: "friendship_scent", page: 1, icon: "💞", title: "Мова Дружби", teacher: "Сова-Всезнайка", story: "C08",
    skill: "Емпатія",
    intro: "У СилаВолії ворогів не проганяють — їх розуміють. Вислухай кожного і обери, що допоможе по-справжньому. Кожна відповідь серцем додає дощечку до Мосту Дружби, а зрозумілий персонаж переходить на Острів Друзів. Збудуй міст хоча б із 6 дощечок!",
    moral: "Кожна «темна» істота стає світлішою, коли її зрозуміють.",
    /* Міст Дружби: кожна відповідь серцем — дощечка мосту; зрозумілий персонаж перетворюється і переходить на Острів Друзів */
    run(area, done) {
      const VOICE = {
        tinsum: "Усі радісні мрії — у мій мішок! Мої, мої!", spider: "Вони всі мої! Нікому не віддам ані мрійки!",
        sleepy_bugs: "Хр-р-р… Зірочки такі теплі для подушок…", zabuvaka: "Обійму дзвін… може, хтось нарешті помітить мене…",
        hurry_ghost: "Швидше! Швидше! Не зупиняйтеся ні на мить!", jester: "Ха-ха-ха! Смійтеся! Ще! Ще! Без упину!",
        storm: "У-у-у! Ніхто не каже ні «дякую», ні «пробач»!", nyukhokrad: "Мій запах зник… тож заберу всі ваші!",
        crooked_mirror: "Помилка! Ще одна! Ганьба! Ха!", fear_shadows: "Ми — твої страхи… Боїшся?",
      };
      const NEED = 6, items = pick(FRIEND, 8);
      let i = 0, right = 0, streak = 0;
      area.innerHTML = `<div class="hud"><span>Історія <b id="qi">1</b> / ${items.length}</span><span>💗 <b id="qr">0</b> / ${NEED}</span></div>
        <div class="fr-bridge" aria-label="Міст Дружби">
          <span class="fr-bank l" title="Фін, Краш і Луна"><img src="${IMG}heroes/fin.jpg" alt=""><img src="${IMG}heroes/crash.jpg" alt=""><img src="${IMG}heroes/luna.jpg" alt=""></span>
          <span class="fr-planks">${items.map((_, k) => `<i data-k="${k}"></i>`).join("")}</span>
          <span class="fr-bank r" title="Острів Друзів">🏝️</span>
        </div>
        <div class="fr-warm" title="Тепло розуміння"><i id="warm"></i></div>
        <div id="frq"></div>
        <div class="fr-island" id="island" hidden><p class="fr-island-t">Острів Друзів</p><div class="fr-friends" id="friends"></div></div>`;
      const frq = $("#frq", area), planks = [...area.querySelectorAll(".fr-planks i")], friends = $("#friends", area), island = $("#island", area), warm = $("#warm", area);
      function ask() {
        const [vid, sit, ok, bad] = items[i], v = byId(C.villains, vid) || { name: "", became: "" };
        const opts = shuffle([ok, ...bad]);
        $("#qi", area).textContent = i + 1;
        planks.forEach((p, k) => p.classList.toggle("now", k === i));
        frq.innerHTML = `<div class="fr-card">
            <div class="fr-who"><div class="fr-pic" id="fpic"><img src="${vImg(vid)}" alt="${esc(v.name)}"></div><b>${esc(v.name)}</b></div>
            <div class="fr-talk"><p class="fr-bubble">«${esc(VOICE[vid] || "…")}»</p><p class="fr-sit">${esc(sit)}</p></div>
          </div>
          <p class="question">Що допоможе по-справжньому?</p>
          <div class="answers fr-answers">${opts.map((o, k) => `<button class="answer fr-ans" type="button"><span class="fr-l">${"АБВ"[k]}</span>${esc(o)}</button>`).join("")}</div>
          <div id="fb" aria-live="polite"></div><div class="qnext" id="nx"></div>`;
        const nx = $("#nx", frq), fb = $("#fb", frq), pic = $("#fpic", frq);
        frq.querySelectorAll(".fr-ans").forEach((btn) => btn.addEventListener("click", () => {
          if (nx.childElementCount) return;
          const good = btn.textContent.slice(1) === ok;
          frq.querySelectorAll(".fr-ans").forEach((x) => { x.disabled = true; if (x.textContent.slice(1) === ok) x.classList.add("right"); });
          if (good) {
            right++; streak++; sfx.good();
            planks[i].classList.add("ok"); $("#qr", area).textContent = right;
            warm.style.width = Math.min(100, (right / NEED) * 100) + "%";
            pic.classList.add("morph"); pic.innerHTML = `<img src="${IMG}villains/${vid}.gif" alt="${esc(v.name)} змінюється">`;
            const r = pic.getBoundingClientRect();
            if (SV.burst) SV.burst({ emojis: ["💗", "✨", "🤝"], count: 22, size: 26, x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight });
            fb.innerHTML = teacherSay("owl", `${streak >= 3 ? `Уже ${streak} поспіль — твоє серце все розуміє! ` : "Так, саме це допомагає! "}${v.became ? esc(v.name) + " → " + esc(v.became) + "." : ""}`, "happy", "fb-ok");
            // зрозумілий персонаж переходить на Острів Друзів
            island.hidden = false;
            friends.insertAdjacentHTML("beforeend", `<span class="fr-friend" title="${esc(v.name)}${v.became ? ": " + esc(v.became) : ""}"><img src="${vImg(vid, true)}" alt="${esc(v.name)}"></span>`);
          } else {
            streak = 0; btn.classList.add("wrong"); sfx.soft();
            planks[i].classList.add("bad"); pic.classList.add("grumpy");
            fb.innerHTML = teacherSay("owl", `Сила тут не допоможе… Подивись, яку відповідь підсвічено: так говорить серце. ${v.became ? "У казці " + esc(v.name) + " → " + esc(v.became) + "." : ""}`, "talk", "fb-no");
          }
          const st = v.story && story(v.story);
          nx.innerHTML = `${st && readable(st) ? `<a class="btn ghost" href="read.html?id=${st.id}" target="_blank"><img class="bi" src="assets/img/icons/icon-read.webp" alt=""> «${esc(st.title)}»</a>` : ""}<button class="btn" type="button">${i + 1 < items.length ? "Наступна історія →" : "На Острів Друзів 🏝️"}</button>`;
          nx.querySelector("button").addEventListener("click", (e) => {
            e.currentTarget.disabled = true; i++;
            if (i < items.length) return ask();
            planks.forEach((p) => p.classList.remove("now"));
            const ok6 = right >= NEED;
            done(ok6, `Відповідей серцем: ${right} з ${items.length}. ` + (ok6 ? `Міст Дружби збудовано — на Острові Друзів уже ${right} нових друзів!` : `Для мосту потрібно ${NEED} — спробуй ще раз, серце підкаже!`));
          });
        }));
      }
      ask();
    },
  });

  /* 4. ДодайСил — Похмура Оранжерея: камінь реагує на почуття.
     Ситуації показують герої; навколо каменя пливуть думки-бульбашки; тепла думка летить у камінь і запалює самоцвіт,
     холодна лопається сірим туманом (можна спробувати ще). Оранжерея світлішає, зів'ялі квіти розквітають. */
  const FAITH = [
    ["fin", "Камінь ДодайСил у лапках Фіна холодний. Що зробити?", "Згадати, як Краш учив ловити сонячних зайчиків", ["Стиснути камінь щосили", "Сказати: «Я невдаха»"]],
    ["crash luna", "Друзі втомилися, допомагаючи Фіну.", "Подякувати їм і міцно обійняти", ["Сховатися, щоб нікому не заважати", "Попросити ще більше допомоги"]],
    ["luna", "Луна читає казку на ніч під зоряним небом.", "Відчути тепло і радість поруч із подругою", ["Думати тільки про силу", "Позіхати й не слухати"]],
    ["crash", "У Краша не виходить заклинання.", "Підбадьорити: «У тебе вийде, я поруч!»", ["Посміятися з нього", "Відвернутися"]],
    ["fin", "Фін помилився на уроці, і всі засміялися.", "Посміятися разом і спробувати знову", ["Розсердитися на всіх", "Більше ніколи не пробувати"]],
    ["fin crash luna", "То що ж насправді живить ДодайСил?", "Любов до друзів", ["Сила м'язів", "Найскладніші закляття"]],
  ];
  const FAITH_COLD = ["Брр… камінь вкрився інеєм. Спробуй тепліше 💛", "Холодна думка розтанула туманом. Яка думка зігріє серце?", "Камінь мовчить… Подумай, що зробив би справжній друг."];
  L({
    id: "faith", guide: "owl", art: "dodaysyl", page: 1, icon: "🔮", title: "Камінь «ДодайСил»", teacher: "Сова-Всезнайка", story: "B02",
    skill: "Віра в себе",
    intro: "У Похмурій Оранжереї спить камінь ДодайСил. Він світиться не від сили, а від щирих почуттів! Навколо каменя пливуть думки — торкнись теплої, і вона полетить у камінь та запалить самоцвіт. Запали всі шість — і оранжерея розквітне.",
    moral: "Наймогутніша магія — нерозривний зв'язок дружби.",
    run(area, done) {
      let k = 0, busy = false;
      const N = FAITH.length;
      area.innerHTML = `<div class="hud"><span>Думка <b id="dk">1</b> / ${N}</span><span id="dgems">${"◇".repeat(N)}</span></div>
        <div class="ds-room" id="room" style="--dsg:0">
          <div class="ds-fireflies" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="ds-stone-wrap">
            <div class="ds-gems" aria-hidden="true">${FAITH.map((_, i) => `<span class="ds-gem" style="--i:${i}"></span>`).join("")}</div>
            <div class="ds-stone" id="st"><img src="${artImg("dodaysyl")}" alt="Камінь ДодайСил"></div>
            <div class="ds-pedestal"></div>
          </div>
          <div class="ds-plants" aria-hidden="true">${FAITH.map(() => `<span class="ds-plant"><img src="${LIMG("faith-plant-wilted")}" alt=""></span>`).join("")}</div>
        </div>
        <div class="ds-scene" id="scene"></div>`;
      const room = $("#room", area), st = $("#st", area), scene = $("#scene", area), gems = [...area.querySelectorAll(".ds-gem")], plants = [...area.querySelectorAll(".ds-plant")];
      const FLOWERS = ["🌷", "🌸", "🌻", "🌼", "🌺", "💐"];
      function ask() {
        const [who, q, ok, bad] = FAITH[k];
        const opts = shuffle([ok, ...bad]);
        $("#dk", area).textContent = k + 1;
        scene.innerHTML = `<div class="ds-situation">
            <div class="ds-heroes">${who.split(" ").map((h) => `<img src="${IMG}heroes/${h}.jpg" alt="">`).join("")}</div>
            <p class="question">${esc(q)}</p></div>
          <p class="ds-hint">Обери теплу думку — вона полетить у камінь 💛</p>
          <div class="ds-thoughts">${opts.map((o, i) => `<button class="ds-thought" type="button" style="--d:${i * 0.4}s">💭 <span>${esc(o)}</span></button>`).join("")}</div>
          <div id="fb" aria-live="polite"></div>`;
        scene.querySelectorAll(".ds-thought").forEach((btn) => btn.addEventListener("click", async () => {
          if (busy || btn.disabled) return;
          const fb = $("#fb", scene);
          if (btn.querySelector("span").textContent === ok) {
            busy = true; scene.querySelectorAll(".ds-thought").forEach((x) => (x.disabled = true));
            // думка летить у камінь
            const a = btn.getBoundingClientRect(), c = st.getBoundingClientRect();
            btn.classList.add("warm");
            btn.style.setProperty("--fx", (c.left + c.width / 2 - a.left - a.width / 2) + "px");
            btn.style.setProperty("--fy", (c.top + c.height / 2 - a.top - a.height / 2) + "px");
            btn.classList.add("fly"); sfx.good();
            fb.innerHTML = teacherSay("owl", ["Так! Тепла думка — найсильніше паливо.", "Чудово! Камінь відчув твоє серце.", "Саме так — дружба зігріває!", "Молодчина! Ще один самоцвіт засяяв.", "Так тримати! Оранжерея оживає.", "Ось вона — головна таємниця каменя!"][k] || "Так!", "happy", "fb-ok");
            await wait(650);
            gems[k].classList.add("on"); plants[k].innerHTML = `<img src="${LIMG("faith-plant-bloom")}" alt="">`; plants[k].classList.add("bloom");
            k++;
            room.style.setProperty("--dsg", k / N); $("#dgems", area).textContent = "◆".repeat(k) + "◇".repeat(N - k);
            st.classList.remove("pulse"); void st.offsetWidth; st.classList.add("pulse");
            await wait(900);
            busy = false;
            if (k === N) {
              st.querySelector("img").src = artImg("dodaysyl", true); room.classList.add("bloom-all"); sfx.win();
              const r = st.getBoundingClientRect();
              if (SV.burst) SV.burst({ emojis: ["💛", "✨", "🌸", "⭐"], confetti: true, count: 50, x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight });
              await wait(1400);
              return done(true, "Камінь спалахнув золотою веселкою, а Похмура Оранжерея розквітла!");
            }
            ask();
          } else {
            btn.disabled = true; btn.classList.add("cold"); sfx.soft();
            st.classList.remove("frost"); void st.offsetWidth; st.classList.add("frost");
            fb.innerHTML = teacherSay("owl", FAITH_COLD[rnd(FAITH_COLD.length)], "talk", "fb-no");
          }
        }));
      }
      ask();
    },
  });

  /* 5. Книга «ЗбирайЗнань» — чарівна книга: розворот (ілюстрація + запитання), розділи, перегортання сторінок,
     замок із 7 щілинами — кожна правильна відповідь вставляє золотий ключик. Питання генеруються з каталогу і канону. */
  function knowledgeQuestions() {
    const S = D.stories.filter((s) => readable(s) && s.lesson && s.status !== "draft" && "ABC".includes(s.series));
    const cover = (s) => { const p0 = s.pages.find((p) => p.img); return p0 ? (p0.img_s || p0.img) : ""; };
    const qs = [];
    for (const s of pick(S, 4)) qs.push({ cat: "📜 Мораль казки", q: `Яка мораль казки <b>«${esc(s.title)}»</b>?`, ok: s.lesson, bad: pick(S.filter((x) => x.lesson !== s.lesson), 2).map((x) => x.lesson), sid: s.id, img: cover(s) });
    const V = C.villains.filter((v) => v.became);
    for (const v of pick(V, 2)) qs.push({ cat: "🌗 Перетворення", q: `Що сталося з «<b>${esc(v.name)}</b>» наприкінці казки?`, ok: v.became, bad: pick(V.filter((x) => x !== v), 2).map((x) => x.became), sid: v.story, img: v.img ? vImg(v.id) : "", imgOk: v.img ? vImg(v.id, true) : "" });
    const A = C.artifacts.filter((a) => a.stories.length);
    for (const a of pick(A, 2)) { const s = story(a.stories[0]); if (s) qs.push({ cat: "💎 Артефакти", q: `У якій казці з'являється <b>${esc(a.name)}</b>?`, ok: s.title, bad: pick(S.filter((x) => !a.stories.includes(x.id)), 2).map((x) => x.title), sid: s.id, img: a.img ? artImg(a.id) : "" }); }
    for (const h of pick(C.heroes, 2)) qs.push({ cat: "🦸 Сили героїв", q: `Чия це сила: «${esc(h.power.split(":")[0].replace(/\(.*?\)/g, ""))}»?`, ok: h.name, bad: C.heroes.filter((x) => x !== h).map((x) => x.name), img: `${IMG}heroes/${h.id}.jpg`, mystery: true });
    return shuffle(qs);
  }
  const BOOK_YES = ["Правильно! Книга шелестить сторінками від радості.", "Так! Ще один ключик у замку.", "Чудово — ти знаєш казки СилаВолії!", "Саме так! Книга тобі довіряє."];
  const BOOK_NO = ["Ой, книга примружилась… Подивись на правильну відповідь.", "Не зовсім. Нічого — наступна сторінка чекає!", "Майже! Запам'ятай правильну відповідь — знадобиться."];
  L({
    id: "knowledge", guide: "aria", art: "zbyrayznan", page: 1, icon: "📖", title: "Книга «ЗбирайЗнань»", teacher: "Професорка Арія", story: "B03",
    skill: "Знання казок",
    intro: "Легендарна книга «ЗбирайЗнань» не дає відповідей — вона ставить загадки про казки СилаВолії! На її обкладинці замок із сімома щілинами: кожна правильна відповідь — золотий ключик. Встав 7 ключиків із 10 — і книга розкриє свої сторінки!",
    moral: "Довіра і цікавість відкривають найцінніші книги.",
    run(area, done) {
      const items = knowledgeQuestions(), NEED = 7;
      let i = 0, right = 0;
      area.innerHTML = `<div class="kb-top">
          <div class="kb-lock" aria-label="Замок книги: ключиків 0 з ${NEED}">${Array.from({ length: NEED }, (_, n) => `<span class="kb-key" style="--kx:${14 + n * 12}%"><img src="${LIMG("knowledge-key")}" alt=""></span>`).join("")}</div>
          <span class="kb-page">Сторінка <b id="kp">1</b> / ${items.length}</span></div>
        <div class="kb-book" id="book"><div class="kb-spread" id="spread"></div></div>
        <div id="kfb" aria-live="polite"></div><div class="qnext" id="knx"></div>`;
      const book = $("#book", area), spread = $("#spread", area), kfb = $("#kfb", area), knx = $("#knx", area), keys = [...area.querySelectorAll(".kb-key")];
      function render() {
        const it = items[i], opts = shuffle([it.ok, ...it.bad]);
        $("#kp", area).textContent = i + 1;
        spread.innerHTML = `<div class="kb-left">
            <span class="kb-cat">${it.cat}</span>
            <div class="kb-pic${it.mystery ? " mystery" : ""}">${it.img ? `<img src="${it.img}" alt="">` : `<span class="kb-q">❓</span>`}</div>
            <span class="kb-num">${i + 1}</span></div>
          <div class="kb-right">
            <p class="question">${it.q}</p>
            <div class="answers kb-answers">${opts.map((o) => `<button class="answer" type="button">${esc(o)}</button>`).join("")}</div>
            <span class="kb-num r">${i + 1}</span></div>`;
        kfb.innerHTML = ""; knx.innerHTML = "";
        spread.querySelectorAll(".answer").forEach((b) => b.addEventListener("click", () => {
          if (knx.childElementCount) return;
          const ok = b.textContent === it.ok;
          spread.querySelectorAll(".answer").forEach((x) => { x.disabled = true; if (x.textContent === it.ok) x.classList.add("right"); });
          const pic = $(".kb-pic", spread);
          if (it.mystery) pic.classList.remove("mystery");
          if (ok) {
            if (it.imgOk) { const im = $("img", pic); if (im) im.src = it.imgOk; }
            pic.classList.add("ok");
            if (right < NEED) { keys[right].classList.add("in"); }
            right++; sfx.good();
            const r = b.getBoundingClientRect();
            if (SV.burst) SV.burst({ emojis: ["🔑", "✨", "📖"], count: 16, size: 24, x: (r.left + r.width / 2) / innerWidth, y: r.top / innerHeight });
            kfb.innerHTML = teacherSay("aria", BOOK_YES[rnd(BOOK_YES.length)], "happy", "fb-ok");
          } else {
            b.classList.add("wrong"); sfx.soft(); book.classList.remove("shake"); void book.offsetWidth; book.classList.add("shake");
            kfb.innerHTML = teacherSay("aria", BOOK_NO[rnd(BOOK_NO.length)], "talk", "fb-no");
          }
          $(".kb-lock", area).setAttribute("aria-label", `Замок книги: ключиків ${Math.min(right, NEED)} з ${NEED}`);
          const st = it.sid && story(it.sid);
          const last = i + 1 >= items.length;
          knx.innerHTML = `${st && readable(st) ? `<a class="btn ghost" href="read.html?id=${st.id}" target="_blank"><img class="bi" src="assets/img/icons/icon-read.webp" alt=""> «${esc(st.title)}»</a>` : ""}<button class="btn" type="button">${last ? "Відкрити книгу 🔓" : "Перегорнути сторінку →"}</button>`;
          knx.querySelector("button").addEventListener("click", async (e) => {
            e.currentTarget.disabled = true;
            if (last) {
              const ok7 = right >= NEED;
              if (ok7) { book.classList.add("open-all"); $(".kb-lock", area).classList.add("unlocked"); sfx.win(); await wait(900); }
              return done(ok7, `Правильних відповідей: ${right} з ${items.length}. ` + (ok7 ? "Замок клацнув — книга «ЗбирайЗнань» розкрила тобі свої сторінки!" : `Потрібно ${NEED} ключиків — спробуй ще раз, книга чекає!`));
            }
            // перегортання сторінки
            book.classList.add("turning"); sfx.note(2);
            await wait(380); i++; render(); book.classList.remove("turning"); book.classList.add("turned");
            await wait(380); book.classList.remove("turned");
          });
        }));
      }
      render();
    },
  });

  /* 6. Іспит «СловоСтріл» — Зала випробувань: добрі слова (золоті сувої) наповнюють Магічний Кристал;
     рідкісне веселкове чарівне слово +3, серії множать очки; пікселі НаноПута падають зиґзагом і дають тріщину −1;
     з 2/3 кристала прилітає НаноПут і пікселів більшає. Сова-суддя реагує. */
  L({
    id: "exam", guide: "owl", art: "crystal", page: 1, icon: "💎", title: "Іспит «СловоСтріл»", teacher: "Сова-Всезнайка", story: "B04",
    skill: "Добрі слова",
    intro: "Ласкаво прошу до Зали випробувань! З-під склепіння падають слова — торкайся добрих, і вони наповнять Магічний Кристал світлом. Веселкове чарівне слово дає 3 очки, а кілька влучань поспіль — бонус. Сірі пікселі НаноПута не чіпай: вони дають кристалу тріщини! Наповни кристал до краю.",
    moral: "Найсильніша магія — любов, довіра та єдність.",
    run(area, done) {
      const GOAL = 15, TIME = 50;
      const WORDS = ["Дякую", "Пробач", "Люблю", "Радість", "Дружба", "Разом", "Мрія", "Надія", "Сміх", "Допоможу", "Обійми", "Ти зможеш", "Доброта", "Будь ласка", "Я поруч", "Молодець"];
      const MAGIC = ["Ти — мій друг", "Я вірю в тебе", "Разом ми — сила", "Ти робиш світ кращим", "Дякую, що ти є"];
      area.innerHTML = `<div class="hud ex-hud"><span>💎 <b id="sc">0</b> / ${GOAL}</span><span class="ex-combo" id="cb"></span><div class="timer"><i id="tm"></i></div></div>
        <div class="ex-hall" id="sky" style="--xf:0">
          <div class="ex-windows" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="ex-judge"><img id="judge" src="${TEACH.owl.talk}" alt="Сова-Всезнайка"><span id="jsay">Почнімо іспит!</span></div>
          <img class="ex-nanoput" id="np" src="${LIMG("exam-nanoput")}" alt="НаноПут">
          <div class="ex-crystal" id="cr"><div class="ex-fill"></div><img src="${artImg("crystal")}" alt="Магічний Кристал"><div class="ex-cracks" id="cracks"></div></div>
          <div class="ex-pedestal"></div>
        </div>`;
      const sky = $("#sky", area), sc = $("#sc", area), tm = $("#tm", area), cr = $("#cr", area), cb = $("#cb", area), judge = $("#judge", area), jsay = $("#jsay", area), np = $("#np", area), cracks = $("#cracks", area);
      let score = 0, over = false, clock = null, every = 1050, combo = 0, crackN = 0, sayT = 0, boss = false;
      const say = (t, happy) => { jsay.textContent = t; judge.src = happy ? TEACH.owl.happy : TEACH.owl.talk; clearTimeout(sayT); sayT = setTimeout(() => { judge.src = TEACH.owl.talk; }, 1800); };
      const pop = (x, y, text, cls = "") => {
        const r = sky.getBoundingClientRect(), f = document.createElement("span");
        f.className = "joy-pop " + cls; f.textContent = text; f.style.left = (x - r.left) + "px"; f.style.top = (y - r.top) + "px";
        sky.append(f); setTimeout(() => f.remove(), 900);
      };
      const setScore = (d) => {
        score = Math.max(0, score + d); sc.textContent = Math.min(score, GOAL);
        sky.style.setProperty("--xf", Math.min(1, score / GOAL));
        if (!boss && score >= GOAL * 2 / 3) { boss = true; sky.classList.add("boss"); every = Math.min(every, 700); say("Обережно! Прилетів сам НаноПут — останній ривок!"); }
        if (score >= GOAL) finish(true);
      };
      function spawn() {
        if (over) return;
        if (document.hidden) { setTimeout(spawn, 500); return; }
        const roll = Math.random(), bad = roll < (boss ? 0.42 : 0.3), magic = !bad && roll > 0.9;
        const w = document.createElement("button");
        w.type = "button"; w.className = "ex-word" + (bad ? " pixel" : magic ? " magic" : "");
        w.innerHTML = bad ? `<span><img src="${LIMG("exam-pixel")}" alt=""></span>` : `<span>${esc(magic ? MAGIC[rnd(MAGIC.length)] : WORDS[rnd(WORDS.length)])}</span>`;
        w.setAttribute("aria-label", bad ? "Піксель НаноПута — не чіпай" : magic ? "Чарівне слово" : "Добре слово");
        w.style.left = (bad && boss ? 30 + rnd(40) : magic ? 3 + rnd(38) : 3 + rnd(62)) + "%";   // довгі чарівні фрази не виходять за край
        const dur = Math.max(3000, (magic ? 5200 : 6200) - score * 160);
        w.style.animationDuration = dur + "ms";
        if (bad) w.style.setProperty("--zz", (rnd(2) ? 1 : -1) * (30 + rnd(50)) + "px");
        setTimeout(() => w.remove(), dur + 300);
        w.addEventListener("pointerdown", (e) => {
          if (over || w.dataset.hit) return;
          w.dataset.hit = 1;
          if (bad) {
            sfx.soft(); combo = 0; cb.textContent = ""; crackN++;
            cracks.insertAdjacentHTML("beforeend", `<i style="--r:${rnd(360)}deg;--x:${20 + rnd(60)}%;--y:${20 + rnd(50)}%"></i>`);
            cr.classList.remove("hit"); void cr.offsetWidth; cr.classList.add("hit");
            pop(e.clientX, e.clientY, "−1", "bad"); w.classList.add("poof");
            say(["Ой! Піксель лишив тріщину…", "Не чіпай сірих пікселів!", "Кристалу боляче — обережно!"][crackN % 3]);
            setScore(-1);
          } else {
            combo++;
            let pts = magic ? 3 : 1;
            if (combo > 0 && combo % 4 === 0) { pts += 1; pop(e.clientX, e.clientY - 34, `Серія ×${combo}! +1`, "combo"); }
            sfx.good(); if (magic) sfx.win();
            cb.textContent = combo >= 2 ? `🔥 ×${combo}` : "";
            w.classList.add("fly"); pop(e.clientX, e.clientY, "+" + pts, magic ? "gold" : "");
            cr.classList.remove("pulse"); void cr.offsetWidth; cr.classList.add("pulse");
            if (magic) say("Чарівне слово! Кристал засяяв веселкою!", true);
            else if (combo === 4 || combo === 8) say(`Серія ×${combo} — бездоганно!`, true);
            setScore(pts);
          }
          setTimeout(() => w.remove(), 450);
        });
        w.addEventListener("animationend", (e) => { if (e.target === w) w.remove(); });
        sky.append(w);
        every = Math.max(boss ? 480 : 560, every - 18);
        setTimeout(spawn, every);
      }
      function finish(ok) {
        if (over) return;
        over = true; clock && clock.stop();
        if (ok) {
          sky.classList.add("won"); np.src = LIMG("exam-nanoput-poof"); np.classList.add("shatter"); sfx.win(); say("Кристал сяє! Іспит складено!", true);
          sky.querySelectorAll(".ex-word.pixel").forEach((x) => x.classList.add("poof"));
        }
        setTimeout(() => done(ok, ok ? "«Ні! Занадто багато доброти!» — НаноПут розсипався на нешкідливі пікселі, а Магічний Кристал сяє на всю Залу!" : `Кристал наповнено на ${score} з ${GOAL}. Ще трішки добрих слів — і все вийде!`), ok ? 1500 : 0);
      }
      spawn();
      clock = gameClock(TIME, (left) => { tm.style.width = left * 100 + "%"; }, () => finish(false));
    },
  });

  /* 7. Щоденник Радості — щоденник Краша: три промінчики радості, настрій дня, наліпки-підказки, Банка радості */
  const JR_TAGS = [
    ["food", "😋", "Смачне", ["смачний сніданок", "бабусині млинці", "соковите яблуко"]],
    ["people", "🤗", "Люди", ["мама мене обійняла", "друг поділився іграшкою", "мені всміхнулися в школі"]],
    ["nature", "🌿", "Природа", ["сонце світило у вікно", "на небі була веселка", "пахли квіти"]],
    ["art", "🎨", "Творчість", ["мій малюнок вийшов гарним", "ми співали пісню", "склалася вежа з кубиків"]],
    ["win", "⭐", "Вдалося", ["вдалося розв'язати задачку", "прочитано нову казку", "вийшло зав'язати шнурки"]],
    ["pets", "🐾", "Тваринки", ["котик муркотів поруч", "песик радо махав хвостом", "бачили білочку"]],
  ];
  const JR_MOODS = [["😢", "сумно"], ["😕", "так собі"], ["🙂", "добре"], ["😄", "радісно"], ["🤩", "чудово"]];
  const JR_MARBLE = ["#ff6b9d", "#ffd23f", "#48dbfb", "#1dd1a1", "#a29bfe", "#ff9f43"];
  L({
    id: "journal", guide: "crash", art: "", page: 1, icon: "📔", title: "Щоденник Радості", teacher: "Краш", story: "A03",
    skill: "Вдячність",
    intro: "Краш знає секрет: радість росте, коли її помічаєш! Згадай три хороші речі, що сталися сьогодні, — навіть найменші. Кожна радість запалить промінчик сонця і покладе кульку в Банку радості. Записи бачиш лише ти: вони зберігаються тільки в цьому браузері.",
    moral: "Щастям не можна володіти, ним можна лише ділитися.",
    run(area, done) {
      const list = store.get("journal", []);
      const pastBalls = list.reduce((n, e) => n + (e.g ? e.g.length : 0), 0);
      const today = new Date().toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" });
      let mood = -1;
      const tags = [null, null, null];
      area.innerHTML = `<form class="jr-book" id="jf" novalidate>
        <div class="jr-left">
          <div class="jr-sun" id="sun" style="--rays:0"><span class="jr-ray r1"></span><span class="jr-ray r2"></span><span class="jr-ray r3"></span><img class="jr-core" src="${LIMG("journal-sun")}" alt=""></div>
          <p class="jr-sun-t" id="sunt">Запали три промінчики радості!</p>
          <p class="jr-label">Як ти почуваєшся сьогодні?</p>
          <div class="jr-moods" role="radiogroup" aria-label="Настрій дня">${JR_MOODS.map(([e, t], k) => `<button type="button" class="jr-mood" data-k="${k}" role="radio" aria-checked="false" aria-label="${t}" title="${t}"><img src="${LIMG("mood-" + (k + 1))}" alt=""></button>`).join("")}</div>
          <div class="jr-jar" aria-label="Банка радості: ${pastBalls} кульок">
            <div class="jr-jar-glass" id="jar">${Array.from({ length: Math.min(pastBalls, 60) }, (_, k) => `<i style="--c:${JR_MARBLE[k % JR_MARBLE.length]}"></i>`).join("")}</div>
            <small>Банка радості · <b id="jarN">${pastBalls}</b></small>
          </div>
        </div>
        <div class="jr-right">
          <p class="jr-date">${SV.BI("calendar")} ${esc(today)}</p>
          <p class="question">Що хорошого сталося сьогодні?</p>
          ${[0, 1, 2].map((k) => `<div class="jr-line" data-k="${k}">
            <span class="jr-ico" id="ji${k}">${["🌈", "⭐", "🌸"][k]}</span>
            <input name="g${k}" id="g${k}" maxlength="80" placeholder="Обери наліпку або напиши своє…" autocomplete="off" aria-label="Радість ${k + 1}">
            <div class="jr-tags">${JR_TAGS.map(([id, e, t]) => `<button type="button" class="jr-tag" data-k="${k}" data-t="${id}" title="${t}" aria-label="${t}"><img src="${LIMG("sticker-" + id)}" alt=""></button>`).join("")}</div>
          </div>`).join("")}
          <p class="jr-actions"><button class="btn gold" type="submit" id="jsave" disabled>🔔 Записати в щоденник</button></p>
        </div>
      </form>
      ${list.length ? `<details class="jr-past"><summary>${SV.BI("read")} Мої сторінки щоденника (${list.length})</summary><div class="jr-pages">${list.slice().reverse().map((e) => `<article class="jr-page">
          <header><b>${esc(e.d)}</b>${e.mood != null && JR_MOODS[e.mood] ? `<img class="jr-pmood" src="${LIMG("mood-" + (e.mood + 1))}" alt="${JR_MOODS[e.mood][1]}" title="${JR_MOODS[e.mood][1]}">` : ""}</header>
          <ul>${e.g.map((g, k) => { const t = e.tags && JR_TAGS.find((x) => x[0] === e.tags[k]); return `<li><span>${t ? `<img src="${LIMG("sticker-" + t[0])}" alt="">` : ["🌈", "⭐", "🌸"][k] || "✨"}</span>${esc(g)}</li>`; }).join("")}</ul></article>`).join("")}</div></details>` : ""}`;
      const inputs = [0, 1, 2].map((k) => $("#g" + k, area));
      const sun = $("#sun", area), sunt = $("#sunt", area), save = $("#jsave", area), jar = $("#jar", area), jarN = $("#jarN", area);
      let lit = 0;
      function refresh() {
        const n = inputs.filter((i) => i.value.trim().length > 1).length;
        if (n > lit) { sfx.note(n + 1); const m = document.createElement("i"); m.style.setProperty("--c", JR_MARBLE[(pastBalls + n) % JR_MARBLE.length]); m.className = "new"; jar.append(m); }
        else if (n < lit) { const m = jar.querySelector("i.new:last-of-type"); if (m) m.remove(); }
        lit = n;
        sun.style.setProperty("--rays", n); sun.dataset.rays = n; sun.classList.toggle("full", n === 3);
        jarN.textContent = pastBalls + n;
        sunt.textContent = n === 3 ? "Сонечко сяє! Тепер запиши радість у щоденник 🔔" : `Промінчиків: ${n} з 3`;
        inputs.forEach((i) => i.closest(".jr-line").classList.toggle("done", i.value.trim().length > 1));
        save.disabled = n < 3;
      }
      inputs.forEach((i) => i.addEventListener("input", refresh));
      area.querySelectorAll(".jr-tag").forEach((b) => b.addEventListener("click", () => {
        const k = +b.dataset.k, t = JR_TAGS.find((x) => x[0] === b.dataset.t), inp = inputs[k];
        tags[k] = t[0]; $("#ji" + k, area).innerHTML = `<img src="${LIMG("sticker-" + t[0])}" alt="${t[2]}">`;
        area.querySelectorAll(`.jr-tag[data-k="${k}"]`).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        if (!inp.value.trim() || t[3].includes(inp.value.trim()) || JR_TAGS.some((x) => x[3].includes(inp.value.trim()))) inp.value = t[3][rnd(t[3].length)];
        sfx.good(); inp.focus(); inp.select(); refresh();
      }));
      area.querySelectorAll(".jr-mood").forEach((b) => b.addEventListener("click", () => {
        mood = +b.dataset.k; sfx.note(mood);
        area.querySelectorAll(".jr-mood").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      }));
      $("#jf", area).addEventListener("submit", (e) => {
        e.preventDefault();
        const g = inputs.map((i) => i.value.trim()).filter((x) => x.length > 1);
        if (g.length < 3) return;
        const d = new Date().toLocaleDateString("uk-UA", { day: "numeric", month: "long" });
        const next = list.concat([{ d, g, mood: mood >= 0 ? mood : null, tags }]).slice(-30);
        store.set("journal", next);
        sfx.bell();
        const n = next.length;
        done(true, `Три промінчики радості записано! У щоденнику вже ${n} ${n === 1 ? "сторінка" : n < 5 ? "сторінки" : "сторінок"}, а в Банці радості — ${pastBalls + 3} кульок.`);
      });
      refresh();
    },
  });

  /* 8. Кристал Мудрості — логічні загадки Бібліотеки загадок */
  const RIDDLES = [
    ["Фін, Краш і Луна стали в чергу. Краш — не перший. Луна стоїть одразу за Фіном. Хто перший?", "Фін", ["Краш", "Луна"], "Якщо Краш не перший, а Луна — одразу за Фіном, то черга така: Фін, Луна, Краш."],
    ["У Краша 3 дзвіночки, а в Луни — на 2 більше. Скільки дзвіночків у Луни?", "5", ["6", "1"], "3 + 2 = 5."],
    ["Що важче: кілограм пір'я чи кілограм сиру?", "Однаково", ["Сир", "Пір'я"], "Кілограм — завжди кілограм!"],
    ["Сирних гір три, і на кожній сидить по дві хмаринки. Скільки всього хмаринок?", "6", ["5", "3"], "Тричі по дві — шість."],
    ["Яке число пропущене: 2, 4, 6, ?, 10", "8", ["7", "9"], "Числа зростають на 2."],
    ["Синя рибка більша за червону, а червона — більша за зелену. Яка рибка найменша?", "Зелена", ["Червона", "Синя"], "Зелена менша за червону, а червона — за синю."],
    ["Фін видихнув веселку з 7 кольорів, а вітер розвіяв 2 кольори. Скільки кольорів лишилося?", "5", ["9", "4"], "7 − 2 = 5."],
    ["Що можна побачити із заплющеними очима?", "Сон", ["Веселку", "Зірки"], "Сни бачимо із заплющеними очима."],
    ["Що стає тим більшим, чим більше з нього забираєш?", "Яма", ["Гора", "Хмаринка"], "Чим більше землі забираєш, тим більша яма."],
    ["У кімнаті 4 кути, у кожному куті сидить кіт, а навпроти кожного кота — 3 коти. Скільки всього котів?", "4", ["16", "12"], "Ті самі чотири коти бачать одне одного."],
    ["На першому дроті Абакуса 3 кристали, а на другому — удвічі більше. Скільки кристалів на другому дроті?", "6", ["5", "9"], "Удвічі більше за 3 — це 6."],
    ["Півень зніс яйце на гребені даху. У який бік воно покотиться?", "Півні не несуть яєць", ["Ліворуч", "Праворуч"], "Яйця несуть кури, а не півні!"],
  ];
  L({
    id: "riddles", guide: "aria", art: "abacus", page: 1, icon: "🔮", title: "Кристал Мудрості", teacher: "Професорка Арія та Луна", story: "B07",
    skill: "Логіка",
    intro: "У Бібліотеці загадок книги оживають і загадують загадки! Кожна розгадана загадка запалює грань Кристала Мудрості — їх шість. Запали хоча б 5! Не поспішай, а якщо важко — медальйон Луни двічі підкаже, прибравши хибну відповідь.",
    moral: "Головний код СилаВолії — не числа, а наші таланти, об'єднані разом.",
    /* Бібліотека загадок: ожила книжка загадує загадку, відповіді — кристалики-уламки,
       розгадана загадка запалює грань шестикутного Кристала Мудрості; медальйон Луни прибирає хибну відповідь (2 рази). */
    run(area, done) {
      const items = pick(RIDDLES, 6), NEED = 5, BOOKS = ["#e8692e", "#4f8fd8", "#3aa57a", "#a76bd2", "#d8a23a", "#d8577f"];
      let i = 0, right = 0, hints = 2;
      area.innerHTML = `<div class="rd-top">
          <svg class="rd-crystal" id="cry" viewBox="-60 -60 120 120" aria-label="Кристал Мудрості: граней 0 з 6">
            ${[0, 1, 2, 3, 4, 5].map((k) => { const a1 = (k * 60 - 90) * Math.PI / 180, a2 = ((k + 1) * 60 - 90) * Math.PI / 180;
              return `<polygon class="rd-facet" data-k="${k}" points="0,0 ${(52 * Math.cos(a1)).toFixed(1)},${(52 * Math.sin(a1)).toFixed(1)} ${(52 * Math.cos(a2)).toFixed(1)},${(52 * Math.sin(a2)).toFixed(1)}"/>`; }).join("")}
            <image class="rd-frame" href="${LIMG("riddles-crystal-frame")}" x="-51" y="-58" width="102" height="116"/>
            <polygon class="rd-rim" points="${[0, 1, 2, 3, 4, 5].map((k) => { const a = (k * 60 - 90) * Math.PI / 180; return `${(52 * Math.cos(a)).toFixed(1)},${(52 * Math.sin(a)).toFixed(1)}`; }).join(" ")}"/>
          </svg>
          <div class="rd-stat"><span>Загадка <b id="ri">1</b> / ${items.length}</span><span>✨ <b id="rr">0</b> / ${NEED}</span>
            <button class="rd-hint" id="rh" type="button" title="Медальйон Луни: прибрати хибну відповідь"><img src="${LIMG("riddles-luna-medallion")}" alt=""> <b id="rhn">${hints}</b></button></div>
        </div>
        <div class="rd-library" id="lib"></div>`;
      const lib = $("#lib", area), facets = [...area.querySelectorAll(".rd-facet")], cry = $("#cry", area), hb = $("#rh", area);
      function ask() {
        const [q, ok, bad, why] = items[i], opts = shuffle([ok, ...bad]);
        $("#ri", area).textContent = i + 1;
        facets.forEach((f, k) => f.classList.toggle("now", k === i));
        lib.innerHTML = `<div class="rd-scene" style="--bk:${BOOKS[i % BOOKS.length]}">
            <div class="rd-book talking" aria-hidden="true"><img src="${LIMG("riddles-book-talk")}" alt=""></div>
            <div class="rd-bubble"><p class="question">${esc(q)}</p></div>
          </div>
          <div class="rd-shards">${opts.map((o) => `<button class="rd-shard" type="button"><span>${esc(o)}</span></button>`).join("")}</div>
          <div id="rfb" aria-live="polite"></div><div class="qnext" id="rnx"></div>`;
        setTimeout(() => { const bk = $(".rd-book", lib); if (bk) bk.classList.remove("talking"); }, 1800);
        hb.disabled = hints <= 0;
        const rfb = $("#rfb", lib), rnx = $("#rnx", lib);
        lib.querySelectorAll(".rd-shard").forEach((btn) => btn.addEventListener("click", () => {
          if (rnx.childElementCount) return;
          const good = btn.textContent === ok;
          hb.disabled = true;
          lib.querySelectorAll(".rd-shard").forEach((x) => { x.disabled = true; if (x.textContent === ok) x.classList.add("right"); });
          const book = $(".rd-book", lib);
          if (good) {
            right++; sfx.good(); $("#rr", area).textContent = right;
            // уламок летить у кристал
            const a0 = btn.getBoundingClientRect(), c0 = cry.getBoundingClientRect();
            btn.style.setProperty("--fx", (c0.left + c0.width / 2 - a0.left - a0.width / 2) + "px"); btn.style.setProperty("--fy", (c0.top + c0.height / 2 - a0.top - a0.height / 2) + "px");
            btn.classList.add("fly");
            setTimeout(() => { facets[i].classList.add("lit"); cry.classList.remove("glow"); void cry.getBoundingClientRect(); cry.classList.add("glow"); }, 550);
            book.classList.add("happy"); $("img", book).src = LIMG("riddles-book-happy");
            rfb.innerHTML = teacherSay("aria", `Розгадано! ${esc(why)}`, "happy", "fb-ok");
          } else {
            btn.classList.add("wrong"); sfx.soft(); facets[i].classList.add("dark"); book.classList.add("puzzled"); $("img", book).src = LIMG("riddles-book-puzzled");
            rfb.innerHTML = teacherSay("aria", `Ця загадка хитра! ${esc(why)}`, "talk", "fb-no");
          }
          cry.setAttribute("aria-label", `Кристал Мудрості: граней ${right} з 6`);
          const last = i + 1 >= items.length;
          rnx.innerHTML = `<button class="btn" type="button">${last ? "Подивитись на Кристал ✨" : "Наступна книга →"}</button>`;
          rnx.querySelector("button").addEventListener("click", (e) => {
            e.currentTarget.disabled = true; i++;
            if (!last) return ask();
            facets.forEach((f) => f.classList.remove("now"));
            const ok5 = right >= NEED;
            if (ok5) { cry.classList.add("full"); sfx.win(); }
            setTimeout(() => done(ok5, `Розгадано загадок: ${right} з ${items.length}. ` + (ok5 ? "Кристал Мудрості сяє всіма гранями — загадки тобі під силу!" : `Щоб кристал засяяв, потрібно ${NEED} — спробуй ще раз, книги чекають!`)), ok5 ? 900 : 0);
          });
        }));
      }
      hb.addEventListener("click", () => {
        if (hints <= 0) return;
        const ok = items[i][1];
        const wrong = [...lib.querySelectorAll(".rd-shard:not(:disabled)")].filter((x) => x.textContent !== ok && !x.classList.contains("gone"));
        if (!wrong.length) return;
        hints--; $("#rhn", area).textContent = hints; hb.disabled = true; sfx.bell();
        const gb = wrong[rnd(wrong.length)]; gb.classList.add("gone"); setTimeout(() => { gb.hidden = true; }, 320);
        $("#rfb", lib).innerHTML = teacherSay("luna", "Мій медальйон світиться… Одна відповідь точно хибна — я її прибрала. Подумай ще!", "talk", "");
      });
      ask();
    },
  });

  /* 9. Лабораторія Емоцій — упізнай почуття і дізнайся, що допомагає */
  const FEEL = { joy: "😊 Радість", sad: "😢 Сум", fear: "😨 Страх", anger: "😠 Злість", wow: "😮 Здивування", shame: "😳 Сором" };
  const EMO = [
    ["Друг подарував малюнок, який малював спеціально для тебе.", "joy", "Скажи «дякую» — від цього радість стає подвійною."],
    ["Улюблена іграшка загубилася, і її ніде немає.", "sad", "Розкажи комусь близькому — разом легше і шукати, і сумувати."],
    ["Уночі за вікном щось зашурхотіло.", "fear", "Увімкни світло й поклич дорослого — страх меншає, коли поруч хтось є."],
    ["Хтось без дозволу зламав твою вежу з кубиків.", "anger", "Тричі глибоко вдихни і скажи словами: «Мені це неприємно»."],
    ["У коробці, яку принесли додому, — справжнє кошеня!", "wow", "Здивування — це двері до нового. Роздивись усе уважно!"],
    ["Сік випадково розлився на святковий стіл, і всі подивилися на тебе.", "shame", "Помилки бувають у всіх. Допоможи прибрати — і все минеться."],
    ["Найкращий друг переїжджає в інше місто.", "sad", "Домовтеся писати листи чи дзвонити — дружба не має кордонів."],
    ["Перед виступом на святі тремтять коліна.", "fear", "Уяви поруч Фіна, Краша і Луну — і почни з усмішки."],
    ["Молодший брат знову забрав твої олівці без дозволу.", "anger", "Поясни спокійно, як тобі важливо, — і запропонуй малювати разом."],
    ["Посеред зими на підвіконні раптом розквітла квітка.", "wow", "Світ повний маленьких чудес — їх видно тим, хто вміє дивуватися."],
    ["Зовсім вилетіло з голови привітати подругу з днем народження.", "shame", "Ніколи не пізно привітати й обійняти — подруга зрадіє."],
    ["Учитель похвалив твою казку перед усім класом.", "joy", "Поділися радістю вдома — хай світиться ще яскравіше!"],
  ];
  /* Великий Емоційний Годинник: циферблат із 6 секторів-почуттів. Ситуація з'являється на табличці,
     обираєш сектор — стрілка повертається туди; правильне почуття вмикає шестерню, перевертає будиночок
     Міста Перевернутих Емоцій назад і Луна радить, що допомагає. 5 із 7 — годинник іде знову. */
  const EG = { joy: "#ffc83d", sad: "#5b9bf0", fear: "#9b7be0", anger: "#ef5b4c", wow: "#3fc8b0", shame: "#f28cb8" };
  const EG_HOUSES = ["house", "school", "shop", "cottage", "fountain", "castle", "wheel"];
  L({
    id: "emotions", guide: "luna", art: "emotion_clock", page: 1, icon: "💗", title: "Великий Емоційний Годинник", teacher: "Луна та Фін", story: "C11",
    skill: "Розуміння почуттів",
    intro: "У Місті Перевернутих Емоцій збився Великий Емоційний Годинник — і навіть будинки стоять догори дриґом! Прочитай, що сталося, і поверни стрілку на потрібне почуття. Кожна правильна відповідь вмикає шестерню й перевертає один будиночок назад. Налаштуй 5 із 7 — і годинник знову піде!",
    moral: "Хоробрість, світло і мудрість разом лагодять навіть почуття.",
    run(area, done) {
      const keys = Object.keys(FEEL), items = pick(EMO, 7), NEED = 5, R = 92;
      let i = 0, right = 0, busy = false, angle = 0;
      const pt = (deg, r) => { const t = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(1)},${(r * Math.sin(t)).toFixed(1)}`; };
      const sector = (k) => `M0,0 L${pt(k * 60 - 30, R)} A${R},${R} 0 0 1 ${pt(k * 60 + 30, R)} Z`;
      area.innerHTML = `<div class="eg-city" aria-label="Місто: виправлено будинків 0 з ${items.length}">${items.map((_, k) => `<span class="eg-house" style="--d:${k * 0.15}s"><img src="${LIMG("city-" + EG_HOUSES[k])}" alt=""></span>`).join("")}</div>
        <div class="eg-wrap">
          <div class="eg-clock-box">
            <svg class="eg-clock" id="clk" viewBox="-110 -110 220 220">
              <circle class="eg-rim" r="106"/>
              ${keys.map((k, n) => `<g class="eg-sec" data-k="${k}" role="button" tabindex="0" aria-label="${FEEL[k].split(" ")[1]}" style="--c:${EG[k]}">
                <path d="${sector(n)}"/>${(() => { const [x, y] = pt(n * 60, 60).split(",").map(Number); return `<image class="eg-feel" href="${LIMG("feel-" + k)}" x="${x - 25}" y="${y - 25}" width="50" height="50"/>`; })()}</g>`).join("")}
              ${Array.from({ length: 12 }, (_, n) => `<line class="eg-tick" x1="0" y1="-98" x2="0" y2="-104" transform="rotate(${n * 30})"/>`).join("")}
              <image class="eg-rimimg" href="${LIMG("emotion-clock-rim")}" x="-110" y="-140" width="220" height="250"/>
              <g class="eg-hand" id="hand"><image href="${LIMG("emotion-clock-hand")}" x="-7.5" y="-82" width="15" height="90"/></g>
              <circle class="eg-hub" r="17"/>
              <clipPath id="egHub"><circle r="14"/></clipPath>
              <image href="${artImg("emotion_clock")}" x="-14" y="-14" width="28" height="28" clip-path="url(#egHub)" preserveAspectRatio="xMidYMid slice"/>
            </svg>
            <div class="eg-gears" aria-hidden="true">${items.map(() => `<img class="eg-gear" src="${LIMG("emotion-gear")}" alt="">`).join("")}</div>
          </div>
          <div class="eg-panel">
            <div class="eg-hud"><span>Подія <b id="ei">1</b> / ${items.length}</span><span><img class="eg-hgear" src="${LIMG("emotion-gear")}" alt=""> <b id="er">0</b> / ${NEED}</span></div>
            <div class="eg-sign" id="sign"></div>
            <div class="eg-legend" id="leg">${keys.map((k) => `<button type="button" class="eg-chip" data-k="${k}" style="--c:${EG[k]}"><img src="${LIMG("feel-" + k)}" alt=""><span>${FEEL[k].split(" ")[1]}</span></button>`).join("")}</div>
            <div id="efb" aria-live="polite"></div><div class="qnext" id="enx"></div>
          </div>
        </div>`;
      const clk = $("#clk", area), hand = $("#hand", area), sign = $("#sign", area), efb = $("#efb", area), enx = $("#enx", area);
      const houses = [...area.querySelectorAll(".eg-house")], gears = [...area.querySelectorAll(".eg-gear")];
      const turnTo = (deg) => { let d = ((deg - angle) % 360 + 540) % 360 - 180; angle += d; hand.style.transform = `rotate(${angle}deg)`; };
      function ask() {
        const [sit] = items[i];
        $("#ei", area).textContent = i + 1;
        sign.innerHTML = `<p class="question">${esc(sit)}</p><p class="eg-ask">Яке це почуття? Обери кнопку чи сектор.</p>`;
        sign.classList.remove("in"); void sign.offsetWidth; sign.classList.add("in");
        efb.innerHTML = ""; enx.innerHTML = ""; busy = false;
        clk.classList.remove("solved", "fail"); area.querySelectorAll(".eg-sec, .eg-chip").forEach((x) => x.classList.remove("pick", "right", "wrong"));
        area.querySelectorAll(".eg-chip").forEach((x) => (x.disabled = false));
        hand.classList.add("wobble");
      }
      function choose(k) {
        if (busy) return;
        busy = true; hand.classList.remove("wobble");
        const [, ok, tip] = items[i], good = k === ok;
        turnTo(keys.indexOf(k) * 60); sfx.note(keys.indexOf(k));
        area.querySelectorAll(".eg-chip").forEach((x) => (x.disabled = true));
        const mark = (kk, cls) => area.querySelectorAll(`[data-k="${kk}"]`).forEach((x) => x.classList.add(cls));
        setTimeout(() => {
          if (good) {
            mark(k, "right"); right++; $("#er", area).textContent = right; sfx.good();
            gears[i].classList.add("on"); houses[i].classList.add("fixed"); clk.classList.add("solved");
            efb.innerHTML = teacherSay("luna", `Так, це ${FEEL[ok].split(" ")[1].toLowerCase()}! Що допомагає: ${esc(tip)}`, "happy", "fb-ok");
          } else {
            mark(k, "wrong"); mark(ok, "right"); sfx.soft(); clk.classList.add("fail");
            gears[i].classList.add("off");
            setTimeout(() => turnTo(keys.indexOf(ok) * 60), 650);
            efb.innerHTML = teacherSay("luna", `Стрілка тремтить… Тут скоріше ${FEEL[ok].split(" ")[1].toLowerCase()}. Що допомагає: ${esc(tip)}`, "talk", "fb-no");
          }
          $(".eg-city", area).setAttribute("aria-label", `Місто: виправлено будинків ${right} з ${items.length}`);
          const last = i + 1 >= items.length;
          enx.innerHTML = `<button class="btn" type="button">${last ? "Запустити годинник ⏰" : "Наступна подія →"}</button>`;
          enx.querySelector("button").addEventListener("click", (e) => {
            e.currentTarget.disabled = true; i++;
            if (!last) return ask();
            const win = right >= NEED;
            if (win) {
              clk.classList.add("running"); area.querySelector(".eg-city").classList.add("all"); houses.forEach((h) => h.classList.add("fixed"));
              sfx.bell(); setTimeout(sfx.bell, 250); setTimeout(sfx.win, 500);
              const r = clk.getBoundingClientRect();
              if (SV.burst) SV.burst({ emojis: ["💗", "😊", "✨", "⚙️"], confetti: true, count: 40, x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight });
            }
            setTimeout(() => done(win, `Почуттів упізнано: ${right} з ${items.length}. ` + (win ? "Тік-так! Великий Емоційний Годинник знову йде, а місто стоїть як слід — ти чудово розумієш почуття!" : `Щоб годинник пішов, потрібно ${NEED} — спробуй ще раз!`)), win ? 1600 : 0);
          });
        }, 450);
      }
      area.querySelectorAll(".eg-sec").forEach((g) => {
        g.addEventListener("click", () => choose(g.dataset.k));
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(g.dataset.k); } });
      });
      area.querySelectorAll(".eg-chip").forEach((b) => b.addEventListener("click", () => choose(b.dataset.k)));
      ask();
    },
  });

  /* 10. Майстерня Артефактів — Чарівна Кузня Олівця «ФарбоСвіт»: 4 кроки-руни (форма → фарба → сила → ім'я),
     живий вівтар із заготовкою, флакони фарби, руни сили з аурою, чарівний кубик імен; наприкінці Олівець малює
     ілюстрацію з галереї просто на вівтарі (SV.crafts), і витвір потрапляє в «Мої скарби». */
  const WF_POWER_WORD = { courage: "Сміливості", calm: "Спокою", friendship: "Дружби", insight: "Розгадок", joy: "Радості", warmth: "Тепла" };
  const WF_POWER_ICO = { courage: "🔥", calm: "🫧", friendship: "💞", insight: "🔮", joy: "🌟", warmth: "🌸" };
  const WF_SAY = [
    "Ласкаво прошу до Кузні! Почнімо з форми — яку заготовку покладемо на вівтар?",
    "Чудова заготовка! Тепер обери чарівну фарбу — Олівець «ФарбоСвіт» змішає з неї сяйво.",
    "Яку силу подаруємо артефакту? Пам'ятай: Олівець втілює почуття, а не бажання.",
    "Останній штрих — ім'я! Вигадай своє або кинь чарівний кубик.",
  ];
  L({
    id: "workshop", guide: "fin", art: "farbosvit", page: 1, icon: "🎨", title: "Майстерня Артефактів", teacher: "Фін і Олівець «ФарбоСвіт»", story: "B06",
    skill: "Творчість",
    intro: "Ласкаво прошу до Чарівної Кузні! Олівець «ФарбоСвіт» втілює не бажання, а почуття. Пройди чотири руни: обери заготовку, фарбу сяйва і чарівну силу, дай артефакту ім'я — і Олівець намалює його просто на вівтарі. Витвір житиме в «Моїх скарбах».",
    moral: "Творчість — це відповідальність за те, як твої мрії вплинуть на інших.",
    run(area, done) {
      const K = SV.crafts;
      let f = -1, h = -1, pw = -1, step = 0, named = false, dice = 0;
      const STEPS = [["🔷", "Форма"], ["🧪", "Фарба"], ["✨", "Сила"], ["✒️", "Ім'я"]];
      area.innerHTML = `<div class="wf-forge">
          <div class="wf-altar" id="altar">
            <div class="craft-emblem wf-emblem" id="emb" aria-hidden="true"><span id="eico">❔</span><span class="craft-aura" id="aura"><i></i><i></i><i></i><i></i><i></i><i></i></span></div>
            <div class="wf-plate"><b id="ename">Новий артефакт</b><small id="epow">чекає на силу…</small></div>
          </div>
          <div class="wf-work">
            <ol class="wf-runes" id="runes">${STEPS.map(([ic, n], k) => `<li><button type="button" data-s="${k}"><span>${ic}</span>${n}</button></li>`).join("")}</ol>
            <div id="wsay"></div>
            <div class="wf-panel" id="panel"></div>
            <p class="wf-nav"><button class="btn ghost" id="back" type="button">← Назад</button><button class="btn" id="next" type="button">Далі →</button></p>
          </div>
        </div>`;
      const emb = $("#emb", area), eico = $("#eico", area), aura = $("#aura", area), ename = $("#ename", area), epow = $("#epow", area);
      const panel = $("#panel", area), next = $("#next", area), back = $("#back", area);
      const chosen = () => [f, h, pw][step] >= 0 || step === 3;
      const nameNow = () => (named ? $("#wn", area)?.value : "") || (f >= 0 && h >= 0 ? K.autoName(K.SHAPES[f], K.HUES[h]) : f >= 0 ? K.SHAPES[f].n : "Новий артефакт");
      function altar() {
        eico.textContent = f >= 0 ? K.SHAPES[f].icon : "❔";
        emb.style.setProperty("--glow", h >= 0 ? K.HUES[h].hex : "#d8b46a");
        aura.dataset.p = pw >= 0 ? K.POWERS[pw].k : "";
        aura.hidden = pw < 0;
        ename.textContent = nameNow();
        epow.textContent = pw >= 0 ? K.POWERS[pw].label : "чекає на силу…";
      }
      const bump = () => { emb.classList.remove("bump"); void emb.offsetWidth; emb.classList.add("bump"); };
      function render() {
        area.querySelectorAll("#runes button").forEach((b) => {
          const k = +b.dataset.s;
          b.classList.toggle("now", k === step); b.classList.toggle("done", [f, h, pw][k] >= 0 && k !== step);
          b.disabled = k > 0 && [f, h, pw].slice(0, k).some((x) => x < 0);
        });
        $("#wsay", area).innerHTML = teacherSay("fin", WF_SAY[step], "talk", "");
        if (step === 0) panel.innerHTML = `<div class="wf-shapes">${K.SHAPES.map((x, k) => `<button type="button" class="wf-tile" data-k="${k}" aria-pressed="${k === f}"><img src="${LIMG("blank-" + x.k)}" alt="">${x.n}</button>`).join("")}</div>`;
        if (step === 1) panel.innerHTML = `<div class="wf-vials">${K.HUES.map((x, k) => `<button type="button" class="wf-vial" data-k="${k}" style="--hc:${x.hex}" aria-pressed="${k === h}"><i class="wf-flask"><b></b></i><span>${x.label}</span></button>`).join("")}</div>`;
        if (step === 2) panel.innerHTML = `<div class="wf-powers">${K.POWERS.map((x, k) => `<button type="button" class="wf-rune" data-k="${k}" aria-pressed="${k === pw}"><img class="wf-ri" src="${LIMG("rune-" + x.k)}" alt=""><b>${x.label}</b><small>${esc(x.desc.split(/[.—]/)[0])}</small></button>`).join("")}</div>`;
        if (step === 3) {
          panel.innerHTML = `<label class="ws-label" for="wn">Ім'я артефакту</label>
            <div class="wf-name"><input id="wn" maxlength="40" autocomplete="off" value="${esc(nameNow())}"><button type="button" class="wf-dice" id="dice" title="Чарівний кубик імен" aria-label="Кинути чарівний кубик імен"><img src="${LIMG("forge-dice")}" alt=""></button></div>
            <p class="hint">Це ім'я з'явиться на картці у «Моїх скарбах».</p>`;
          const wn = $("#wn", area);
          wn.addEventListener("input", () => { named = true; altar(); });
          $("#dice", area).addEventListener("click", (e) => {
            const S = K.SHAPES[f], A = K.autoName(S, K.HUES[h]), W = WF_POWER_WORD[K.POWERS[pw].k];
            const opts = [`${A} ${W}`, `${S.n} ${W}`, `${S.n} з Країни Мрій`, `${A} Фарбосвіту`, `${S.n}-Світлячок`, A];
            wn.value = opts[dice++ % opts.length]; named = true; altar(); bump(); sfx.note(dice);
            e.currentTarget.classList.remove("roll"); void e.currentTarget.offsetWidth; e.currentTarget.classList.add("roll");
          });
        }
        panel.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
          const k = +b.dataset.k;
          if (step === 0) f = k; else if (step === 1) h = k; else pw = k;
          panel.querySelectorAll("[data-k]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          if (step === 1) { b.classList.remove("pour"); void b.offsetWidth; b.classList.add("pour"); }
          sfx.note(k); altar(); bump(); sync();
          area.querySelectorAll("#runes button").forEach((r) => { const s2 = +r.dataset.s; r.disabled = s2 > 0 && [f, h, pw].slice(0, s2).some((x) => x < 0); });
        }));
        panel.classList.remove("in"); void panel.offsetWidth; panel.classList.add("in");
        sync();
      }
      function sync() {
        back.hidden = step === 0;
        next.disabled = !chosen();
        next.className = step === 3 ? "btn gold" : "btn";
        next.textContent = step === 3 ? "🖍️ Намалювати артефакт" : "Далі →";
      }
      area.querySelectorAll("#runes button").forEach((b) => b.addEventListener("click", () => { step = +b.dataset.s; render(); }));
      back.addEventListener("click", () => { if (step > 0) { step--; render(); } });
      next.addEventListener("click", async () => {
        if (step < 3) { step++; return render(); }
        // Олівець малює просто на вівтарі
        next.disabled = true; back.hidden = true;
        area.querySelectorAll("#runes button, #panel button, #panel input").forEach((x) => (x.disabled = true));
        const item = { ...K.make(f, h, pw, $("#wn", area).value), painted: true };
        $("#wsay", area).innerHTML = teacherSay("fin", "Тсс… Олівець «ФарбоСвіт» уже малює!", "talk", "");
        emb.classList.add("painting"); sfx.bell();
        const src = K.gallery(item);
        const ready = new Promise((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => ok(false); im.src = src; });
        const [has] = await Promise.all([ready, wait(2600)]);
        if (has) { emb.insertAdjacentHTML("beforeend", `<img class="craft-img reveal" src="${src}" alt="">`); emb.append(aura); }
        else item.painted = false;
        emb.classList.remove("painting"); sfx.win();
        const r = emb.getBoundingClientRect();
        if (SV.burst) SV.burst({ emojis: [WF_POWER_ICO[item.powerKey], item.icon, "✨"], count: 34, x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight });
        const all = K.list().concat([item]).slice(-12);
        K.save(all);
        const idx = all.length - 1;
        await wait(900);
        area.innerHTML = `<div class="ws-done wf-done">
          ${teacherSay("fin", `Готово! «${esc(item.name)}» уже чекає у твоїх скарбах. ${esc(item.power)}. Торкнись картки, щоб роздивитися ближче.`, "happy", "big")}
          <div class="ws-made" id="made">${K.card(item, idx)}</div>
          <p class="qnext"><button class="btn ghost" id="again" type="button">🔨 Створити ще один</button><button class="btn gold" id="fin" type="button">Завершити урок ⭐</button></p></div>`;
        const refresh = () => { const a2 = K.list(); $("#made", area).innerHTML = K.card(a2[idx], idx); K.bind($("#made", area), refresh); };
        K.bind($("#made", area), refresh);
        $("#again", area).addEventListener("click", () => this.run(area, done));
        $("#fin", area).addEventListener("click", () => done(true, `«${item.name}» живе у твоїх скарбах. ${item.desc}`));
      });
      altar(); render();
    },
  });

  /* ---------- спільна вікторина ---------- */
  const PRAISE = ["Правильно!", "Чудово!", "Так тримати!", "Блискуче!", "Саме так!"];
  const CHEER = ["Не зовсім — але ти вже ближче!", "Нічого страшного, помилки вчать!", "Майже! Подивись, яка відповідь правильна."];
  function quiz(area, done, items, need, how) {
    let i = 0, right = 0, streak = 0;
    const guide = area.dataset.guide || "owl";
    function ask() {
      const it = items[i];
      const opts = shuffle([it.ok, ...it.bad]);
      area.innerHTML = `<div class="hud"><span>Запитання <b>${i + 1}</b> / ${items.length}</span>
          <span class="qpath" aria-hidden="true">${items.map((_, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}"></i>`).join("")}</span>
          <span>✅ ${right}${streak >= 2 ? ` <b class="streak">🔥 ${streak}</b>` : ""}</span></div>
        <div class="qcard">${it.img ? `<div class="qimg ${it.imgCls || ""}"><img src="${it.img}" alt=""></div>` : it.big ? `<div class="qbig" aria-hidden="true">❓</div>` : ""}
          <p class="question">${it.q}</p><div class="answers">${opts.map((o) => `<button class="answer" type="button">${esc(o)}</button>`).join("")}</div>
        <div id="fb" aria-live="polite"></div><div class="qnext" id="nx"></div></div>`;
      const fb = $("#fb", area), nx = $("#nx", area);
      area.querySelectorAll(".answer").forEach((b) => b.addEventListener("click", () => {
        if (nx.childElementCount) return;
        const ok = b.textContent === it.ok;
        area.querySelectorAll(".answer").forEach((x) => { x.disabled = true; if (x.textContent === it.ok) x.classList.add("right"); });
        if (ok) {
          right++; streak++; sfx.good();
          if (it.imgOk) { const q = $(".qimg img", area); if (q) { q.src = it.imgOk; q.parentElement.classList.add("ok"); } else $(".qcard", area).insertAdjacentHTML("afterbegin", `<div class="qimg ok"><img src="${it.imgOk}" alt=""></div>`); }
          if (it.big) { const bg = $(".qbig", area); if (bg) { bg.textContent = it.big; bg.classList.add("ok"); } }
          fb.innerHTML = teacherSay(guide, `${PRAISE[rnd(PRAISE.length)]}${streak >= 3 ? ` Уже ${streak} поспіль! 🔥` : ""} ${esc(it.after || "")}`, "happy", "fb-ok");
        } else {
          streak = 0; b.classList.add("wrong"); sfx.soft();
          fb.innerHTML = teacherSay(guide, `${CHEER[rnd(CHEER.length)]} ${esc(it.after || "")}`, "talk", "fb-no");
        }
        const s = it.sid && story(it.sid);
        nx.innerHTML = `${s && readable(s) ? `<a class="btn ghost" href="read.html?id=${s.id}" target="_blank"><img class="bi" src="assets/img/icons/icon-read.webp" alt=""> «${esc(s.title)}»</a>` : ""}<button class="btn" type="button">${i + 1 < items.length ? "Далі →" : "Результат"}</button>`;
        nx.querySelector("button").addEventListener("click", (e) => { e.currentTarget.disabled = true; i++; i < items.length ? ask() : done(right >= need, `Правильних відповідей: ${right} з ${items.length}.` + (right >= need ? ` ${how}` : ` Потрібно ${need} — спробуй ще раз!`)); });
      }));
    }
    ask();
  }

  /* ---------- сторінка уроку ---------- */
  SV.pages.lesson = function (main) {
    const id = new URLSearchParams(location.search).get("id");
    const les = LESSONS.find((l) => l.id === id);
    if (!les) { main.innerHTML = `<section class="section wrap"><h1>Урок не знайдено</h1><p><a class="btn" href="school.html#lessons">До школи</a></p></section>`; return; }
    document.title = les.title + " — Школа «ШляхдоМрій»";
    const s = story(les.story);
    main.innerHTML = `<section class="section wrap lesson">
      <div class="lesson-top"><a class="btn ghost" href="school.html#lessons">← До школи</a>
        <button class="icon-btn" id="mute" type="button" aria-pressed="${muted()}" title="Звук">${muted() ? SV.BX("mute", "🔇") : SV.BX("sound", "🔊")}</button></div>
      <div class="lesson-box card" id="box"></div></section>`;
    const box = $("#box", main);
    const mb = $("#mute", main);
    mb.addEventListener("click", () => { store.set("mute", !muted()); mb.innerHTML = muted() ? SV.BX("mute", "🔇") : SV.BX("sound", "🔊"); mb.setAttribute("aria-pressed", String(muted())); });
    const banner = lessonBanner(les);
    function intro() {
      box.innerHTML = `${banner ? `<div class="lesson-banner"><img src="${banner}" alt=""><div class="lb-title"><span class="lb-ico">${LICO(les)}</span><h1>${esc(les.title)}</h1></div></div>` : ""}
        <div class="body lesson-intro">
        ${banner ? "" : `<div class="lesson-icon">${LICO(les)}</div><h1>${esc(les.title)}</h1>`}
        <div class="chips" style="justify-content:center"><span class="chip"><img class="bi hc-mini" src="${(TEACH[les.guide] || TEACH.owl).talk}" alt=""> ${esc(les.teacher)}</span><span class="chip crash">${SV.BI("power")} ${esc(les.skill)}</span>${stars()[les.id] ? `<span class="chip fin">${SV.STAR} Зірку здобуто</span>` : ""}</div>
        ${teacherSay(les.guide, esc(les.intro), "talk", "big")}
        ${les.art ? `<div class="prize-hint"><img src="${artImg(les.art)}" alt=""><span>Нагорода за урок: <b>${esc((byId(C.artifacts, les.art) || {}).name || "")}</b> оживе!</span></div>` : ""}
        <button class="btn gold big-go" id="go" type="button">Почати урок ▶</button>
        ${s && readable(s) ? `<p class="hint">За казкою <a href="read.html?id=${s.id}">«${esc(s.title)}»</a></p>` : ""}</div>`;
      $("#go", box).addEventListener("click", play);
    }
    function play() {
      box.innerHTML = `<div class="play" id="area" data-guide="${les.guide}"></div>`;
      les.run($("#area", box), finish);
    }
    function finish(ok, text) {
      if (ok) { giveStar(les.id); sfx.win(); if (SV.burst) SV.burst({ emojis: [les.icon, "⭐"], confetti: true, count: 64 }); }
      const all = LESSONS.every((l) => stars()[l.id]);
      const nextL = LESSONS.find((l) => !stars()[l.id]);
      setTimeout(() => {
        const art = ok && les.art && byId(C.artifacts, les.art);
        box.innerHTML = `<div class="body lesson-intro">
          ${art ? `<div class="prize"><img src="${artImg(les.art, true)}" alt="${esc(art.name)}"><span class="prize-star">${SV.STAR}</span></div><p class="kicker" style="margin:10px 0 0">Артефакт ожив: ${esc(art.name)}</p>` : `<div class="lesson-icon">${ok ? SV.STAR : SV.BI("sprout")}</div>`}
          <h1>${ok ? "Урок пройдено!" : "Майже вийшло!"}</h1>
          ${teacherSay(les.guide, esc(text), ok ? "happy" : "talk", "big")}
          ${ok ? `<div class="moral"><b>Урок:</b> ${esc(les.moral)}</div>` : ""}
          <div class="chips" style="justify-content:center;gap:12px">
            <button class="btn ${ok ? "ghost" : ""}" id="again" type="button">↺ ${ok ? "Ще раз" : "Спробувати знову"}</button>
            ${ok && nextL ? `<a class="btn" href="lesson.html?id=${nextL.id}">Далі: ${esc(nextL.title)} →</a>` : ""}
            ${ok && all ? `<a class="btn" href="school.html#diploma">${SV.BX("diploma", "🎓")} Отримати диплом</a>` : ""}
            <a class="btn ghost" href="school.html#lessons">До школи</a>
          </div></div>`;
        $("#again", box).addEventListener("click", play);
      }, ok ? 500 : 200);
    }
    intro();
  };

  /* зони школи: кожен урок живе у своїй залі */
  const ZONES = [
    { icon: "☀️", img: "hall-joy", name: "Академія Радості", desc: "Тут учаться помічати хороше й ділитися радістю — як Краш зі своїм дзвіночком.", c: "var(--crash)", ids: ["joy", "journal"] },
    { icon: "🌙", img: "hall-luna", name: "Клас мудрості Луни", desc: "Пам'ять і знання казок. Медальйон Луни світиться, коли ти думаєш.", c: "var(--luna)", ids: ["potion", "knowledge"] },
    { icon: "📚", img: "hall-riddles", name: "Бібліотека загадок", desc: "Книги тут розмовляють — і загадують загадки.", c: "var(--magic)", ids: ["riddles"] },
    { icon: "💗", img: "hall-emotions", name: "Лабораторія емоцій", desc: "Вчимося розуміти почуття — свої й чужі.", c: "var(--pink)", ids: ["emotions", "friendship"] },
    { icon: "🎨", img: "hall-workshop", name: "Майстерня творчості", desc: "Олівець «ФарбоСвіт» втілює почуття в кольори й чарівні речі.", c: "var(--mint)", ids: ["workshop"] },
    { icon: "🏆", img: "hall-trials", name: "Зала випробувань", desc: "Камінь «ДодайСил» і великий іспит «СловоСтріл» — для найсміливіших.", c: "var(--fin)", ids: ["faith", "exam"] },
  ];

  /* ---------- розділ уроків і диплом на сторінці школи ---------- */
  function schoolSection(el) {
    const st = stars();
    const n = LESSONS.filter((l) => st[l.id]).length;
    const all = n === LESSONS.length;
    const name = store.get("pupil", "");
    const gradDate = () => {
      let d = store.get("gradDate", "");
      if (!d) { d = new Date().toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" }); store.set("gradDate", d); }
      return d;
    };
    const lessonCard = (l) => { const b = lessonBanner(l), t = TEACH[l.guide]; return `<a class="card magic-card lesson-card${st[l.id] ? " done" : ""}" href="lesson.html?id=${l.id}">
        <div class="mc-pic">${b ? `<img class="mc-ban" src="${b}" alt="" loading="lazy">` : ""}${t ? `<img class="mc-teacher" src="${t.talk}" alt="" loading="lazy">` : ""}<span class="mc-skill">${esc(l.skill)}</span></div>
        <div class="body"><div class="magic-ico"><img src="${lessonArt(l)}" alt="" loading="lazy"></div><h3>${esc(l.title)}</h3><p>${esc(l.teacher)}</p>
        <span class="mc-go">${st[l.id] ? `<img class="lc-star" src="${LIMG("lesson-star")}" alt=""> Пройдено · ще раз` : "Почати ▶"}</span></div></a>`; };
    el.innerHTML = `<h2>Зали школи</h2>
      <p class="lead">Школа «ШляхдоМрій» — це шість чарівних зал. У кожній — уроки-ігри. Пройди всі ${LESSONS.length}, збери зірки — і Сова-Всезнайка вручить тобі диплом!</p>
      <div class="star-row" aria-label="Зібрано зірок: ${n} з ${LESSONS.length}">${LESSONS.map((l) => `<img class="${st[l.id] ? "on" : ""}" src="${LIMG(st[l.id] ? "lesson-star" : "lesson-star-empty")}" alt="" title="${esc(l.title)}">`).join("")} <b>${n} / ${LESSONS.length}</b></div>
      <div class="zones">${ZONES.map((z) => {
        const ls = z.ids.map((id) => LESSONS.find((l) => l.id === id)).filter(Boolean);
        const k = ls.filter((l) => st[l.id]).length;
        return `<section class="zone${k === ls.length ? " complete" : ""}" style="--zc:${z.c}">
          <header class="zone-head"><img class="zone-ico" src="${LIMG(z.img)}" alt=""><div><h3>${esc(z.name)}</h3><p>${esc(z.desc)}</p></div>
            <span class="zone-count">${k === ls.length ? "✓ " : ""}${k} / ${ls.length} <img src="${LIMG("lesson-star")}" alt="зірок"></span></header>
          <div class="grid lessons-grid magic-grid">${ls.map(lessonCard).join("")}</div></section>`; }).join("")}</div>
      <div id="diploma" class="diploma-wrap">${all ? `
        <div class="diploma-intro no-print">
          <img class="diploma-founder" src="${TEACH.founder.happy}" alt="Засновник школи">
          <p class="lead">Вітаю! Усі ${LESSONS.length} уроків пройдено — Засновник школи вручає тобі диплом випускника. Впиши своє ім'я в золоту рамку і надрукуй!</p>
        </div>
        <div class="diploma-sheet">
          <img class="diploma-bg" src="assets/img/school/diploma.jpg" alt="Диплом випускника школи «Шлях до Мрій»: присвоєно почесне звання «Майстер власної долі»">
          <input id="pupil" class="diploma-name" type="text" maxlength="32" placeholder="Твоє ім'я" value="${esc(name)}" aria-label="Ім'я випускника" autocomplete="off">
          <span class="diploma-date">${esc(gradDate())}</span>
        </div>
        <p class="diploma-actions no-print"><button class="btn gold" id="print" type="button">${SV.BX("diploma", "🖨")} Надрукувати диплом</button></p>` : `<p class="hint">${SV.BX("diploma", "🎓")} Диплом відкриється, коли збереш усі ${LESSONS.length} зірок. Лишилося: ${LESSONS.length - n}.</p>`}</div>`;
    const inp = $("#pupil", el);
    if (inp) inp.addEventListener("input", () => store.set("pupil", inp.value));
    const pr = $("#print", el);
    if (pr) pr.addEventListener("click", () => { document.body.classList.add("print-diploma"); window.print(); setTimeout(() => document.body.classList.remove("print-diploma"), 500); });
  }

  /* стилізований значок кожного уроку (для карток на головній) */
  const LESSON_ART = { joy: "joy-sun", potion: "potion-ready", friendship: "sticker-people", faith: "faith-gem-on", knowledge: "knowledge-key",
    exam: "hall-trials", journal: "journal-jar", riddles: "riddles-book-talk", emotions: "feel-joy", workshop: "hall-workshop" };
  const lessonArt = (l) => LIMG(LESSON_ART[l.id] || "lesson-star");
  window.SVLessons = { LESSONS, schoolSection, lessonBanner, lessonArt, TEACH };
})();
