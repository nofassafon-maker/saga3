/* СилаВолія — спільна логіка сторінок. Дані — window.SAGA з data.js (генерує tools/build.py). */
(function () {
  "use strict";
  const D = window.SAGA;
  const C = D.canon;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const byId = (list, id) => list.find((x) => x.id === id);
  const story = (id) => byId(D.stories, id);
  const readable = (s) => s.pages.length > 0;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sv:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sv:" + k, JSON.stringify(v)); } catch (e) { /* без пам'яті */ } },
  };
  /* які анімації героїв уже є в assets/img/heroes (додавати сюди, коли з'являються файли) */
  const HERO_ALIVE = new Set(["fin-alive.webp", "crash-alive.webp", "luna-alive.webp", "fin-artifact-alive.webp", "crash-artifact-alive.webp", "luna-artifact-alive.webp"]);
  const HERO_STYLE = {
    fin: { c: "var(--fin)", cs: "var(--fin-soft)", icon: "🐉", sym: "❤️", si: "heart", chip: "fin" },
    crash: { c: "var(--crash)", cs: "var(--crash-soft)", icon: "🐶", sym: "☀️", si: "sun", chip: "crash" },
    luna: { c: "var(--luna)", cs: "var(--luna-soft)", icon: "🐩", sym: "🌙", si: "moon", chip: "luna" },
  };
  const seriesName = (id) => (byId(D.series, id) || {}).name || id;
  const storyLink = (id) => {
    const s = story(id);
    if (!s) return "";
    return readable(s) ? `<a class="chip" href="read.html?id=${s.id}">${esc(s.title)}</a>` : `<span class="chip">${esc(s.title)} · скоро</span>`;
  };

  /* картки артефактів: готові ілюстровані картки з assets/img/artifacts (назва й опис — в alt) */
  const artImg = (a, cls = "") => a.img ? `<img class="art-img${cls ? " " + cls : ""}" src="${a.img}-s.jpg" srcset="${a.img}-s.jpg 320w, ${a.img}.jpg 640w" sizes="(max-width: 560px) 88vw, 300px" alt="${esc(a.name)}: ${esc(a.desc)}" loading="lazy" width="320" height="388">` : "";
  function artCard(a, extra = "") {
    return a.img
      ? `<div class="card art-card">${artImg(a)}${extra ? `<div class="body">${extra}</div>` : ""}</div>`
      : `<div class="card art-card no-img"><div class="body"><div class="tc-ico">${BI("sparkle")}</div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${extra}</div></div>`;
  }

  /* артефакти зі «живими» GIF (assets/img/artifacts/<id>.gif) */
  const ART_GIF = new Set(["abacus", "friendship_scent", "emotion_clock", "farbogray", "dodaysyl", "feeling_key", "compass", "crystal", "whisper_shell", "empathy_seed", "bond_thread", "farbosvit", "zbyrayznan", "bell_tower"]);
  function worldArtCard(a) {
    const open = a.stories.some((id) => store.get("read", {})[id]), gif = open && a.img && ART_GIF.has(a.id);
    const chips = `<div class="chips">${a.stories.map(storyLink).join("")}</div>`;
    if (!a.img) return artCard(a, chips);
    return `<div class="card art-card art-view-card${open ? " open" : ""}${gif ? " has-gif" : ""}" data-art="${a.id}" tabindex="0" role="button" aria-label="Переглянути артефакт: ${esc(a.name)}">
      ${artImg(a)}${gif ? `<span class="art-play" aria-hidden="true">${BI("sparkle")}</span>` : ""}<div class="body">${chips}</div></div>`;
  }
  /* перегляд артефакту: велике зображення; відкритий у Скарбниці — оживає анімацією */
  function viewArt(a) {
    const read = store.get("read", {}), open = a.stories.some((id) => read[id]), gif = open && ART_GIF.has(a.id);
    const first = a.stories.map(story).find((x) => x && readable(x));
    let dlg = document.getElementById("artView");
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "artView"; dlg.className = "art-view"; document.body.append(dlg);
      dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); });
    }
    dlg.innerHTML = `<div class="av-box${open ? " open" : ""}">
      <button class="av-x" type="button" aria-label="Закрити">×</button>
      <div class="av-pic"><img src="${a.img}${gif ? ".gif" : ".jpg"}" alt="${esc(a.name)}: ${esc(a.desc)}"></div>
      <div class="av-text"><h2>${esc(a.name)}</h2><p>${esc(a.desc)}</p>
        <p class="av-state">${open ? `${BI("sparkle")} Відкрито у Скарбниці — артефакт ожив!` : first ? `${BX("lock", "🔒")} Прочитай «<a href="read.html?id=${first.id}">${esc(first.title)}</a>» — і артефакт оживе у твоїй Скарбниці.` : `${BX("lock", "🔒")} Відкриється згодом.`}</p>
        <div class="chips">${a.stories.map(storyLink).join("")}</div></div>
    </div>`;
    dlg.querySelector(".av-x").addEventListener("click", () => dlg.close());
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    if (gif) burst({ emojis: ["✨", "💫", "⭐"], count: 26, size: 26, y: 0.45 });
  }

  /* «до / після»: перетворення персонажа (assets/img/villains/<id>-before|-after) */
  function transform(v) {
    if (!v.img) return "";
    const im = (k, alt) => `<img class="ba-${k}" src="${v.img}-${k}-s.jpg" srcset="${v.img}-${k}-s.jpg 320w, ${v.img}-${k}.jpg 640w" sizes="(max-width: 560px) 90vw, 340px" alt="${alt}"${k === "before" ? ' loading="lazy"' : ""} width="320" height="310">`;
    return `<div class="ba" style="--p:0%">
      ${im("before", `${esc(v.name)} до перетворення: ${esc(v.essence)}`)}
      ${im("after", v.became || v.fate ? `${esc(v.name)} після перетворення: ${esc(v.became || v.fate)}` : "")}
      <span class="ba-line" aria-hidden="true"></span>
      <span class="ba-tag t-before" aria-hidden="true">До</span><span class="ba-tag t-after" aria-hidden="true">Після</span>
      <input class="ba-range" type="range" min="0" max="100" value="0" aria-label="${esc(v.name)}: порівняти до і після перетворення">
    </div>`;
  }
  /* повзунок і кнопка «Зрозуміти» для всіх карток .ba на сторінці */
  function bindTransforms(root) {
    root.addEventListener("input", (e) => {
      if (!e.target.classList.contains("ba-range")) return;
      const ba = e.target.closest(".ba");
      ba.classList.add("dragging"); ba.style.setProperty("--p", e.target.value + "%");
      ba.classList.toggle("shown", +e.target.value > 50);
    });
    root.addEventListener("change", (e) => { if (e.target.classList.contains("ba-range")) e.target.closest(".ba").classList.remove("dragging"); });
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".ba-btn");
      if (!b) return;
      const ba = b.closest(".card").querySelector(".ba"), r = ba.querySelector(".ba-range");
      const on = +r.value < 50;
      ba.classList.remove("dragging");
      r.value = on ? 100 : 0; ba.style.setProperty("--p", r.value + "%");
      ba.classList.toggle("glow", on);
      ba.classList.toggle("shown", on);
      b.innerHTML = on ? "↺ Як було спочатку" : `${BI("sparkle")} Зрозуміти`;
      b.setAttribute("aria-pressed", String(on));
    });
  }

  /* друзі СилаВолії: поза ⇄ реакція (assets/img/friends/<id>-pose|-react) */
  function friendPic(c) {
    if (!c.img) return "";
    const im = (k, alt) => `<img class="fr-${k}" src="${c.img}-${k}-s.jpg" srcset="${c.img}-${k}-s.jpg 240w, ${c.img}-${k}.jpg 480w" sizes="(max-width: 560px) 90vw, 260px" alt="${alt}"${k === "pose" ? ' loading="lazy"' : ""} width="240" height="240">`;
    return `<button class="fr-pic" type="button" aria-pressed="false" aria-label="${esc(c.name)}: показати реакцію">
      ${im("pose", esc(c.name))}${im("react", `${esc(c.name)} радіє`)}<span class="fr-hint" aria-hidden="true">${BI("sparkle")}</span></button>`;
  }
  function bindFriends(root) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".fr-pic");
      if (b) b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    });
  }

  /* ---------- шапка і підвал ---------- */
  const NAV = [["index.html", "Головна"], ["world.html", "Світ"], ["heroes.html", "Герої"], ["library.html", "Пригоди"], ["school.html", "Школа"], ["treasures.html", "Скарби"]];
  if (D.shop) NAV.push(["shop.html", "Крамниця"]);
  /* нижнє меню на телефоні: 5 головних розділів */
  const TABS = [["index.html", "🏠", "Головна"], ["world.html", "🗺️", "Світ"], ["heroes.html", "🐉", "Герої"], ["library.html", "📚", "Пригоди"], ["school.html", "🏰", "Школа"]];
  /* стилізовані значки меню (Пригоди Фіна/меню): a — спокійний, b — вибраний, c — оживлення (грає один раз на відкритій сторінці) */
  const NAV_ICO = { "index.html": "home", "world.html": "world", "heroes.html": "heroes", "library.html": "stories", "school.html": "school", "treasures.html": "treasures", "shop.html": "shop" };
  const navIco = (h, on) => NAV_ICO[h] ? `<img class="nav-ico" src="assets/img/nav/nav-${NAV_ICO[h]}-${on ? "b" : "a"}.webp" data-k="${NAV_ICO[h]}" alt="" width="32" height="32">` : "";
  function chrome(page) {
    let here = location.pathname.split("/").pop() || "index.html";
    if (here === "lesson.html") here = "school.html";        // урок — частина Школи
    const cur = (h) => (h === here ? ' aria-current="page"' : "");
    const pr = progress(), n = pr.total, nMax = pr.totalMax;
    const top = document.createElement("header");
    top.className = "top";
    top.innerHTML = `<div class="wrap">
      <a class="brand" href="index.html"><img src="assets/img/logo.png" alt=""><span>${esc(C.world.name)}</span></a>
      <nav class="nav" aria-label="Розділи">${NAV.map(([h, t]) => `<a href="${h}"${cur(h)}>${navIco(h, h === here)}${t}${h === "treasures.html" ? ` <small class="sc" title="Зібрано ${n} з ${nMax} зірок">${STAR}<span data-sc>${n}</span>/${nMax}</small>` : ""}</a>`).join("")}</nav>
      <div class="top-mini">
        <a href="treasures.html" aria-label="Мої скарби: зібрано зірок ${n} з ${nMax}"${cur("treasures.html")}>${navIco("treasures.html", here === "treasures.html")}<small><span data-sc>${n}</span>/${nMax}</small></a>
        ${D.shop ? `<a href="shop.html" aria-label="Крамниця"${cur("shop.html")}>${navIco("shop.html", here === "shop.html")}</a>` : ""}
      </div>
    </div>`;
    document.body.prepend(top);
    const tabs = document.createElement("nav");
    tabs.className = "tabbar";
    tabs.setAttribute("aria-label", "Головні розділи");
    tabs.innerHTML = TABS.map(([h, i, t]) => `<a href="${h}"${cur(h)}><span>${navIco(h, h === here)}</span>${t}</a>`).join("");
    document.body.append(tabs);
    // значок відкритої сторінки оживає один раз
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll('[aria-current="page"] .nav-ico').forEach((im) => {
        const pre = new Image(); pre.onload = () => { im.src = pre.src; }; pre.src = `assets/img/nav/nav-${im.dataset.k}-c.webp`;
      });
    }
    const foot = document.createElement("footer");
    foot.className = "foot";
    foot.innerHTML = `<div class="wrap">${esc(C.world.tagline)}<br>© ${new Date().getFullYear()} ${esc(C.world.name)}</div>`;
    document.body.insertBefore(foot, tabs);
  }

  /* ---------- секрети СилаВолії: маленькі знахідки на сторінках ---------- */
  const SECRETS = [
    { id: "star", page: "index", where: ".portal", x: "8%", y: "14%", icon: "⭐", name: "Зірка Доброти",
      msg: "У СилаВолії є правило: навіть найменший добрий вчинок здатний освітити цілий світ.", hint: "Головна — придивись до нічного неба" },
    { id: "smoke", page: "heroes", where: "main .section", x: "92%", y: "18px", icon: "🌈", name: "Веселковий Дим Фіна",
      msg: "Фін видихає не вогонь, а веселковий дим — і будь-який сум розвіюється.", hint: "Герої — поруч із заголовком" },
    { id: "nanoput", page: "world", where: ".map-wrap", x: "29%", y: "2%", icon: "☁️", name: "Сіра хмаринка НаноПута",
      msg: "НаноПут ховається в сірих хмаринках і змінює форму. Але веселка дружби завжди сильніша!", hint: "Світ — десь у небі над картою" },
    { id: "key", page: "world", where: "main .section:last-of-type", x: "96%", y: "22px", icon: "🗝️", name: "Ключ Відчуттів",
      msg: "Кришталевий ключ змінює форму від щирих почуттів. Відчини ним серце — і знайдеш друга.", hint: "Світ — біля чарівних артефактів" },
    { id: "page", page: "library", where: "main .section", x: "94%", y: "20px", icon: "📜", name: "Загублена сторінка",
      msg: "Кожна казка — це двері. Відчини їх — і на тебе чекатимуть нові друзі.", hint: "Пригоди — на верхній полиці" },
    { id: "bell", page: "school", where: "main .section", x: "95%", y: "16px", icon: "🔔", name: "Дзвіночок Радості",
      msg: "Дзень-дзелень! Дзвіночок Краша розганяє темряву і дарує сміливість не здаватися.", hint: "Школа — під самим дахом сторінки" },
    { id: "crystal", page: "lesson", where: "main .section", x: "92%", y: "8px", icon: "💎", name: "Кристал Абакуса",
      msg: "Кристали Абакуса — це уламки зірок. Кожен колір співає свою ноту.", hint: "Будь-який урок школи" },
    { id: "medallion", page: "shop", where: "main .section", x: "94%", y: "18px", icon: "💛", name: "Сяючий Медальйон Луни",
      msg: "Медальйон Луни світиться, коли ти думаєш над загадкою. Розум — теж магія!", hint: "Крамниця — біля назви" },
  ];
  const PAGE_NAMES = { index: "Головна", heroes: "Герої", world: "Світ", library: "Пригоди", school: "Школа", lesson: "Урок", shop: "Крамниця" };
  function secretsFound() { return store.get("secrets", {}); }

  function placeSecrets(page) {
    const found = secretsFound();
    SECRETS.filter((s) => s.page === page && !found[s.id]).forEach((s) => {
      const host = document.querySelector(s.where);
      if (!host) return;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "secret";
      b.style.left = s.x; b.style.top = s.y;
      b.setAttribute("aria-label", "Щось блищить…");
      b.innerHTML = `<img src="assets/img/secrets/${s.id}.webp" alt="">`;
      b.addEventListener("click", (e) => { e.stopPropagation(); collect(s, b); });
      host.append(b);
    });
  }

  function collect(s, el) {
    const found = secretsFound();
    found[s.id] = Date.now();
    store.set("secrets", found);
    const n = Object.keys(found).length;
    refreshCounters();
    el.classList.add("got");
    setTimeout(() => el.remove(), 600);
    const all = n === SECRETS.length;
    celebrate(s.icon, "Нова знахідка!", s.name, s.msg,
      all ? "Усі знахідки зібрано! Таємниць СилаВолії від тебе більше не сховати." : `+1 зірочка · знахідок ${n} з ${SECRETS.length}`,
      ["treasures.html#secrets", "До колекції"], `assets/img/secrets/${s.id}.webp`, all);
    checkBadges();
  }

  /* =====================================================================
     Гейміфікація: зірки СилаВолії, значки, колекції (усе — у цьому браузері)
     ===================================================================== */
  const LOCS_ON_MAP = () => C.locations.filter((l) => l.map);
  /* печатка-емблема місця (поки емодзі; коли з'являться картинки stamp-<id>.webp — підставляється тут) */
  const BI = (k) => `<img class="bi" src="assets/img/icons/icon-${k}.webp" alt="">`;
  /* іконки, які ще малюються (Пригоди Фіна\іконки, промпти 20–30): поки файлу нема — лишається емодзі */
  const ICON_SOON = new Set([]);
  const BX = (k, e) => (ICON_SOON.has(k) ? e : BI(k));
  const STAR = '<img class="bi" src="assets/img/secrets/star.webp" alt="">';
  const IMGI = (src) => `<img class="bi" src="${src}" alt="">`;
  /* іконка для швидкої навігації: готовий html, шлях до картинки або ключ іконки */
  const ICO = (ic) => (ic.startsWith("<") ? ic : ic.includes("/") ? IMGI(ic) : /^[a-z]+$/.test(ic) ? BI(ic) : ic);
  const SIMG = (l) => `assets/img/stamps/stamp-${l.id}.webp`;
  const SEAL = (l) => `<span class="seal-ico" aria-hidden="true"><img src="${SIMG(l)}" alt="" loading="lazy"></span>`;
  const LESSON_IDS = ["joy", "potion", "friendship", "faith", "knowledge", "exam", "journal", "riddles", "emotions", "workshop"];   // як у lessons.js
  function progress() {
    const read = store.get("read", {}), quiz = store.get("quiz", {}), stamps = store.get("stamps", {});
    const stars = store.get("stars", {}), secrets = secretsFound();
    const order = ORDER();
    const p = {
      read: order.filter((s) => read[s.id]).length, readMax: order.length,
      quiz: order.filter((s) => quiz[s.id]).length, quizMax: order.filter((s) => s.lesson).length,   // завдання є в казці з мораллю
      stamps: LOCS_ON_MAP().filter((l) => stamps[l.id]).length, stampsMax: LOCS_ON_MAP().length,
      lessons: LESSON_IDS.filter((id) => stars[id]).length, lessonsMax: LESSON_IDS.length,
      secrets: SECRETS.filter((s) => secrets[s.id]).length, secretsMax: SECRETS.length,
      readSet: read,
    };
    p.total = p.read + p.quiz + p.stamps + p.lessons + p.secrets;
    p.totalMax = p.readMax + p.quizMax + p.stampsMax + p.lessonsMax + p.secretsMax;   // скільки зірок можна зібрати
    return p;
  }
  /* хто/що з'являється в казці → відкривається, щойно казку прочитано */
  const appearsIn = (v) => new Set([...(v.stories || []), ...(v.story ? [v.story] : []), ...D.stories.filter((s) => s.villain === v.id).map((s) => s.id)]);
  const unlockedBy = (v, read) => [...appearsIn(v)].find((id) => read[id]);
  const firstReadable = (v) => [...appearsIn(v)].map(story).find((s) => s && readable(s));

  const BIMG = (id) => `assets/img/badges/badge-${id}.webp`;
  const BADGES = [
    { id: "reader1", pr: (p) => [p.read, 1], icon: "📖", name: "Перша казка", desc: "Прочитай першу казку до кінця", ok: (p) => p.read >= 1 },
    { id: "reader10", pr: (p) => [p.read, 10], icon: "📚", name: "Книголюб", desc: "Прочитай 10 казок", ok: (p) => p.read >= 10 },
    { id: "readerAll", pr: (p) => [p.read, p.readMax], icon: "🏛️", name: "Хранитель бібліотеки", desc: "Прочитай усі казки", ok: (p) => p.read >= p.readMax },
    { id: "quiz5", pr: (p) => [p.quiz, 5], icon: "🦉", name: "Мудрий читач", desc: "Виконай 5 завдань після казок", ok: (p) => p.quiz >= 5 },
    { id: "stamp1", pr: (p) => [p.stamps, 1], icon: "🧭", name: "Перший крок", desc: "Знайди першу печатку місця на карті", ok: (p) => p.stamps >= 1 },
    { id: "stamp8", pr: (p) => [p.stamps, 8], icon: "🎒", name: "Мандрівник", desc: "Збери 8 печаток місць", ok: (p) => p.stamps >= 8 },
    { id: "stampAll", pr: (p) => [p.stamps, p.stampsMax], icon: "🗺️", name: "Дослідник СилаВолії", desc: "Збери печатки всіх місць", ok: (p) => p.stamps >= p.stampsMax },
    { id: "lesson1", pr: (p) => [p.lessons, 1], icon: "🎓", name: "Учень школи", desc: "Пройди перший урок у школі «ШляхдоМрій»", ok: (p) => p.lessons >= 1 },
    { id: "lessonAll", pr: (p) => [p.lessons, p.lessonsMax], icon: "📜", name: "Випускник", desc: "Пройди всі уроки школи", ok: (p) => p.lessons >= p.lessonsMax },
    { id: "secret1", pr: (p) => [p.secrets, 1], icon: "🔍", name: "Шукач секретів", desc: "Знайди першу заховану знахідку", ok: (p) => p.secrets >= 1 },
    { id: "secretAll", pr: (p) => [p.secrets, p.secretsMax], icon: "💎", name: "Мисливець за таємницями", desc: "Знайди всі заховані знахідки", ok: (p) => p.secrets >= p.secretsMax },
    { id: "trio", pr: (p) => [(p.read ? 1 : 0) + (p.lessons ? 1 : 0) + (p.stamps ? 1 : 0), 3], icon: "🌈", name: "Серце, Світло і Розум", desc: "Прочитай казку, пройди урок і знайди печатку місця", ok: (p) => p.read && p.lessons && p.stamps },
  ];
  const earned = (p = progress()) => BADGES.filter((b) => b.ok(p));

  function refreshCounters() {
    const t = progress().total;
    document.querySelectorAll("[data-sc]").forEach((x) => { x.textContent = t; });
  }

  /* святковий салют: конфеті та/або емодзі (власний легкий canvas, без бібліотек; поважає «менше руху»)
     burst({ emojis: ["⭐"], confetti: true, count: 60, x: 0.5, y: 0.6 }) — x, y частки екрана, звідки летить */
  const BURST_COLORS = ["#6746A1", "#ffd23f", "#f3a9b9", "#77c9b1", "#7fb7e8", "#e8692e", "#ffffff"];
  let burstCv = null, burstParts = [], burstRaf = 0;
  function burst(o = {}) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!burstCv) {
      burstCv = document.createElement("canvas"); burstCv.className = "burst-cv"; burstCv.setAttribute("aria-hidden", "true");
      document.body.append(burstCv);
    }
    // модальне вікно (dialog) лежить у верхньому шарі — малюємо всередині нього, інакше салют сховається під ним
    const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
    if (burstCv.parentElement !== host) host.append(burstCv);
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    burstCv.width = W * dpr; burstCv.height = H * dpr;
    const ox = (o.x ?? 0.5) * W, oy = (o.y ?? 0.62) * H;
    const em = o.emojis || [], n = o.count || (em.length ? 26 : 70);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (o.spread || 1.9), v = 7 + Math.random() * 9;
      const isEmoji = em.length && (!o.confetti || k % 2 === 0);
      burstParts.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
        life: 0, max: 90 + Math.random() * 50, e: isEmoji ? em[k % em.length] : "", c: BURST_COLORS[k % BURST_COLORS.length],
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, size: (o.size || 30) * (0.75 + Math.random() * 0.5) });
    }
    if (!burstRaf) burstRaf = requestAnimationFrame(burstFrame);
  }
  function burstFrame() {
    const ctx = burstCv.getContext("2d"), dpr = burstCv.width / innerWidth;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    burstParts = burstParts.filter((q) => q.life < q.max);
    for (const q of burstParts) {
      q.life++; q.vy += 0.28; q.vx *= 0.985; q.vy *= 0.985; q.x += q.vx; q.y += q.vy; q.r += q.vr;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, q.life - q.max * 0.65) / (q.max * 0.35));
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r);
      if (q.e) { ctx.font = `${q.size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(q.e, 0, 0); }
      else { ctx.fillStyle = q.c; ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (burstParts.length) burstRaf = requestAnimationFrame(burstFrame);
    else { burstRaf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* сповіщення про новий значок (після того, як закриється вікно-нагорода) */
  function checkBadges() {
    const seen = store.get("badges", null);
    const now = earned().map((b) => b.id);
    if (seen === null) { store.set("badges", now); return; }      // перший візит: без «залпу» сповіщень
    const fresh = BADGES.filter((b) => now.includes(b.id) && !seen.includes(b.id));
    if (!fresh.length) return;
    store.set("badges", now);
    const show = () => fresh.forEach((b, k) => setTimeout(() => toast(b), k * 2600));
    const dlg = document.getElementById("secretDlg");
    if (dlg && dlg.open) dlg.addEventListener("close", show, { once: true }); else show();
  }
  function toast(b) {
    const t = document.createElement("a");
    t.className = "badge-toast";
    t.href = "treasures.html#badges";
    t.setAttribute("role", "status");
    t.innerHTML = `<span class="bt-ico"><img src="${BIMG(b.id)}" alt=""></span><span><small>Новий значок!</small><b>${esc(b.name)}</b></span>`;
    document.body.append(t);
    requestAnimationFrame(() => t.classList.add("in"));
    burst({ emojis: [b.icon, "⭐"], confetti: true, count: 46, y: 0.85 });
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 500); }, 4200);
  }

  function treasuresPage(main) {
    bindTransforms(main);
    bindFriends(main);
    const render = () => {
      const p = progress();
      const read = p.readSet;
      const got = new Set(earned(p).map((b) => b.id));
      const found = secretsFound();
      const stamps = store.get("stamps", {});
      const villains = C.villains, friends = C.characters;
      const lockCard = (v, extra = "") => {
        const s = firstReadable(v);
        return `<div class="card tcard locked"><div class="body"><div class="tc-ico">?</div><h3>${esc(v.name)}</h3>
          <p>${s ? `Прочитай «<a href="read.html?id=${s.id}">${esc(s.title)}</a>», щоб відкрити картку.` : "Відкриється згодом."}</p>${extra}</div></div>`;
      };
      const bar = (n, max) => `<div class="collect-progress" role="img" aria-label="${n} з ${max}"><i style="width:${max ? n / max * 100 : 0}%"></i></div>`;
      const heroOpen = p.read > 0;
      const vOpen = villains.filter((v) => unlockedBy(v, read)).length;
      const fOpen = friends.filter((v) => unlockedBy(v, read)).length;
      const aOpen = C.artifacts.filter((a) => a.stories.some((id) => read[id])).length;

      main.innerHTML = `
        <section class="section wrap" id="stars"><p class="kicker">Скарби</p><h1>Мої скарби</h1>
          <p class="lead">Тут збирається все, що ти здобуваєш у СилаВолії: зірки, значки, картки героїв і друзів, артефакти та секрети. Усе зберігається лише в цьому браузері — без реєстрації.</p>
          ${(() => { const pct = p.totalMax ? p.total / p.totalMax * 100 : 0;
            const RANKS = [[0, "Перша іскорка"], [10, "Зоряний учень"], [30, "Ловець сузір'їв"], [60, "Хранитель зорепаду"], [90, "Повне небо СилаВолії"]];
            const ri = RANKS.reduce((k, r, i) => (pct >= r[0] ? i : k), 0), nx = RANKS[ri + 1];
            const need = nx ? Math.ceil(nx[0] / 100 * p.totalMax) - p.total : 0;
            const SRC = [["read", p.readMax, "казок", "library.html"], ["quiz", p.quizMax, "завдань", "library.html"], ["stamp", p.stampsMax, "печаток", "world.html"], ["lesson", p.lessonsMax, "уроків", "school.html#lessons"], ["secret", p.secretsMax, "секретів", "#secrets"]];
            return `<div class="star-total card st-sky"><span class="sky-dots" aria-hidden="true"></span><div class="body">
            <div class="st-orb"><img src="assets/img/secrets/star.webp" alt=""><span class="st-big">${p.total}<small>/ ${p.totalMax}</small></span></div>
            <div class="st-text"><span class="st-rank"><img class="bi" src="assets/img/secrets/star.webp" alt=""> ${RANKS[ri][1]}</span><b>Зірки СилаВолії: зібрано ${p.total} з ${p.totalMax}</b>
              <p>Кожна прочитана казка, виконане завдання, печатка місця, урок і знахідка дають зірку.</p>
              <div class="st-path" role="img" aria-label="Зібрано ${p.total} з ${p.totalMax} зірок"><i style="width:${pct}%"></i>
                ${RANKS.slice(1).map((r) => `<span class="st-mile${pct >= r[0] ? " on" : ""}" style="left:${r[0]}%" title="${esc(r[1])}">★</span>`).join("")}</div>
              <p class="st-next">${nx ? `До звання «${esc(nx[1])}» — ще ${need} ${STAR}` : `Усі зорі зібрано — небо сяє! ${BI("sparkle")}`}</p>
              <div class="st-chips">${SRC.map(([k, m, t, h]) => `<a class="st-chip" href="${h}"><img src="assets/img/badges/stat-${k}.webp" alt=""><span><b>${m}</b> ${t}</span></a>`).join("")}</div></div>
          </div></div>`; })()}
          <div class="grid stat-grid">
            <a class="card stat st-read" href="library.html"><div class="body"><span class="st-ico"><img src="assets/img/badges/stat-read.webp" alt=""></span><b>${p.read} / ${p.readMax}</b><small>казок прочитано</small>${bar(p.read, p.readMax)}</div></a>
            <a class="card stat st-quiz" href="library.html"><div class="body"><span class="st-ico"><img src="assets/img/badges/stat-quiz.webp" alt=""></span><b>${p.quiz} / ${p.quizMax}</b><small>завдань після казок</small>${bar(p.quiz, p.quizMax)}</div></a>
            <a class="card stat st-stamp" href="world.html"><div class="body"><span class="st-ico"><img src="assets/img/badges/stat-stamp.webp" alt=""></span><b>${p.stamps} / ${p.stampsMax}</b><small>печаток місць</small>${bar(p.stamps, p.stampsMax)}</div></a>
            <a class="card stat st-lesson" href="school.html#lessons"><div class="body"><span class="st-ico"><img src="assets/img/badges/stat-lesson.webp" alt=""></span><b>${p.lessons} / ${p.lessonsMax}</b><small>уроків пройдено</small>${bar(p.lessons, p.lessonsMax)}</div></a>
            <a class="card stat st-secret" href="#secrets"><div class="body"><span class="st-ico"><img src="assets/img/badges/stat-secret.webp" alt=""></span><b>${p.secrets} / ${p.secretsMax}</b><small>секретів знайдено</small>${bar(p.secrets, p.secretsMax)}</div></a>
          </div>
        </section>

        ${quickNav([
          ["stars", "assets/img/secrets/star.webp", "Зірки", p.total], ["badges", "assets/img/badges/badge-trio.webp", "Значки", got.size], ["cards", '<img class="bi hc-mini" src="assets/img/heroes/fin.jpg" alt="">', "Герої", heroOpen ? 3 : 0],
          ["understood", "moon", "Зрозуміли", vOpen], ["friends", "heart", "Друзі", fOpen], ["artifacts", "gem", "Артефакти", aOpen],
          ["crafts", "assets/img/lessons/forge-flask.webp", "Витвори", store.get("crafts", []).length], ["secrets", "sparkle", "Секрети", p.secrets], ["stamps", "compass", "Печатки", p.stamps],
        ])}

        <section class="section wrap" id="badges"><h2>Магічні значки · ${got.size} з ${BADGES.length}</h2>
          <div class="badge-grid">${BADGES.map((b) => { const on = got.has(b.id), [c, m] = b.pr(p), f = Math.min(c, m);
            return `<div class="mbadge${on ? " on" : ""}" title="${esc(b.desc)}">
            <span class="mb-medal"><span class="mb-ico"><img src="${BIMG(b.id)}" alt="" loading="lazy"></span>${on ? "" : `<i class="mb-lock" aria-hidden="true">${BX("lock", "🔒")}</i>`}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small>
            ${on ? `<span class="mb-done">Здобуто!</span>` : `<span class="mb-prog" role="img" aria-label="Прогрес ${f} з ${m}"><i style="width:${m ? f / m * 100 : 0}%"></i></span><span class="mb-num">${f} / ${m}</span>`}</div>`; }).join("")}</div>
          ${p.lessons >= p.lessonsMax ? `<p style="margin-top:16px"><a class="btn gold" href="school.html#lessons">${BX("diploma", "🎓")} Мій диплом школи «ШляхдоМрій»</a></p>` : ""}
        </section>

        <section class="section wrap" id="cards"><h2>Картки героїв</h2>
          <p class="lead">${heroOpen ? "Тріо відкрито! Переверни картку на сторінці героїв, щоб побачити артефакт." : "Прочитай будь-яку казку — і картки Фіна, Краша і Луни стануть твоїми."}</p>
          <div class="grid tgrid">${C.heroes.map((h) => heroOpen
            ? `<a class="card tcard hero-t" href="heroes.html#${h.id}" style="--c:${HERO_STYLE[h.id].c}"><img src="assets/img/heroes/${h.id}.jpg" alt="${esc(h.name)}" loading="lazy"><div class="body"><h3>${esc(h.name)}</h3><p>${esc(h.symbol)} · ${esc(h.virtue)}</p></div></a>`
            : lockCard({ ...h, stories: ["A01"] })).join("")}</div>
        </section>

        <section class="section wrap" id="understood"><h2>Ті, кого зрозуміли · ${vOpen} з ${villains.length}</h2>
          <p class="lead">Картка відкривається, щойно ти дочитаєш казку, де з'являється цей персонаж.</p>
          <div class="grid tgrid">${villains.map((v) => unlockedBy(v, read)
            ? (v.img
              ? `<div class="card tcard villain-card">${transform(v)}<div class="body"><h3>${esc(v.name)}</h3><p><span class="arrow">${v.became ? "→ став:" : "→ у фіналі:"}</span> ${esc(v.became || v.fate || "")}</p><p><button class="btn ghost ba-btn" type="button" aria-pressed="false">${BI("sparkle")} Зрозуміти</button></p></div></div>`
              : `<div class="card tcard"><div class="body"><div class="tc-ico">${BI("moon")}</div><h3>${esc(v.name)}</h3><p>${esc(v.essence)}</p>${v.became ? `<p><span class="arrow">→ став:</span> ${esc(v.became)}</p>` : ""}</div></div>`)
            : v.img
              ? (() => { const s0 = firstReadable(v); return `<div class="card tcard art-card locked"><img class="art-img veiled" src="${v.img}-before-s.jpg" alt="Закрита картка персонажа" loading="lazy"><span class="art-lock" aria-hidden="true">?</span><div class="body"><h3>${esc(v.name)}</h3><p>${s0 ? `Прочитай «<a href="read.html?id=${s0.id}">${esc(s0.title)}</a>», щоб відкрити картку.` : "Відкриється згодом."}</p></div></div>`; })()
              : lockCard(v)).join("")}</div>
        </section>

        <section class="section wrap" id="friends"><h2>Друзі СилаВолії · ${fOpen} з ${friends.length}</h2>
          <div class="grid tgrid">${friends.map((v) => unlockedBy(v, read)
            ? (v.img
              ? `<div class="card tcard friend-card">${friendPic(v)}<div class="body"><h3>${esc(v.name)}</h3><p>${esc(v.who)}</p></div></div>`
              : `<div class="card tcard"><div class="body"><div class="tc-ico">${BI("heart")}</div><h3>${esc(v.name)}</h3><p>${esc(v.who)}</p></div></div>`)
            : v.img
              ? (() => { const s0 = firstReadable(v); return `<div class="card tcard friend-card locked"><div class="fr-pic"><img class="fr-pose veiled" src="${v.img}-pose-s.jpg" alt="Закрита картка друга" loading="lazy"><span class="art-lock" aria-hidden="true">?</span></div><div class="body"><h3>${esc(v.name)}</h3><p>${s0 ? `Прочитай «<a href="read.html?id=${s0.id}">${esc(s0.title)}</a>», щоб відкрити картку.` : "Відкриється згодом."}</p></div></div>`; })()
              : lockCard(v)).join("")}</div>
        </section>

        <section class="section wrap" id="artifacts"><h2>Чарівні артефакти · ${aOpen} з ${C.artifacts.length}</h2>
          <div class="grid art-grid">${C.artifacts.map((a) => {
            if (a.stories.some((id) => read[id])) return a.img ? `<div class="card art-card art-open">${artImg(a)}<div class="body"><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p></div></div>` : artCard(a);
            if (!a.img) return lockCard(a);
            const s = firstReadable(a);
            return `<div class="card art-card locked">${artImg(a, "veiled").replace(/alt="[^"]*"/, 'alt="Закрита картка артефакту"')}<span class="art-lock" aria-hidden="true">?</span>
              <div class="body"><p>${s ? `Прочитай «<a href="read.html?id=${s.id}">${esc(s.title)}</a>», щоб відкрити картку.` : "Відкриється згодом."}</p></div></div>`;
          }).join("")}</div>
        </section>

        ${(() => { const cr = store.get("crafts", []); return `<section class="section wrap" id="crafts"><h2>Мої витвори · ${cr.length}</h2>
          ${cr.length ? `<p class="lead">Натисни на витвір — і Олівець «ФарбоСвіт» намалює йому чарівну ілюстрацію.</p><div class="craft-grid">${cr.map((c, i) => [c, i]).reverse().map(([c, i]) => crafts.card(c, i)).join("")}</div>`
            : `<p class="lead">Тут житимуть артефакти, які ти створиш у <a href="lesson.html?id=workshop">Майстерні Артефактів</a>.</p>`}</section>`; })()}

        <section class="section wrap" id="secrets"><h2>Секрети СилаВолії · ${p.secrets} з ${SECRETS.length}</h2>
          <p class="lead">На сторінках сайту сховано ${SECRETS.length} чарівних знахідок. Вони маленькі й ледь помітні — придивляйся до кутків, неба і заголовків.</p>
          <div class="grid collection">${SECRETS.map((s) => found[s.id]
            ? `<div class="card got secret-got sec-${s.id}"><div class="body"><div class="secret-big"><img src="assets/img/secrets/${s.id}.webp" alt="${esc(s.name)}" loading="lazy"></div><h3>${esc(s.name)}</h3><p>${esc(s.msg)}</p><span class="chip">знайдено: ${PAGE_NAMES[s.page]}</span></div></div>`
            : `<div class="card unknown"><div class="body"><div class="secret-big">?</div><h3>Ще не знайдено</h3><p>Підказка: ${esc(s.hint)}.</p></div></div>`).join("")}</div>
        </section>

        <section class="section wrap" id="stamps"><h2>Печатки місць · ${p.stamps} з ${p.stampsMax}</h2>
          <p class="lead">Печатку дає чарівна іскорка ${BI("sparkle")}, захована на ілюстрації кожного місця. Відкрий місце на карті й знайди її!</p>
          <div class="collect-progress stamp-progress" role="img" aria-label="Зібрано ${p.stamps} з ${p.stampsMax} печаток"><i style="width:${p.stampsMax ? p.stamps / p.stampsMax * 100 : 0}%"></i></div>
          <div class="passport">${LOCS_ON_MAP().map((l, i) => { const v = stamps[l.id], d = typeof v === "number" && v > 1e12 ? new Date(v).toLocaleDateString("uk-UA", { day: "numeric", month: "short" }) : "";
            return `<a class="pstamp${v ? " on" : ""}" href="world.html#${l.id}" style="--r:${((i * 5 + 2) % 7) - 3}deg">
              <span class="ps-seal">${SEAL(l)}${v ? `<i class="ps-mark" aria-hidden="true">✓</i>` : `<i class="ps-lock" aria-hidden="true">?</i>`}</span>
              <b>${esc(l.name)}</b><small>${v ? (d ? `печатка · ${d}` : "печатку отримано") : `знайди іскорку ${BI("sparkle")}`}</small><span class="ps-no">№ ${i + 1}</span></a>`; }).join("")}</div>
          <p style="margin-top:28px"><button class="btn ghost" id="resetAll" type="button">↺ Почати все спочатку</button></p>
        </section>`;
      const cg = $("#crafts", main); if (cg) crafts.bind(cg, render);
      $("#resetAll", main).addEventListener("click", () => {
        if (!confirm("Стерти всі зірки, значки, печатки, прочитані казки, знахідки, витвори і щоденник у цьому браузері? Це не можна скасувати.")) return;
        ["secrets", "stamps", "read", "quiz", "stars", "badges", "crafts", "journal"].forEach((k) => store.set(k, ["badges", "crafts", "journal"].includes(k) ? [] : {}));
        refreshCounters(); render();
      });
      if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }

      bindQuickNav(main);
    };
    render();
  }

  /* швидка навігація по розділах сторінки (липка панель .tnav під шапкою) */
  const quickNav = (items) => `<nav class="tnav" aria-label="Розділи сторінки"><div class="tnav-in">${items.map(([id, ic, t, n]) =>
    `<a href="#${id}" data-sec="${id}"><span aria-hidden="true">${ICO(ic)}</span> ${t}${n === undefined ? "" : `<b>${n}</b>`}</a>`).join("")}</div></nav>`;
  function bindQuickNav(main) {
    // швидка навігація: плавний перехід і підсвічування розділу, який зараз на екрані
    const setHdr = () => { const h = document.querySelector("header.top"); if (h) document.documentElement.style.setProperty("--hdr-h", h.offsetHeight + "px"); };
    setHdr(); if (!window.__tnavRS) { window.__tnavRS = true; window.addEventListener("resize", setHdr); }
    const links = [...main.querySelectorAll(".tnav a")];
    links.forEach((a) => a.addEventListener("click", (e) => {
      const t = document.getElementById(a.dataset.sec); if (!t) return;
      e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" }); history.replaceState(null, "", "#" + a.dataset.sec);
    }));
    const mark = (id) => links.forEach((a) => {
      const on = a.dataset.sec === id; a.classList.toggle("on", on);
      if (on) { a.setAttribute("aria-current", "true"); const bar = a.parentElement; bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" }); } else a.removeAttribute("aria-current");
    });
    const secs = links.map((a) => document.getElementById(a.dataset.sec)).filter(Boolean);
    let cur = "", raf = 0;
    const spy = () => {
      raf = 0;
      const nav = $(".tnav", main); if (!nav || !nav.isConnected) return;
      const hdr = document.querySelector("header.top");
      const line = (hdr ? hdr.offsetHeight : 64) + nav.offsetHeight + 24;   // де буде низ прилиплої панелі
      let id = secs[0].id;
      for (const t of secs) if (t.getBoundingClientRect().top <= line) id = t.id;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = secs[secs.length - 1].id;   // самий низ сторінки
      if (id !== cur) { cur = id; mark(id); }
    };
    if (window.__tnavSpy) window.removeEventListener("scroll", window.__tnavSpy);
    window.__tnavSpy = () => { if (!raf) raf = requestAnimationFrame(spy); };
    window.addEventListener("scroll", window.__tnavSpy, { passive: true }); spy();
  }

  /* бібліотека пригод: порядок, короткий опис, прогрес читання */
  const ORDER = () => D.stories.filter((x) => readable(x) && x.status !== "draft");
  const advNo = (s) => ORDER().indexOf(s) + 1;
  function teaser(s, max = 150) {
    const p = s.pages.find((x) => x.text.length);
    if (!p) return "";
    const t = p.text.join(" ");
    if (t.length <= max) return t;
    const cut = t.slice(0, max);
    return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:—–-]\s*$/, "") + "…";
  }
  /* стан читання: 0..1 і чи дочитано */
  function readState(s) {
    if (!readable(s)) return { pct: 0, done: false, started: false };
    const done = !!store.get("read", {})[s.id];
    const pos = store.get("pos:" + s.id, 0);
    const pct = done ? 1 : Math.min(1, pos / s.pages.length);
    return { pct, done, started: !done && pos > 0 };
  }
  function storyCard(s) {
    const st = readState(s);
    const cover = s.cover ? `<img class="cover" src="${s.cover}" alt="" loading="lazy">` : `<div class="cover empty">${s.status === "no_text" ? BI("clock") : IMGI("assets/img/secrets/page.webp")}</div>`;
    const n = readable(s) ? advNo(s) : 0;
    const badge = s.status === "no_text" ? "Скоро" : s.status === "manuscript" ? "Без ілюстрацій · " + seriesName(s.series) : seriesName(s.series);
    const tags = [s.conflict && `<span class="chip luna">${esc(s.conflict)}</span>`,
      readable(s) && `<span class="chip">${BI("clock")} ≈ ${readMinutes(s)} хв</span>`,
      readable(s) && `<span class="chip crash">${BI("pages")} ${s.pages.length} стор.</span>`].filter(Boolean).join("");
    const inner = `<div class="adv-cover">${cover}
        ${st.done ? `<span class="adv-flag done">✓ Прочитано</span>` : st.started ? `<span class="adv-flag">${BI("read")} Читаю</span>` : ""}
        ${st.started ? `<span class="adv-progress"><i style="width:${Math.round(st.pct * 100)}%"></i></span>` : ""}</div>
      <div class="body"><span class="badge">${n ? `Пригода № ${String(n).padStart(2, "0")} · ` : ""}${esc(badge)}</span><h3>${esc(s.title)}</h3>
        ${readable(s) ? `<p class="adv-teaser">${esc(teaser(s))}</p>` : ""}
        ${s.lesson ? `<p class="lesson">${esc(s.lesson)}</p>` : ""}
        ${tags ? `<div class="chips">${tags}</div>` : ""}</div>`;
    return readable(s) ? `<a class="card adv-card${st.done ? " is-done" : ""}" href="read.html?id=${s.id}">${inner}</a>` : `<div class="card adv-card" aria-disabled="true">${inner}</div>`;
  }

  /* ---------- сторінки ---------- */
  const pages = {};
  pages.secrets = treasuresPage;
  pages.treasures = treasuresPage;

  /* хвилини читання: ~80 слів за хвилину (читання дитині вголос) */
  const readMinutes = (s) => Math.max(1, Math.round(s.pages.reduce((n, p) => n + p.text.join(" ").split(/\s+/).length, 0) / 80));

  /* казкова сцена першого екрана (SVG, без зовнішніх картинок) */
  /* казкова сцена першого екрана: ілюстрація + м'яке затемнення для тексту + іскорки */
  const PORTAL_SCENE = `
    <div class="portal-scene" aria-hidden="true">
      <img class="portal-bg" src="assets/img/home-bg.jpg" alt="">
      <div class="portal-shade"></div>
      <div class="sparkles">${Array.from({ length: 14 }, (_, k) =>
        `<i style="left:${(k * 37 + 7) % 96}%;top:${(k * 53 + 11) % 60}%;animation-delay:${(k % 7) * 0.7}s"></i>`).join("")}</div>
    </div>`;

  /* вхідні точки на сцені → місця на карті (там, де вони на ілюстрації) */
  const PORTAL_SPOTS = [
    { href: "world.html#cheese_mountains", x: 13, y: 46, icon: "🧀", t: "Сирні гори" },
    { href: "world.html#sweet_dreams_city", x: 84, y: 54, icon: "🍭", t: "Місто Солодких Мрій" },
    { href: "world.html#whisper_forest", x: 9, y: 74, icon: "🌳", t: "Ліс Шепотів" },
    { href: "world.html#lemonade_river", x: 60, y: 88, icon: "🍋", t: "Лимонадна річка" },
  ];

  pages.index = function (main) {
    const last = store.get("last", null);
    const lastS = last && story(last.id);
    const L = (window.SVLessons && window.SVLessons.LESSONS) || [];
    const stars = store.get("stars", {});
    const pool = D.stories.filter((s) => readable(s) && s.cover && s.series !== "D");
    const month = pool[new Date().getMonth() % pool.length];
    const found = secretsFound();
    const books = (D.shop ? D.shop.books : []).filter((b) => b.cover).slice(0, 4);
    const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];

    main.innerHTML = `
      <section class="portal">
        ${PORTAL_SCENE}
        ${PORTAL_SPOTS.map((p) => `<a class="spot" href="${p.href}" style="left:${p.x}%;top:${p.y}%"><span class="spot-ico seal-spot"><img src="assets/img/stamps/stamp-${p.href.split("#")[1]}.webp" alt=""></span><span class="spot-t">${esc(p.t)}</span></a>`).join("")}
        <div class="portal-inner wrap">
          <p class="portal-name">${esc(C.world.name)}</p>
          <h1>Світ, де добро має силу</h1>
          <p class="portal-sub">Три друзі. Безліч пригод. Магія, що живе в кожному серці.</p>
          <div class="portal-cta">
            <a class="btn gold" href="${lastS ? `read.html?id=${lastS.id}` : "read.html?id=A01"}">${lastS ? `${BI("read")} Продовжити «${esc(lastS.title)}»` : `${BI("sparkle")} Почати пригоду`}</a>
            <a class="btn glass" href="world.html"><img class="bi" src="assets/img/nav/nav-world-b.webp" alt=""> Дослідити світ</a>
          </div>
          <div class="portal-heroes">${C.heroes.map((h, k) => `
            <a class="ph" href="heroes.html#${h.id}" style="--c:${HERO_STYLE[h.id].c};animation-delay:${k * 0.5}s">
              <img src="assets/img/heroes/${h.id}.jpg" alt="${esc(h.name)}"><span>${esc(h.name)}</span></a>`).join("")}</div>
        </div>
      </section>

      <section class="section wrap">
        <p class="kicker">Знайомство</p>
        <h2>Фін, Краш і Луна</h2>
        <p class="lead">Три герої, три магічні сили, одна дружба. ${esc(C.world.core_idea)}</p>
        <div class="trio">${C.heroes.map((h) => { const st = HERO_STYLE[h.id];
          return `<a class="card trio-card" href="heroes.html#${h.id}" style="--c:${st.c};--cs:${st.cs}">
            <img class="cover" src="assets/img/heroes/${h.id}.jpg" alt="" loading="lazy">
            <div class="body"><span class="chip ${st.chip}">${BI(st.si)} ${esc(h.symbol)}</span><h3>${esc(h.name)}</h3>
              <p>${esc(h.virtue)}. Артефакт: ${esc(h.artifact.replace(/\s*\(.*\)$/, ""))}.</p></div></a>`; }).join("")}</div>
      </section>

      <section class="section band">
        <div class="wrap">
          <p class="kicker">Карта</p>
          <h2>Досліджуй СилаВолію</h2>
          <p class="lead">${esc(C.world.description)}</p>
          <a class="mini-map" href="world.html" aria-label="Відкрити карту світу">
            <svg viewBox="0 0 ${MAP_W} ${MAP_H}" aria-hidden="true">${MAP_TERRAIN}
            </svg>
            <span class="btn">Відкрити карту — ${C.locations.length} чарівних місць →</span>
          </a>
        </div>
      </section>

      ${month ? `<section class="section wrap">
        <p class="kicker">Історія ${MONTHS[new Date().getMonth()]}</p>
        <div class="month card">
          <img src="${month.cover}" alt="Обкладинка «${esc(month.title)}»">
          <div class="body">
            <span class="badge">${esc(seriesName(month.series))}</span>
            <h2>${esc(month.title)}</h2>
            ${month.conflict ? `<p>${esc(month.conflict)}</p>` : ""}
            ${month.lesson ? `<p class="lesson">${esc(month.lesson)}</p>` : ""}
            <div class="chips"><span class="chip">${BI("clock")} ≈ ${readMinutes(month)} хв</span><span class="chip luna">${BI("pages")} ${month.pages.length} стор.</span></div>
            <p><a class="btn" href="read.html?id=${month.id}">Читати історію</a></p>
          </div>
        </div>
      </section>` : ""}

      ${L.length ? `<section class="section wrap">
        <p class="kicker">Магія</p>
        <h2>Спробуй магію сам</h2>
        <p class="lead">Уроки школи «ШляхдоМрій» — це міні-ігри. За кожен пройдений урок — зірка. Зібрано: <b>${L.filter((l) => stars[l.id]).length} з ${L.length}</b> ${STAR}</p>
        <div class="grid magic-grid">${(() => { const SL = window.SVLessons, todo = L.filter((l) => !stars[l.id]); return (todo.length >= 3 ? todo : L).slice(0, 3).map((l) => {
          const ban = SL.lessonBanner(l), t = SL.TEACH[l.guide];
          return `<a class="card magic-card${stars[l.id] ? " done" : ""}" href="lesson.html?id=${l.id}">
          <div class="mc-pic">${ban ? `<img class="mc-ban" src="${ban}" alt="" loading="lazy">` : ""}${t ? `<img class="mc-teacher" src="${t.talk}" alt="" loading="lazy">` : ""}<span class="mc-skill">${esc(l.skill)}</span></div>
          <div class="body"><div class="magic-ico"><img src="${SL.lessonArt(l)}" alt="" loading="lazy"></div><h3>${esc(l.title)}</h3><p>${esc(l.teacher)}</p>
            <span class="mc-go">${stars[l.id] ? `${STAR} Пройдено · ще раз` : "Грати ▶"}</span></div></a>`; }).join(""); })()}</div>
        <p style="margin-top:18px"><a class="btn ghost" href="school.html#lessons">Усі уроки →</a></p>
      </section>` : ""}

      <section class="section wrap">
        <div class="secret-teaser card">
          <div class="body">
            <p class="kicker">Секрет</p>
            <h2>Щось заховано у світі…</h2>
            <p>На сторінках СилаВолії сховано ${SECRETS.length} чарівних знахідок. Придивляйся до дрібниць — і збирай колекцію!</p>
            <div class="secret-row">${SECRETS.map((s) => `<span class="${found[s.id] ? "on" : ""}" title="${found[s.id] ? esc(s.name) : "Ще не знайдено"}">${found[s.id] ? `<img src="assets/img/secrets/${s.id}.webp" alt="">` : "?"}</span>`).join("")}</div>
            <p><a class="btn gold" href="treasures.html#secrets">Моя колекція · ${Object.keys(found).length} / ${SECRETS.length}</a></p>
          </div>
        </div>
      </section>

      ${books.length ? `<section class="section wrap">
        <p class="kicker">Книги</p>
        <h2>Пригоди, які можна взяти в руки</h2>
        <div class="shelf">${books.map((b) => `<a class="book" href="shop.html"><img src="${b.cover}" alt="${esc(b.title)}" loading="lazy"><span>${esc(b.title)}</span></a>`).join("")}</div>
        <p style="margin-top:18px"><a class="btn ghost" href="shop.html">До крамниці →</a></p>
      </section>` : ""}

      <section class="finale">
        <div class="wrap">
          <p class="finale-big">${esc(C.world.tagline)}</p>
          <p>Ворога в СилаВолії не перемагають силою — його розуміють, і він змінюється.</p>
          <a class="btn gold" href="library.html">До бібліотеки казок</a>
        </div>
      </section>`;
    const portal = $(".portal", main);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => portal.classList.toggle("paused", !e.isIntersecting)).observe(portal);
    }
  };

  pages.heroes = function (main) {
    const hero = (h) => { const st = HERO_STYLE[h.id];
      const art = h.artifact.replace(/\s*\(.*\)$/, "");
      const F = [["paw", "Хто", h.species], ["origin", "Походження", h.origin], ["look", "Вигляд", h.look], ["power", "Сила", h.power, "hl"], ["gem", "Артефакт", h.artifact],
        h.likes ? ["likes", "Любить", h.likes.join(", ")] : null, ["sprout", "Над чим працює", h.weakness, "grow"]].filter(Boolean);
      return `<article class="card hero-card hc-${h.id}" id="${h.id}" style="--c:${st.c};--cs:${st.cs}">
        <button class="flip-scene" type="button" aria-pressed="false" aria-label="${esc(h.name)}: показати артефакт «${esc(art)}»">
          <span class="flipper">
            <span class="face front hc-front"><img class="hc-pic" src="assets/img/heroes/${h.id}.jpg" data-alive="assets/img/heroes/${h.id}-alive.webp" alt="${esc(h.name)}" loading="lazy">
              <span class="hc-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="hc-sheen" aria-hidden="true"></span>
              <span class="hc-plate"><b>${esc(h.name)}</b><small>${BI(st.si)} ${esc(h.symbol)}</small></span></span>
            <span class="face back"><span class="hc-rays" aria-hidden="true"></span><img class="hc-art" src="assets/img/heroes/${h.id}-artifact.jpg" data-alive="assets/img/heroes/${h.id}-artifact-alive.webp" alt="${esc(art)}" loading="lazy"><b>${esc(art)}</b></span>
          </span>
        </button>
        <button class="flip-bar" type="button"><span class="to-art">${BI("sparkle")} Показати артефакт</span><span class="to-hero"><img class="bi hc-mini" src="assets/img/heroes/${h.id}.jpg" alt=""> Показати героя</span></button>
        <div class="body">
        <div class="head"><div class="avatar"><img src="assets/img/heroes/${h.id}-artifact.jpg" alt="" loading="lazy"></div><div><h2>${esc(h.name)}</h2>
          <span class="hc-virtue">${BI(st.si)} ${esc(h.symbol)} · ${esc(h.virtue)}</span></div></div>
        <div class="facts">${F.map(([ic, t, v, cls]) => `<div class="fact${cls ? " " + cls : ""}"><span class="f-ic" aria-hidden="true">${/^[a-z]+$/.test(ic) ? BI(ic) : ic}</span><span><b>${t}</b>${esc(v)}</span></div>`).join("")}</div>
        </div></article>`; };
    const villain = (v) => `<div class="card villain-card">${transform(v)}<div class="body">
        <h3>${esc(v.name)}</h3><p>${esc(v.essence)}</p>
        ${v.became ? `<p><span class="arrow">→ став:</span> ${esc(v.became)}</p>` : ""}
        ${v.img ? `<p><button class="btn ghost ba-btn" type="button" aria-pressed="false">${BI("sparkle")} Зрозуміти</button></p>` : ""}
        <div class="chips">${(v.stories || (v.story ? [v.story] : [])).map(storyLink).join("")}</div></div></div>`;
    const np = byId(C.villains, "nanoput");
    const lc = (t) => t ? t[0].toLowerCase() + t.slice(1) : "";
    main.innerHTML = `
      <section class="section wrap"><h1>Герої СилаВолії</h1>
        <p class="lead">Кожен із трьох друзів уособлює одну з сил: Серце, Світло і Розум. Окремо їм важко, разом — вони непереможні.</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">${C.heroes.map(hero).join("")}</div></section>
      <section class="section wrap"><h2>Головний антагоніст — ${esc(np.name)}</h2>
        <div class="card villain-card nanoput-card">${transform(np)}<div class="body"><p>${esc(np.essence)}. ${esc(np.action)}.</p>
          <p><b>Подоби:</b> ${np.forms.map((f) => { const m = f.match(/^(.*?)\s*\(([A-D]\d+)\)$/); const st = m && story(m[2]);
            return st && readable(st) ? `<a href="read.html?id=${st.id}" title="Казка «${esc(st.title)}»">${esc(m[1])}</a>` : esc(m ? m[1] : f); }).join(", ")}.
            <b>Лігво:</b> ${esc(lc(np.lair))}. <b>Слабке місце:</b> ${esc(lc(np.weakness))}.</p>
          ${np.fate ? `<p><span class="arrow">→ у фіналі:</span> ${esc(np.fate)}</p>` : ""}
          ${np.img ? `<p><button class="btn ghost ba-btn" type="button" aria-pressed="false">${BI("sparkle")} Зрозуміти</button></p>` : ""}</div></div></section>
      <section class="section wrap"><h2>Ті, кого вони зрозуміли</h2>
        <p class="lead">У СилаВолії ворогів не знищують. Кожна «темна» істота виявляється самотньою або не розуміє, що шкодить, — і змінюється.</p>
        <p class="hint">Потягни повзунок на картинці або натисни «Зрозуміти» — і побачиш, ким став кожен із них.</p>
        <div class="grid villain-grid">${C.villains.filter((v) => v.id !== "nanoput").map(villain).join("")}</div></section>
      <section class="section wrap"><h2>Друзі та мешканці</h2>
        <p class="hint">Наведи на друга або торкнися картки — і побачиш, як він радіє.</p>
        <div class="grid friend-grid">${C.characters.map((c) => `<div class="card friend-card">${friendPic(c)}<div class="body"><h3>${esc(c.name)}</h3><p>${esc(c.who)}</p>
          <div class="chips">${c.stories.map(storyLink).join("")}</div></div></div>`).join("")}</div></section>`;
    bindTransforms(main);
    bindFriends(main);
    // перевертання картки: герой ⇄ його артефакт (як у першому сайті SAGA)
    main.addEventListener("click", (e) => {
      const btn = e.target.closest(".flip-scene, .flip-bar");
      if (!btn) return;
      const card = btn.closest(".hero-card");
      const on = card.classList.toggle("flipped");
      card.querySelector(".flip-scene").setAttribute("aria-pressed", String(on));
    });
    // оживлення: якщо поруч є анімація <id>-alive.webp — підставляємо її замість статичної картинки
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) main.querySelectorAll("img[data-alive]").forEach((im) => {
      const f = im.dataset.alive.split("/").pop(); if (!HERO_ALIVE.has(f)) return;
      const a = new Image(); a.onload = () => { im.src = im.dataset.alive; im.closest(".hero-card").classList.add("alive"); }; a.src = im.dataset.alive;
    });
    // легкий 3D-нахил картки за курсором
    main.querySelectorAll(".hero-card").forEach((card) => {
      const sc = card.querySelector(".flip-scene");
      sc.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = sc.getBoundingClientRect();
        card.style.setProperty("--rx", ((e.clientY - r.top) / r.height - .5) * -8 + "deg"); card.style.setProperty("--ry", ((e.clientX - r.left) / r.width - .5) * 10 + "deg");
        card.style.setProperty("--mx", (e.clientX - r.left) / r.width * 100 + "%"); });
      sc.addEventListener("pointerleave", () => ["--rx", "--ry", "--mx"].forEach((k) => card.style.removeProperty(k)));
    });
  };

  /* ---------- карта світу ---------- */
  /* карта світу: ілюстрація (assets/img/world-map.jpg, 2000×1116) з назвами місць; мітки — поверх */
  const MAP_W = 1000, MAP_H = 558;
  const MAP_TERRAIN = `<image href="assets/img/world-map.jpg" x="0" y="0" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="xMidYMid slice"/>`;

  /* ---------- сцени локацій ---------- */
  const SCENE_GUIDES = {
    fin: (n) => `Ласкаво просимо: це ${n}! Тут так гарно, що аж хочеться видихнути веселку.`,
    crash: (n) => `Дзень-дзелень! Це ${n}. Біжімо скоріше дивитися, що тут цікавого!`,
    luna: (n) => `Це ${n}. Придивися уважно: у кожному місці СилаВолії ховається загадка.`,
  };
  const hashNum = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  function sceneArt(l) {
    // ілюстрація з казки, що відбувається тут: спершу сторінка, де згадано назву місця
    const ss = l.stories.map(story).filter((s) => s && readable(s));
    const words = l.name.replace(/[«»"]/g, "").split(/\s+/).filter((w) => w.length > 3);
    const stems = words.map((w) => w.toLowerCase().slice(0, Math.max(4, w.length - 2)));
    for (const s of ss) {
      for (let k = 1; k < s.pages.length; k++) {
        const p = s.pages[k];
        if (p.img && stems.some((st) => p.text.join(" ").toLowerCase().includes(st))) return { src: p.img, small: p.img_s, from: s };
      }
    }
    const s = ss[0];
    if (!s) return null;
    const p = s.pages.find((x, k) => k > 0 && x.img) || s.pages[0];
    return p && p.img ? { src: p.img, small: p.img_s, from: s } : null;
  }

  pages.world = function (main) {
    const LOCS = C.locations.filter((l) => l.map);
    const storiesOf = (l) => l.stories.map(story).filter(Boolean);
    const series = (l) => new Set(storiesOf(l).map((s) => s.series));
    const stamps = () => store.get("stamps", {});
    let filter = "all";
    let current = null;

    main.innerHTML = `
      <section class="section" id="mapView"><div class="wrap"><h1>Карта СилаВолії</h1>
        <p class="lead">Натисни на місце на карті — і ти потрапиш усередину. У кожному місці захована печатка дослідника.</p>
        <div class="filters" role="group" aria-label="Показати місця серії">
          <button data-f="all">Усі місця</button>${D.series.map((s) => `<button data-f="${s.id}">${esc(s.name)}</button>`).join("")}
        </div></div>
        <div class="map-layout map-full">
          <figure class="map-wrap">
            <svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="group" aria-label="Карта СилаВолії">
              ${MAP_TERRAIN}
              <image id="aliveMap" x="0" y="0" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="xMidYMid slice" visibility="hidden"/>
              <g class="map-gem" id="mapGem" transform="translate(500 9)" tabindex="0" role="button" aria-label="Чарівний кристал карти">
                <circle class="gem-hit" r="26"/><circle class="gem-glow" r="17"/>
                <path class="gem-shape" d="M0 -11 L8 0 L0 11 L-8 0 Z"/>
              </g>
              <g id="pins">${LOCS.map((l) => `
                <g class="pin${l.map.x < 230 ? " edge-l" : l.map.x > 770 ? " edge-r" : ""}" data-id="${l.id}" transform="translate(${l.map.x} ${l.map.y})" tabindex="0" role="button" aria-label="${esc(l.name)}">
                  <circle class="halo" r="34"/><circle class="dot" r="25"/>
                  <image class="ico-img" href="${SIMG(l)}" x="-22" y="-22" width="44" height="44"/>
                  <g class="stamp-badge"><circle cx="20" cy="-20" r="11"/><text x="20" y="-15" text-anchor="middle">✓</text></g>
                  <text class="lbl" y="${l.map.y > 440 ? -30 : 40}" text-anchor="middle">${esc(l.name)}</text>
                </g>`).join("")}</g>
            </svg>
          </figure>
          <p class="map-pan-hint">${BX("swipe", "👆")} Гортай карту пальцем вліво-вправо</p>
        </div>
        <div class="wrap"><aside class="map-panel card" id="panel" aria-live="polite"></aside></div>
      </section>
      <section class="scene-view" id="scene" hidden></section>
      <section class="section wrap" id="artifacts"><h2>Чарівні артефакти</h2>
        <p class="lead">Натисни на картку, щоб роздивитися артефакт. Картки, які вже відкрито у Скарбниці, світяться — і в перегляді оживають!</p>
        <div class="grid art-grid art-grid-sm">${C.artifacts.map(worldArtCard).join("")}</div></section>`;

    const panel = $("#panel", main), scene = $("#scene", main), mapView = $("#mapView", main);
    // артефакти: натискання відкриває перегляд (відкриті у Скарбниці — оживають у ньому)
    main.querySelectorAll(".art-view-card").forEach((card) => {
      const a = byId(C.artifacts, card.dataset.art); if (!a) return;
      const go = (e) => { if (e.target.closest("a")) return; viewArt(a); };
      card.addEventListener("click", go);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(e); } });
    });
    // на телефоні карта ширша за екран: починаємо з центру
    requestAnimationFrame(() => { const w = $(".map-full .map-wrap", main); if (w && w.scrollWidth > w.clientWidth) w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2; });

    function markStamps() {
      const st = stamps();
      main.querySelectorAll(".pin").forEach((p) => p.classList.toggle("stamped", !!st[p.dataset.id]));
    }
    function intro() {
      const st = stamps();
      const n = LOCS.filter((l) => st[l.id]).length;
      panel.innerHTML = `<div class="body"><h2>Куди вирушимо?</h2>
        <p>У СилаВолії ${LOCS.length} чарівних місць. Обери будь-яке на карті — і зазирни всередину.</p>
        <h3>Печатки дослідника</h3>
        <div class="collect-progress" role="img" aria-label="Зібрано ${n} з ${LOCS.length}"><i style="width:${n / LOCS.length * 100}%"></i></div>
        <p><b>${n} з ${LOCS.length}</b>${n === LOCS.length ? " — печатки всіх місць зібрано! СилаВолію досліджено." : " — у кожному місці на ілюстрації сховано чарівну іскорку."}</p>
        ${n === LOCS.length ? `<p><button class="btn gold" type="button" id="aliveBtn">${store.get("mapAlive", false) ? `<img class="bi" src="assets/img/nav/nav-world-b.webp" alt=""> Звичайна карта` : `${BI("sparkle")} Оживити карту`}</button></p><p class="hint">Або натисни на чарівний кристал-ромб угорі рамки карти.</p>` : ""}
        ${n ? `<div class="chips">${LOCS.filter((l) => st[l.id]).map((l) => `<a class="chip crash" href="#${l.id}"><img class="bi" src="${SIMG(l)}" alt=""> ${esc(l.name)}</a>`).join("")}</div>` : ""}
        <p class="hint">Підказка: Лимонадна річка тече від Сирних гір через усю країну до моря.</p></div>`;
      const ab = $("#aliveBtn", panel); if (ab) ab.addEventListener("click", () => toggleAlive());
      syncGem();
    }

    /* нагорода за всі печатки: карта оживає (кристал-ромб у рамці) */
    const allStamped = () => LOCS.every((l) => stamps()[l.id]);
    function syncGem() {
      const done = allStamped(), alive = done && store.get("mapAlive", false);
      const gem = $("#mapGem", main), img = $("#aliveMap", main);
      gem.classList.toggle("ready", done); gem.classList.toggle("alive", alive);
      gem.setAttribute("aria-label", done ? (alive ? "Повернути звичайну карту" : "Оживити карту") : "Чарівний кристал: збери всі печатки місць");
      if (alive && !img.getAttribute("href")) img.setAttribute("href", "assets/img/world-alive.gif");
      img.setAttribute("visibility", alive ? "visible" : "hidden");
      $(".map", main).classList.toggle("alive", alive);
    }
    function toggleAlive() {
      if (!allStamped()) {
        const left = LOCS.length - LOCS.filter((l) => stamps()[l.id]).length;
        celebrate("💎", "Чарівний кристал", "Карта ще спить", `Збери печатки всіх місць СилаВолії — і кристал оживить карту. Залишилося печаток: ${left}.`, `${LOCS.length - left} з ${LOCS.length} печаток`, null, "assets/img/secrets/crystal.webp");
        return;
      }
      store.set("mapAlive", !store.get("mapAlive", false));
      if (store.get("mapAlive", false)) burst({ emojis: ["🌈", "✨", "🗺️", "💎"], confetti: true, count: 70, y: 0.4 });
      intro();
      if (store.get("mapAlive", false)) $(".map-wrap", main).scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    const gemEl = $("#mapGem", main);
    gemEl.addEventListener("click", toggleAlive);
    gemEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleAlive(); } });
    function showMap(focusId) {
      current = null;
      scene.hidden = true; scene.innerHTML = "";
      mapView.hidden = false;
      main.querySelectorAll(".pin").forEach((p) => p.classList.toggle("on", p.dataset.id === focusId));
      markStamps(); intro();
    }

    function openScene(id, push = true) {
      const l = byId(LOCS, id);
      if (!l) return showMap();
      current = id;
      const idx = LOCS.indexOf(l);
      const prev = LOCS[(idx - 1 + LOCS.length) % LOCS.length], next = LOCS[(idx + 1) % LOCS.length];
      const ss = storiesOf(l);
      const sids = new Set(l.stories);
      const appears = (v) => new Set([...(v.stories || []), ...(v.story ? [v.story] : []), ...D.stories.filter((s) => s.villain === v.id).map((s) => s.id)]);
      const who = [...C.villains, ...C.characters].filter((v) => [...appears(v)].some((x) => sids.has(x)));
      const arts = C.artifacts.filter((a) => a.stories.some((x) => sids.has(x)));
      const guide = C.heroes[hashNum(l.id) % C.heroes.length];
      const art = sceneArt(l);
      const h = hashNum(l.id + "spark");
      const sx = 12 + (h % 76), sy = 16 + ((h >>> 8) % 36);   // >>> — без знака, інакше позиція бувала від’ємною (іскорка за межами ілюстрації)
      const got = !!stamps()[l.id];
      const firstRead = ss.find(readable);

      scene.innerHTML = `
        <div class="scene-hero">
          ${art ? `<img src="${art.small || art.src}" ${art.small ? `srcset="${art.small} 700w, ${art.src} 1400w" sizes="100vw"` : ""} alt="Ілюстрація: ${esc(l.name)}">`
                : `<div class="scene-fallback"><img src="${SIMG(l)}" alt="" style="width:120px;height:120px"></div>`}
          <div class="scene-shade"></div>
          ${got ? "" : `<button class="spark" type="button" style="left:${sx}%;top:${sy}%" aria-label="Чарівна іскорка — печатка місця «${esc(l.name)}»"><img src="assets/img/icons/icon-sparkle.webp" alt=""></button>`}
          <div class="scene-title wrap">
            <p class="kicker">Місце ${idx + 1} з ${LOCS.length}${got ? " · ✓ печатку отримано" : ""}</p>
            <h1><span class="st-seal${got ? " on" : ""}">${SEAL(l)}</span> ${esc(l.name)}</h1>
          </div>
        </div>
        <div class="wrap scene-body">
          <div class="scene-top">
            <a class="btn ghost to-map" href="#" data-back><img src="assets/img/nav/nav-world-b.webp" alt=""> На карту</a>
            <div class="scene-pager">
              <a class="pg-btn prev" href="#${prev.id}" aria-label="Попереднє місце: ${esc(prev.name)}"><span class="pg-arr">‹</span>${SEAL(prev)}<span class="pg-t"><small>Назад</small>${esc(prev.name)}</span></a>
              <a class="pg-btn next" href="#${next.id}" aria-label="Наступне місце: ${esc(next.name)}"><span class="pg-t"><small>Далі</small>${esc(next.name)}</span>${SEAL(next)}<span class="pg-arr">›</span></a>
            </div>
          </div>
          <div class="guide" style="--c:${HERO_STYLE[guide.id].c};--cs:${HERO_STYLE[guide.id].cs}">
            <img src="assets/img/heroes/${guide.id}.jpg" alt="${esc(guide.name)}">
            <p class="bubble"><b>${esc(guide.name)}:</b> ${esc(SCENE_GUIDES[guide.id](l.name))}</p>
          </div>
          <div class="scene-grid">
            <div class="scene-main">
              <div class="about-place">
                <span class="ap-seal">${SEAL(l)}</span>
                <div class="ap-text"><p class="kicker">Про це місце</p><p class="scene-desc">${esc(l.desc)}.</p>
                  ${l.places ? `<div class="ap-places"><b>Тут є:</b> ${l.places.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}</div>
                ${art && art.from ? `<p class="ap-credit">${BI("frame")} Ілюстрація з казки «<a href="read.html?id=${art.from.id}">${esc(art.from.title)}</a>»</p>` : ""}
              </div>
              ${ss.length ? (() => { const rd = store.get("read", {});
                return `<h2 class="adv-h">${BI("read")} Пригоди тут <small>${ss.length}</small></h2><div class="scene-stories adv-list">${ss.map((s) => { const ok = readable(s), done = !!rd[s.id];
                return `<a class="adv${done ? " done" : ""}${ok ? "" : " soon"}" ${ok ? `href="read.html?id=${s.id}"` : ""}>
                  <span class="adv-cover">${s.cover ? `<img src="${s.cover}" alt="" loading="lazy">` : `<span class="mini-empty"><img src="assets/img/secrets/page.webp" alt=""></span>`}${done ? `<i class="adv-ok" aria-label="Прочитано">✓</i>` : ""}</span>
                  <span class="adv-t"><b>${esc(s.title)}</b>${s.lesson ? `<q>${BI("sparkle")}${esc(s.lesson)}</q>` : ""}
                    <span class="adv-meta">${ok ? `<small>${BI("clock")} ≈ ${readMinutes(s)} хв</small><span class="adv-go">${done ? "Ще раз" : "Читати"} ▶</span>` : "<small>скоро</small>"}</span></span></a>`; }).join("")}</div>`; })() : ""}
            </div>
            <aside class="scene-side">
              ${(() => { const when = stamps()[l.id], d = typeof when === "number" && when > 1e12 ? new Date(when).toLocaleDateString("uk-UA", { day: "numeric", month: "long" }) : "";
                return `<div class="card task${got ? " done" : ""}"><div class="body">
                <p class="kicker">${BI("compass")} Завдання дослідника</p>
                <div class="tk-seal"><img src="${SIMG(l)}" alt="">${got ? `<i class="ps-mark" aria-hidden="true">✓</i>` : `<b class="tk-q" aria-hidden="true">${BI("sparkle")}</b>`}</div>
                ${got ? `<h3>Печатку знайдено!</h3><p>Чарівну іскорку в цьому місці вже знайдено — печатка «${esc(l.name)}» чекає в паспорті мандрівника.</p>
                         ${d ? `<p class="tk-date">${BI("calendar")} ${d}</p>` : ""}<p><a class="btn ghost tk-pass" href="treasures.html#stamps">${BI("passport")} Мій паспорт</a></p>`
                      : `<h3>Знайди іскорку ${BI("sparkle")}</h3><p>Десь на ілюстрації вгорі ледь блищить чарівна іскорка. Знайди її — і отримаєш печатку місця.</p>
                         <p><button class="btn ghost tk-hint" type="button">${BI("hint")} Підказка</button></p>`}
                ${firstRead ? `<p><a class="btn tk-read" href="read.html?id=${firstRead.id}">${BI("read")} Читати «${esc(firstRead.title)}»</a></p>` : ""}
              </div></div>`; })()}
              ${who.length ? (() => { const rd = store.get("read", {}), vill = new Set(C.villains.map((x) => x.id));
                return `<div class="card meet-card"><div class="body"><h3>Кого тут зустріти</h3><div class="meet-list">${who.map((v) => {
                  const bad = vill.has(v.id), open = !!unlockedBy(v, rd), pic = v.img ? `${v.img}-${bad ? (open ? "after" : "before") : "pose"}-s.jpg` : "";
                  return `<a class="meet${bad ? " m-vil" : " m-fr"}${open ? "" : " locked"}" href="treasures.html#${bad ? "understood" : "friends"}">
                    <span class="m-pic">${pic ? `<img src="${pic}" alt="" loading="lazy">` : `<i>${BI(bad ? "moon" : "heart")}</i>`}${open ? "" : `<b class="m-q" aria-hidden="true">?</b>`}</span>
                    <span class="m-t"><b>${esc(v.name)}</b><small>${open ? (bad ? `${BI("moon")} уже зрозуміли` : `${BI("heart")} друг`) : "прочитай казку — і познайомишся"}</small></span></a>`; }).join("")}</div></div></div>`; })() : ""}
              ${arts.length ? `<div class="card"><div class="body"><h3>Артефакти</h3><div class="art-thumbs">${arts.map((a) => a.img
                ? `<a class="art-thumb" href="${a.img}.jpg" data-art="${a.id}">${artImg(a)}<span>${esc(a.name)}</span></a>`
                : `<span class="chip crash">${BI("gem")} ${esc(a.name)}</span>`).join("")}</div></div></div>` : ""}
            </aside>
          </div>
          <p class="scene-back"><a class="btn gold" href="#" data-back><img class="bi" src="assets/img/nav/nav-world-b.webp" alt=""> Повернутися на карту</a></p>
        </div>`;

      mapView.hidden = true;
      scene.hidden = false;
      scene.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); back(); }));
      scene.querySelectorAll("[data-art]").forEach((t) => t.addEventListener("click", (e) => {   // велика картка артефакту
        e.preventDefault();
        const art = byId(C.artifacts, t.dataset.art);
        let dlg = document.getElementById("artDlg");
        if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "artDlg"; dlg.className = "art-dlg"; document.body.append(dlg); dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); }); }
        dlg.innerHTML = `<form method="dialog"><img src="${art.img}.jpg" alt="${esc(art.name)}: ${esc(art.desc)}"><button class="btn gold" value="close">Закрити</button></form>`;
        dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
      }));
      const sp = $(".spark", scene);
      const hint = $(".tk-hint", scene);
      if (hint && sp) hint.addEventListener("click", () => {
        $(".scene-hero", scene).scrollIntoView({ behavior: "smooth", block: "start" });
        sp.classList.remove("hint"); void sp.offsetWidth; sp.classList.add("hint");
        setTimeout(() => sp.classList.remove("hint"), 4200);
      });
      if (sp) sp.addEventListener("click", () => {
        const st = stamps(); st[l.id] = Date.now(); store.set("stamps", st);
        sp.classList.add("got");
        const n = LOCS.filter((x) => st[x.id]).length;
        celebrate(l.map.icon, "Печатка дослідника!", l.name,
          n === LOCS.length ? "Печатки всіх місць СилаВолії зібрано! Повернись до карти й натисни на чарівний кристал-ромб угорі рамки — карта оживе!" : `Печатка місця «${l.name}» тепер у твоїй колекції.`,
          `${n} з ${LOCS.length} печаток`, null, SIMG(l));
        refreshCounters(); checkBadges();
        setTimeout(() => openScene(l.id, false), 650);
      });
      if (push && location.hash.slice(1) !== id) history.pushState(null, "", "#" + id);
      document.title = l.name + " — СилаВолія";
      window.scrollTo({ top: 0 });
    }
    function back() {
      const was = current;
      history.pushState(null, "", location.pathname);
      document.title = "Світ — СилаВолія";
      showMap(was);
      const pin = was && main.querySelector(`.pin[data-id="${was}"]`);
      (pin || mapView).scrollIntoView({ block: "center" });
    }
    function applyFilter() {
      main.querySelectorAll(".filters button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
      main.querySelectorAll(".pin").forEach((p) => {
        const l = byId(C.locations, p.dataset.id);
        p.classList.toggle("dim", filter !== "all" && !series(l).has(filter));
      });
    }
    main.querySelectorAll(".pin").forEach((p) => {
      p.addEventListener("click", () => openScene(p.dataset.id));
      p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openScene(p.dataset.id); } });
    });
    main.querySelectorAll(".filters button").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; applyFilter(); }));
    applyFilter();
    const route = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      if (h && byId(LOCS, h)) { if (h !== current) openScene(h, false); }
      else if (current) showMap(current);
    };
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);
    showMap();
    route();
  };

  /* спільне вікно-нагорода (секрети, печатки) */
  function celebrate(icon, kicker, title, msg, count, link, img, grand) {
    let dlg = document.getElementById("secretDlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "secretDlg"; dlg.className = "secret-dlg"; document.body.append(dlg); }
    dlg.classList.toggle("sd-find", !!img); dlg.classList.toggle("sd-grand", !!grand);
    dlg.innerHTML = `<form method="dialog" class="body">
      ${img ? `<div class="secret-big sd-pic"><span class="sd-rays" aria-hidden="true"></span><img src="${img}" alt=""></div>` : `<div class="secret-big">${icon}</div>`}<p class="kicker">${esc(kicker)}</p><h2>${esc(title)}</h2><p>${esc(msg)}</p>
      <p class="secret-count">${esc(count)}</p>
      <div class="chips" style="justify-content:center;gap:10px">${link ? `<a class="btn gold" href="${link[0]}">${esc(link[1])}</a>` : ""}<button class="btn ${link ? "ghost" : "gold"}" value="close">${link ? "Шукати далі" : "Чудово!"}</button></div>
    </form>`;
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    if (kicker !== "Чарівний кристал" && kicker !== "Чарівна зірочка") burst({ emojis: [icon, "✨", "⭐"], count: 34, y: 0.55 });
  }

  pages.library = function (main) {
    let filter = store.get("libFilter", "all");
    let q = "";
    const all = ORDER();
    const readMap = store.get("read", {});
    const nRead = all.filter((s) => readMap[s.id]).length;
    const reading = all.filter((s) => readState(s).started);
    const nextUp = all.find((s) => !readMap[s.id]);
    main.innerHTML = `<section class="section wrap"><p class="kicker">Пригоди</p><h1>Бібліотека пригод</h1>
      <p class="lead">Усі казки про Фіна, Краша і Луну. Читай, слухай, виконуй завдання після казки — і збирай печатки читача.</p>
      ${(() => { const pct = all.length ? nRead / all.length * 100 : 0;
        const R = [[0, "Новачок-читач"], [10, "Друг книжок"], [35, "Читач-мандрівник"], [70, "Хранитель казок"], [100, "Майстер бібліотеки"]];
        const rank = R.reduce((k, r) => (pct >= r[0] ? r[1] : k), R[0][1]);
        return `<div class="lib-progress card shelf-card"><div class="body">
        <div class="shelf-top">
          <div class="shelf-count"><img src="assets/img/badges/stat-read.webp" alt=""><div><small>Печатки читача</small><b>${nRead}<span> / ${all.length}</span></b><em><img class="bi" src="assets/img/badges/badge-reader1.webp" alt=""> ${rank}</em></div></div>
          ${nextUp ? `<a class="shelf-next" href="read.html?id=${nextUp.id}">${nextUp.cover ? `<img src="${nextUp.cover}" alt="" loading="lazy">` : ""}
            <span><small>${nRead ? "Наступна непрочитана" : "Почни з першої"}</small><b>«${esc(nextUp.title)}»</b><i>Читати ▶</i></span></a>`
                   : `<span class="shelf-done">${BI("sparkle")} Усі казки прочитано!</span>`}
        </div>
        <div class="rshelf" role="img" aria-label="Прочитано ${nRead} з ${all.length}">${all.map((st, k) => `<a class="spine${readMap[st.id] ? " on" : ""}" href="read.html?id=${st.id}" title="${esc(st.title)}" style="--h:${78 + ((k * 37) % 23)}%;--sc:${["#e98bb0", "#8f78d6", "#5fb3a0", "#f0b838", "#6aa8e0", "#e9946b"][k % 6]}"></a>`).join("")}</div>
      </div></div>`; })()}
      ${reading.length ? `<h2 class="series-title">Продовжити читання</h2><div class="grid">${reading.map(storyCard).join("")}</div>` : ""}
      <div class="filters" role="group" aria-label="Серії">
        <button data-f="all">Усі</button>${D.series.map((s) => `<button data-f="${s.id}">${esc(s.name)}</button>`).join("")}<button data-f="unread">Непрочитані</button>
        <input type="search" placeholder="Пошук: назва, мораль, почуття…" aria-label="Пошук">
      </div><div id="shelves"></div></section>`;
    const shelves = $("#shelves", main);
    function render() {
      const match = (s) => (filter !== "unread" || (readable(s) && !readMap[s.id])) &&
        (!q || (s.title + " " + (s.lesson || "") + " " + (s.conflict || "")).toLowerCase().includes(q));
      const html = D.series.filter((se) => filter === "all" || filter === "unread" || filter === se.id).map((se) => {
        const list = D.stories.filter((s) => s.series === se.id && match(s));
        return list.length ? `<h2 class="series-title">${esc(se.name)}</h2><div class="grid">${list.map(storyCard).join("")}</div>` : "";
      }).join("");
      shelves.innerHTML = html || `<p class="empty-note">Нічого не знайдено.</p>`;
      main.querySelectorAll(".filters button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
    }
    main.querySelectorAll(".filters button").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; store.set("libFilter", filter); render(); }));
    $("input", main).addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); render(); });
    render();
  };

  const gameCards = (group) => D.games.filter((g) => (g.group || "adventure") === group).map((g) =>
    `<a class="card" href="${g.file}">${g.img ? `<div class="cover game game-pic"><img src="${g.img}" alt="" loading="lazy"></div>` : `<div class="cover empty game">${g.icon || "🎮"}</div>`}<div class="body"><h3>${esc(g.title)}</h3><p>${esc(g.desc)}</p></div></a>`).join("");

  /* ---------- крамниця ---------- */
  pages.shop = function (main) {
    const S = D.shop;
    if (!S) { main.innerHTML = `<section class="section wrap"><h1>Крамниця скоро відкриється</h1></section>`; return; }
    const books = S.books.filter((b) => b.cover || b.title);
    let cart = store.get("cart", {});
    let filter = "all";
    const price = (n) => n.toLocaleString("uk-UA") + " ₴";
    main.innerHTML = `
      <section class="section wrap shop-hero"><h1>Книжкова Крамниця</h1>
        <p class="lead">Друковані книжки серії СилаВолія — яскраві ілюстрації, якісний папір і казковий світ, який можна тримати в долонях. Замовляй — і Фін, Краш та Луна прийдуть до тебе додому!</p>
        <div class="filters" role="group" aria-label="Показати">
          <button data-f="all">Усі книжки</button><button data-f="yes">В наявності</button><button data-f="soon">Незабаром</button>
          <button class="btn cart-btn" id="openCart" type="button"><img class="bi" src="assets/img/nav/nav-shop-b.webp" alt=""> Кошик <b id="cartN">0</b></button>
        </div>
        <div class="grid" id="books"></div></section>
      <section class="section wrap"><div class="grid perks">${S.perks.map(([i, t, d]) => `<div class="card"><div class="body"><div class="lesson-icon">${{ "🚀": BX("delivery", "🚀"), "🎁": BX("gift", "🎁"), "📖": BI("read"), "💌": BX("letter", "💌") }[i] || i}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></div>`).join("")}</div>
        <p class="hint" style="text-align:center">Питання: <a href="mailto:${esc(S.contacts.email)}">${esc(S.contacts.email)}</a></p></section>
      <dialog class="cart-dlg" id="cart"><form method="dialog" class="body" id="cartForm"></form></dialog>`;
    const grid = $("#books", main), dlg = $("#cart", main), form = $("#cartForm", main);
    const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
    const total = () => books.reduce((a, b) => a + (cart[b.story] || 0) * b.price, 0);
    function save() { store.set("cart", cart); $("#cartN", main).textContent = count(); }
    function render() {
      main.querySelectorAll(".filters button[data-f]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
      grid.innerHTML = books.filter((b) => filter === "all" || (filter === "yes") === b.available).map((b) => {
        const q = cart[b.story] || 0;
        const s = story(b.story);
        return `<div class="card book-card">
          ${b.cover ? `<img class="cover tall" src="${b.cover}" alt="Обкладинка «${esc(b.title)}»" loading="lazy">` : `<div class="cover empty">📕</div>`}
          ${b.badge || !b.available ? `<span class="ribbon${b.available ? "" : " soon"}">${esc(b.available ? b.badge : "Незабаром")}</span>` : ""}
          <div class="body"><h3>${esc(b.title)}</h3><p>${esc(b.desc)}</p>
            ${b.moral ? `<p class="lesson">${esc(b.moral)}</p>` : ""}
            <div class="chips"><span class="chip">${BI("pages")} ${b.pages} стор.</span><span class="chip crash">${BX("age", "👧")} ${esc(b.age)} років</span>
              ${s && readable(s) ? `<a class="chip luna" href="read.html?id=${s.id}">${BI("read")} Читати онлайн</a>` : ""}</div>
            <div class="buy">${b.available
              ? `<b class="price">${price(b.price)}</b>${q
                ? `<span class="qty"><button type="button" data-d="-1" data-id="${b.story}" aria-label="Менше">−</button><b>${q}</b><button type="button" data-d="1" data-id="${b.story}" aria-label="Більше">+</button></span>`
                : `<button class="btn" type="button" data-d="1" data-id="${b.story}">У кошик</button>`}`
              : `<span class="price soon">Незабаром</span>`}</div>
          </div></div>`;
      }).join("");
      grid.querySelectorAll("[data-d]").forEach((x) => x.addEventListener("click", () => {
        const id = x.dataset.id; cart[id] = Math.max(0, (cart[id] || 0) + +x.dataset.d); if (!cart[id]) delete cart[id];
        save(); render();
      }));
    }
    function orderText(f) {
      const lines = books.filter((b) => cart[b.story]).map((b) => `• ${b.title} × ${cart[b.story]} = ${price(b.price * cart[b.story])}`);
      return [`Замовлення книжок СилаВолія`, ...lines, `Разом: ${price(total())}`, ``, `Ім'я: ${f.name}`, `Телефон: ${f.phone}`,
        `Доставка: ${f.delivery}${f.city ? ", " + f.city : ""}`, f.comment ? `Коментар: ${f.comment}` : ""].filter((x) => x !== null).join("\n").trim();
    }
    function openCart() {
      const items = books.filter((b) => cart[b.story]);
      form.innerHTML = `<div class="dlg-head"><h2><img class="bi" src="assets/img/nav/nav-shop-b.webp" alt=""> Кошик</h2><button class="icon-btn" value="close" aria-label="Закрити">✕</button></div>
        ${items.length ? `<ul class="cart-list">${items.map((b) => `<li><span>${esc(b.title)} × ${cart[b.story]}</span><b>${price(b.price * cart[b.story])}</b></li>`).join("")}</ul>
          <p class="cart-total">Разом: <b>${price(total())}</b></p><p class="hint">${BI("hint")} ${esc(S.payment_note)}</p>
          <label>Ім'я *<input name="name" required autocomplete="name"></label>
          <label>Телефон *<input name="phone" required type="tel" autocomplete="tel"></label>
          <label>Спосіб доставки<select name="delivery"><option>Нова Пошта</option><option>Укрпошта</option><option>Самовивіз</option></select></label>
          <label>Місто та відділення<input name="city"></label>
          <label>Коментар / побажання<textarea name="comment" rows="2"></textarea></label>
          <p class="hint">Натисни зручний месенджер — відкриється чат із готовим текстом замовлення. Сайт нікуди сам дані не надсилає.</p>
          <div class="chips" style="gap:10px">
            ${S.contacts.telegram ? `<button class="btn" type="button" data-m="tg">✈️ Telegram</button>` : ""}
            ${S.contacts.viber ? `<button class="btn" type="button" data-m="viber">📲 Viber</button>` : ""}
            ${S.contacts.email ? `<button class="btn ghost" type="button" data-m="mail">${BX("letter", "✉️")} Пошта</button>` : ""}
          </div>`
        : `<p>Кошик порожній. Обери книжку, яка «в наявності».</p>`}`;
      form.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
        if (!form.reportValidity()) return;
        const f = Object.fromEntries(new FormData(form));
        const text = encodeURIComponent(orderText(f));
        const url = { tg: `https://t.me/${S.contacts.telegram}?text=${text}`, viber: `viber://chat?number=%2B${S.contacts.viber}&text=${text}`,
          mail: `mailto:${S.contacts.email}?subject=${encodeURIComponent("Замовлення книжок СилаВолія")}&body=${text}` }[b.dataset.m];
        window.open(url, "_blank");
      }));
      dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    }
    $("#openCart", main).addEventListener("click", openCart);
    main.querySelectorAll(".filters button[data-f]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; render(); }));
    save(); render();
  };

  /* місця школи на ілюстрації → уроки, що там відбуваються */
  const SCHOOL_SPOTS = [
    { x: 13, y: 30, icon: "📚", img: "assets/img/lessons/riddles-book-happy.webp", t: "Бібліотека з літаючими книгами", lesson: "riddles" },
    { x: 24, y: 40, icon: "🌿", img: "assets/img/lessons/faith-plant-bloom.webp", t: "Похмура Оранжерея", lesson: "faith" },
    { x: 50, y: 14, icon: "🔔", img: "assets/img/secrets/bell.webp", t: "Вежа з Дзвоном-Всезнайком", lesson: "potion" },
    { x: 71, y: 44, icon: "💎", img: "assets/img/secrets/crystal.webp", t: "Зала з Магічним Кристалом", lesson: "exam" },
  ];
  /* нагорода за серію «Школа «ШляхдоМрій»»: зірочка на воротах оживляє школу */
  const SCHOOL_BOOKS = () => D.stories.filter((s) => s.series === "B" && readable(s));
  const schoolBooksLeft = () => { const rm = store.get("read", {}); return SCHOOL_BOOKS().filter((s) => !rm[s.id]); };

  pages.school = function (main) {
    const sch = byId(C.locations, "school");
    const list = D.stories.filter((s) => s.location === "school");
    const LS = (window.SVLessons && window.SVLessons.LESSONS) || [];
    const lessonsDone = LS.filter((l) => (store.get("stars", {}))[l.id]).length;
    main.innerHTML = `
      <section class="section wrap" id="about">
        <figure class="school-hero">
          <img src="assets/img/school-s.jpg" srcset="assets/img/school-s.jpg 800w, assets/img/school.jpg 1600w" sizes="(max-width: 1120px) 100vw, 1088px"
            alt="Школа «ШляхдоМрій»: вежа-бібліотека з літаючими книгами, оранжерея, водоспад, вежа з дзвоном, зала з Магічним Кристалом; біля веселкової брами — Фін, Краш і Луна" width="1600" height="893">
          <img class="school-alive" alt="" hidden>
          ${SCHOOL_SPOTS.map((p) => `<a class="spot" href="lesson.html?id=${p.lesson}" style="left:${p.x}%;top:${p.y}%"><span class="spot-ico seal-spot lesson-spot"><img src="${p.img}" alt=""></span><span class="spot-t">${esc(p.t)}</span></a>`).join("")}
          <button class="gate-star" type="button" style="left:60.4%;top:68.9%"></button>
        </figure>
        <h1>Школа «ШляхдоМрій»</h1><p class="lead">${esc(sch.desc)}.</p>
        <p><b>У школі є:</b> ${esc(sch.places.join(", "))}.</p></section>
      ${quickNav([["about", "assets/img/nav/nav-school-b.webp", "Школа"], ["lessons", "assets/img/lessons/lesson-star.webp", "Уроки", `${lessonsDone}/${LS.length}`], ["diploma", BX("diploma", "📜"), "Диплом"],
        ["stories", "read", "Історії", list.length], ["math", BX("abacus", "🧮"), "Арифметика", D.games.filter((g) => g.group === "math").length], ["games", BX("games", "🎮"), "Ігри", D.games.filter((g) => (g.group || "adventure") === "adventure").length]])}
      <section class="section wrap" id="lessons"></section>
      <section class="section wrap" id="stories"><h2>Шкільні історії</h2><div class="grid">${list.map(storyCard).join("")}</div></section>
      <section class="section wrap" id="math"><h2>Ментальна арифметика</h2>
        <p class="lead">Абакус СилаВолії приховує шлях до таємних кімнат — а ці тренажери допоможуть рахувати швидко, як Луна.
          ${story("B07") && readable(story("B07")) ? ` Спершу прочитай казку <a href="read.html?id=B07">«${esc(story("B07").title)}»</a>.` : ""}</p>
        <div class="grid">${gameCards("math")}</div></section>
      <section class="section wrap" id="games"><h2>Ігри</h2><p class="lead">Чарівні випробування для майбутніх учнів школи.</p>
        <div class="grid">${gameCards("adventure")}</div></section>`;
    if (window.SVLessons) window.SVLessons.schoolSection($("#lessons", main));
    bindQuickNav(main);

    const hero = $(".school-hero", main), star = $(".gate-star", main), anim = $(".school-alive", main);
    function syncSchool() {
      const done = !schoolBooksLeft().length, alive = done && store.get("schoolAlive", false);
      star.classList.toggle("ready", done); hero.classList.toggle("alive", alive);
      star.setAttribute("aria-label", done ? (alive ? "Зупинити чари школи" : "Оживити школу") : "Чарівна зірочка на воротах школи");
      star.title = star.getAttribute("aria-label");
      if (alive && !anim.getAttribute("src")) anim.src = "assets/img/school-alive.gif";
      anim.hidden = !alive;
    }
    star.addEventListener("click", () => {
      const left = schoolBooksLeft(), all = SCHOOL_BOOKS().length;
      if (left.length) {
        const next = left[0];
        celebrate("⭐", "Чарівна зірочка", "Ворота ще сплять",
          `Прочитай усі казки серії «Школа «ШляхдоМрій»» — і зірочка оживить школу. Залишилось: ${left.map((s) => "«" + s.title + "»").join(", ")}.`,
          `${all - left.length} з ${all} казок`, [`read.html?id=${next.id}`, "Читати далі"], "assets/img/secrets/star.webp");
        return;
      }
      store.set("schoolAlive", !store.get("schoolAlive", false)); syncSchool();
      if (store.get("schoolAlive", false)) burst({ emojis: ["🔔", "⭐", "📚", "✨"], confetti: true, count: 70, y: 0.4 });
    });
    syncSchool();
  };

  /* ---------- читалка ---------- */
  function reader() {
    const id = new URLSearchParams(location.search).get("id");
    const s = story(id);
    const root = $("#book");
    if (!s || !readable(s)) {
      root.innerHTML = `<div class="the-end"><h1>Книжку не знайдено</h1><p><a class="btn" href="library.html">До бібліотеки</a></p></div>`;
      return;
    }
    document.title = s.title + " — СилаВолія";
    $("#title").textContent = s.title;
    const total = s.pages.length + 1;          // + сторінка «Кінець»
    const saved = store.get("pos:" + s.id, 0);
    let i = Math.min(saved, total - 1);
    let fs = store.get("fs", 1.2);
    const order = D.stories.filter((x) => readable(x) && x.status !== "draft");
    const next = order[order.indexOf(s) + 1];

    const villain = s.villain && byId(C.villains, s.villain);
    const guide = C.heroes[[...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) % C.heroes.length];
    const SAY = {
      fin: "Мені аж тепло на серці стало. Ця казка про те, що доброта сильніша за будь-яку темряву.",
      crash: "Дзень-дзелень! От це пригода! Я б зараз пострибав від радості — а ти?",
      luna: "Цікаво, що ти запам'ятаєш з цієї казки? Давай перевіримо одним запитанням.",
    };
    const loc = s.location && byId(C.locations, s.location) || C.locations.find((l) => l.map && l.stories.includes(s.id));
    // завдання після казки: обрати мораль цієї казки серед трьох
    const others = order.filter((x) => x !== s && x.lesson && x.lesson !== s.lesson);
    const seed = [...s.id].reduce((a, c) => a * 7 + c.charCodeAt(0), 3);
    const quiz = s.lesson && others.length >= 2
      ? [s.lesson, others[seed % others.length].lesson, others[(seed * 13 + 5) % others.length].lesson]
        .filter((v, k, a) => a.indexOf(v) === k).sort((a, b) => ((a.length * seed) % 7) - ((b.length * seed) % 7))
      : null;
    function endPage() {
      const readMap = store.get("read", {});
      const nRead = order.filter((x) => readMap[x.id]).length;
      const solved = !!store.get("quiz", {})[s.id];
      return `<div class="the-end page-enter"><h1>Кінець 🌈</h1>
        <div class="reward"><span class="reward-seal"><img src="assets/img/badges/badge-reader1.webp" alt=""></span><div><b>Печатка читача!</b><br>Прочитано казок: ${nRead} з ${order.length}</div></div>
        <div class="guide" style="--c:${HERO_STYLE[guide.id].c}"><img src="assets/img/heroes/${guide.id}.jpg" alt="${esc(guide.name)}">
          <p class="bubble"><b>${esc(guide.name)}:</b> ${esc(SAY[guide.id])}</p></div>
        ${villain && villain.became ? `<p>${esc(villain.name)} → ${esc(villain.became)}</p>` : ""}
        ${quiz && quiz.length > 1 ? `<div class="end-task card${solved ? " solved" : ""}"><div class="body">
          <p class="kicker">Завдання після казки</p><h3>Яка мораль цієї казки?</h3>
          <div class="end-opts">${quiz.map((o) => `<button type="button" class="answer${solved && o === s.lesson ? " right" : ""}" ${solved ? "disabled" : ""}>${esc(o)}</button>`).join("")}</div>
          <p class="end-fb" aria-live="polite">${solved ? `${STAR} Завдання виконано!` : ""}</p></div></div>`
        : s.lesson ? `<div class="moral"><b>Мораль:</b> ${esc(s.lesson)}</div>` : ""}
        ${loc ? `<p><a class="chip crash" href="world.html#${loc.id}"><img class="bi" src="${SIMG(loc)}" alt=""> Побувати в місці: ${esc(loc.name)}</a></p>` : ""}
        <div class="actions">
          <button class="btn ghost" id="again">↺ Читати знову</button>
          ${next ? `<a class="btn" href="read.html?id=${next.id}">Далі: «${esc(next.title)}» →</a>` : ""}
          <a class="btn ghost" href="library.html">До бібліотеки</a>
        </div></div>`;
    }
    /* ---------- перегортання сторінки (3D-аркуш) ---------- */
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flipEnd = null;
    function rustle() {
      if (store.get("mute", false)) return;
      try {
        const ac = rustle.ac = rustle.ac || new (window.AudioContext || window.webkitAudioContext)();
        const len = ac.sampleRate * 0.45, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
        for (let k = 0; k < len; k++) { const t = k / len; d[k] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) * (0.6 + 0.4 * Math.sin(t * 40)); }
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.7; g.gain.value = 0.09;
        src.buffer = b; src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      } catch (e) { /* без звуку */ }
    }
    function flip(oldHTML, oldH, dir) {
      if (flipEnd) flipEnd();
      const fresh = root.firstElementChild;
      if (!fresh || calm()) return;
      fresh.classList.remove("page-enter");
      const newHTML = root.innerHTML, newH = root.offsetHeight;
      const fwd = dir > 0;
      root.classList.add("flipping");
      root.style.minHeight = Math.max(oldH, newH) + "px";
      // вперед: під аркушем нова сторінка, аркуш — стара; назад: під аркушем стара, аркуш — нова, що повертається на місце
      const stage = document.createElement("div");
      stage.className = "flip-stage" + (fwd ? " fwd" : " back");
      stage.innerHTML = `${fwd ? "" : `<div class="flip-under">${oldHTML}</div>`}
        <div class="flip-leaf"><div class="flip-front">${fwd ? oldHTML : newHTML}</div><div class="flip-back"></div></div><div class="flip-shade"></div>`;
      if (!fwd) fresh.style.visibility = "hidden";
      root.append(stage);
      stage.querySelectorAll(".page-enter").forEach((x) => x.classList.remove("page-enter"));
      stage.querySelectorAll(".page-corner").forEach((x) => x.remove());
      rustle();
      const done = () => { clearTimeout(timer); stage.remove(); fresh.style.visibility = ""; root.classList.remove("flipping"); root.style.minHeight = ""; flipEnd = null; };
      const timer = setTimeout(done, 900);
      flipEnd = done;
    }
    /* ---------- розворот книжки (як у Gemini Storybook): ілюстрація ліворуч, текст праворуч ---------- */
    const spreadMQ = matchMedia("(min-width: 761px) and (min-height: 560px), (orientation: landscape) and (max-height: 559px) and (min-width: 560px)");
    const noCorner = (h) => h.replace(/<button class="page-corner[^"]*"[^>]*><\/button>/g, "");
    // перегортається лише половина: вперед — правий аркуш лягає ліворуч (на звороті — нова ілюстрація), назад — навпаки
    function flipSpread(oldPic, oldTxt, dir) {
      if (flipEnd) flipEnd();
      const pg = root.querySelector(".page.spread"), np = pg && $(".sp-pic", pg), nt = pg && $(".sp-txt", pg);
      if (!np || !nt || calm()) return;
      pg.classList.remove("page-enter");
      const rr = root.getBoundingClientRect();
      const box = (el) => { const r = el.getBoundingClientRect(); return `left:${r.left - rr.left}px;top:${r.top - rr.top}px;width:${r.width}px;height:${r.height}px`; };
      const ghost = (h) => `<div class="page spread sp-ghost">${h}</div>`;
      const newPic = noCorner(np.outerHTML), newTxt = noCorner(nt.outerHTML), fwd = dir > 0;
      const stage = document.createElement("div");
      stage.className = "sp-stage " + (fwd ? "fwd" : "back");
      stage.innerHTML = fwd
        ? `<div class="sp-cover" style="${box(np)}">${ghost(oldPic)}</div><div class="sp-leaf" style="${box(nt)}"><div class="sp-face front">${ghost(oldTxt)}</div><div class="sp-face rear" style="right:auto;width:${np.offsetWidth}px">${ghost(newPic)}</div></div>`
        : `<div class="sp-cover" style="${box(nt)}">${ghost(oldTxt)}</div><div class="sp-leaf" style="${box(np)}"><div class="sp-face front">${ghost(oldPic)}</div><div class="sp-face rear" style="left:auto;width:${nt.offsetWidth}px">${ghost(newTxt)}</div></div>`;
      root.append(stage); root.classList.add("flipping"); rustle();
      const done = () => { clearTimeout(timer); stage.remove(); root.classList.remove("flipping"); flipEnd = null; };
      const timer = setTimeout(done, 950);
      flipEnd = done;
    }
    // текст розвороту має вміститися на сторінці: за потреби трохи зменшуємо шрифт (не менше 80%)
    function fitSpread() {
      const t = root.querySelector(".page.spread .sp-txt");
      if (!t) return;
      t.style.fontSize = "";
      const base = parseFloat(getComputedStyle(t).fontSize);
      for (let k = 1; t.scrollHeight > t.clientHeight + 1 && k > 0.81; ) { k -= 0.04; t.style.fontSize = (base * k).toFixed(1) + "px"; }
    }
    let fitT = 0;
    addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(fitSpread, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSpread);
    function render(dir) {
      const oldSp = dir && root.querySelector(".page.spread");
      const oldPic = oldSp ? noCorner($(".sp-pic", oldSp).outerHTML) : "", oldTxt = oldSp ? noCorner($(".sp-txt", oldSp).outerHTML) : "";
      const oldHTML = dir ? noCorner(root.innerHTML) : "", oldH = root.offsetHeight;
      stopSpeech();
      const prog = $(".progress i");
      prog.style.width = ((i + 1) / total * 100) + "%";
      $("#count").textContent = i === 0 ? "Обкладинка" : i === total - 1 ? "Кінець" : `${i} / ${total - 2}`;
      $("#prev").disabled = i === 0;
      $("#next").disabled = i === total - 1;
      if (i === total - 1) {
        const rm = store.get("read", {});
        if (!rm[s.id]) {
          rm[s.id] = Date.now(); store.set("read", rm); checkBadges();
          if (s.series === "B" && !schoolBooksLeft().length)
            setTimeout(() => celebrate("🏫", "Серію прочитано!", "Школа «ШляхдоМрій»",
              "Усі казки про школу прочитано! Тепер натисни на зірочку на воротах школи — і школа оживе.",
              `${SCHOOL_BOOKS().length} з ${SCHOOL_BOOKS().length} казок`, ["school.html", "До школи"], "assets/img/nav/nav-school-b.webp"), 900);
        }
        root.innerHTML = endPage();
        burst({ confetti: true, emojis: ["📖", "⭐"], count: 60 });
        $("#again").addEventListener("click", () => go(-i));
        root.querySelectorAll(".end-opts .answer").forEach((b) => b.addEventListener("click", () => {
          const ok = b.textContent === s.lesson;
          const fb = $(".end-fb", root);
          if (ok) {
            root.querySelectorAll(".end-opts .answer").forEach((x) => { x.disabled = true; x.classList.toggle("right", x === b); });
            const q = store.get("quiz", {}); q[s.id] = Date.now(); store.set("quiz", q);
            $(".end-task", root).classList.add("solved");
            fb.innerHTML = `${STAR} Правильно! Завдання виконано.`;
            burst({ emojis: ["⭐", "🦉", "💛"], count: 28, y: 0.7 });
            checkBadges();
          } else {
            b.disabled = true; b.classList.add("wrong");
            fb.textContent = "Майже! Згадай, чого навчилися герої, — і спробуй ще.";
          }
        }));
      } else {
        const p = s.pages[i];
        const sp = i > 0 && p.img && p.text.length && spreadMQ.matches;
        const cls = (sp ? ["page", "page-enter", "spread"] : ["page", "page-enter", p.img ? "has-img" : "text-only", p.text.length ? "has-text" : "cover-only", i === 0 ? "first" : ""]).join(" ").trim();
        root.innerHTML = `<div class="${cls}" style="--dir:${dir < 0 ? "-30px" : "30px"}">
          ${p.img ? `<div class="pic${sp ? " sp-pic" : ""}"><img src="${i === 0 ? p.img : p.img_s || p.img}" ${p.img_s && i > 0 ? `srcset="${p.img_s} 700w, ${p.img} 1400w" sizes="(max-width: 760px) 92vw, 50vw"` : ""} alt="${i === 0 ? "Обкладинка" : "Ілюстрація, сторінка " + i}"></div>` : ""}
          ${p.text.length ? `<div class="txt${sp ? " sp-txt" : ""}" style="--fs:${fs}rem">${p.text.map((t) => `<p>${esc(t)}</p>`).join("")}${sp ? `<span class="sp-no">${i}</span>` : ""}</div>` : ""}
        </div>`;
        const np = s.pages[i + 1];
        const pic = $(".pic img", root);
        if (np && np.img && pic) {                  // підвантажити наступну ілюстрацію того ж розміру
          const pre = new Image();
          if (np.img_s) { pre.sizes = pic.sizes; pre.srcset = `${np.img_s} 700w, ${np.img} 1400w`; }
          pre.src = np.img_s || np.img;
        }
      }
      store.set("pos:" + s.id, i);
      store.set("last", { id: s.id });
      window.scrollTo({ top: 0 });
      const spNow = root.querySelector(".page.spread");
      fitSpread();
      if (dir && oldSp && spNow) flipSpread(oldPic, oldTxt, dir);
      else if (dir && oldHTML) flip(oldHTML, oldH, dir);
      if (spNow) {
        // куточки сторінок розвороту: правий — далі, лівий — назад
        $(".sp-txt", spNow).insertAdjacentHTML("beforeend", `<button class="page-corner" type="button" aria-label="Наступна сторінка" title="Перегорнути"></button>`);
        $(".sp-pic", spNow).insertAdjacentHTML("beforeend", `<button class="page-corner prev" type="button" aria-label="Попередня сторінка" title="Назад"></button>`);
        spNow.querySelectorAll(".page-corner").forEach((b) => (b.onclick = () => go(b.classList.contains("prev") ? -1 : 1)));
      } else {
        if (i < total - 1 && !root.querySelector(":scope > .page-corner")) root.insertAdjacentHTML("beforeend", `<button class="page-corner" type="button" aria-label="Наступна сторінка" title="Перегорнути"></button>`);
        const pc = root.querySelector(":scope > .page-corner"); if (pc) pc.onclick = () => go(1);
      }
    }
    function go(d) {
      const n = Math.max(0, Math.min(total - 1, i + d));
      if (n !== i) { i = n; render(d); }
    }
    $("#prev").addEventListener("click", () => go(-1));
    $("#next").addEventListener("click", () => go(1));
    spreadMQ.addEventListener("change", () => render(0));   // розворот ↔ одна сторінка при зміні розміру вікна
    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    });
    let x0 = null, y0 = null;
    root.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    root.addEventListener("touchmove", (e) => {
      if (x0 === null || calm()) return;
      const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0, pg = root.firstElementChild;
      if (pg && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) pg.style.transform = `perspective(1600px) rotateY(${Math.max(-18, Math.min(18, dx / 14))}deg)`, pg.style.transformOrigin = dx < 0 ? "left center" : "right center";
    }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      const pg = root.firstElementChild; if (pg) { pg.style.transform = ""; pg.style.transformOrigin = ""; }
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      x0 = y0 = null;
    });
    function setFs(d) {
      fs = Math.max(1, Math.min(1.8, Math.round((fs + d) * 10) / 10));
      store.set("fs", fs);
      const t = $(".txt", root);
      if (t) t.style.setProperty("--fs", fs + "rem");
      fitSpread();
    }
    /* нічне читання без відволікань */
    const focusBtn = $("#focus");
    function setFocus(on) {
      document.body.classList.toggle("focus", on);
      if (focusBtn) { focusBtn.setAttribute("aria-pressed", String(on)); focusBtn.innerHTML = BI(on ? "sun" : "moon"); }
      store.set("focus", on);
    }
    if (focusBtn) { focusBtn.addEventListener("click", () => setFocus(!document.body.classList.contains("focus"))); setFocus(store.get("focus", false)); }
    $("#smaller").addEventListener("click", () => setFs(-0.1));
    $("#bigger").addEventListener("click", () => setFs(0.1));

    /* читання вголос (голос браузера, якщо є українська) */
    const synth = window.speechSynthesis;
    const speakBtn = $("#speak");
    let voice = null, speaking = false;
    function pickVoice() {
      if (!synth) return;
      voice = synth.getVoices().find((v) => /^uk/i.test(v.lang)) || null;
      speakBtn.hidden = !voice;
    }
    function stopSpeech() {
      if (synth && speaking) synth.cancel();
      speaking = false;
      speakBtn.setAttribute("aria-pressed", "false");
      root.querySelectorAll(".speaking").forEach((p) => p.classList.remove("speaking"));
    }
    if (synth) { pickVoice(); synth.addEventListener && synth.addEventListener("voiceschanged", pickVoice); } else speakBtn.hidden = true;
    speakBtn.addEventListener("click", () => {
      if (speaking) return stopSpeech();
      const ps = [...root.querySelectorAll(".txt p")];
      if (!ps.length || !voice) return;
      speaking = true;
      speakBtn.setAttribute("aria-pressed", "true");
      let k = 0;
      const say = () => {
        if (!speaking) return;
        ps.forEach((p) => p.classList.remove("speaking"));
        if (k >= ps.length) { stopSpeech(); return; }
        ps[k].classList.add("speaking");
        const u = new SpeechSynthesisUtterance(ps[k].textContent);
        u.voice = voice; u.lang = voice.lang; u.rate = 0.92;
        u.onend = () => { k++; say(); };
        synth.speak(u);
      };
      say();
    });
    render(1);
  }

  /* спільні засоби для інших скриптів (lessons.js) */
  /* ================= Майстерня Артефактів: витвори в стилі «Royal Fantasy Magic» =================
     Витвір = форма × колір сяйва × чарівна сила (+ ім'я). Зберігається в sv:crafts (до 12 штук).
     Малюнки — готова галерея assets/img/crafts/<форма>-<сяйво>.jpg (48 шт., промпти: _source/crafts_gallery/);
     «Намалювати ілюстрацію» показує анімацію Олівця і відкриває малюнок із галереї. */
  const crafts = (() => {
    const SHAPES = [
      { k: "star", icon: "🌟", n: "Зірка", g: "f", en: "a radiant five-pointed star-burst magical talisman artifact with beveled golden edges and dynamic light rays" },
      { k: "crystal", icon: "💎", n: "Кристал", g: "m", en: "a faceted levitating crystal prism artifact with intricate golden filigree holders at the top and bottom" },
      { k: "bell", icon: "🔔", n: "Дзвіночок", g: "m", en: "an ornate enchanted hand-bell artifact with a sculpted golden handle and delicate runic rim" },
      { k: "key", icon: "🗝️", n: "Ключ", g: "m", en: "an antique filigree magical key artifact with a heart-and-star bow and ornate ward teeth" },
      { k: "seed", icon: "🌰", n: "Насіння", g: "n", en: "a magical acorn-like enchanted seed artifact cradling a tiny luminous sprout inside a golden calyx" },
      { k: "tablet", icon: "📜", n: "Скрижаль", g: "f", en: "a smooth rounded ancient magical stone-and-gold tablet artifact with subtle glowing geometric engravings" },
      { k: "feather", icon: "🪶", n: "Перо", g: "n", en: "an elegant enchanted quill feather artifact with a golden nib and shimmering iridescent vanes" },
      { k: "shell", icon: "🐚", n: "Мушля", g: "f", en: "a pearlescent spiral seashell artifact with a golden filigree rim and a softly glowing pearl inside" },
    ];
    const END = { m: "ий", n: "е", f: "а" };
    const HUES = [
      { k: "pink", hex: "#F4A4B8", stem: "рожев", label: "Рожеве сяйво", en: "glowing with soft rose-quartz pink inner luminescence and warm pastel magenta light reflections" },
      { k: "yellow", hex: "#F6C86E", stem: "золот", label: "Тепле золоте сяйво", en: "glowing with warm sunbeam amber-yellow light and bright honey-gold shimmer" },
      { k: "mint", hex: "#73C6A8", stem: "м'ятн", label: "М'ятно-смарагдове сяйво", en: "glowing with fresh mint-emerald luminescence and serene seafoam-green crystalline highlights" },
      { k: "lavender", hex: "#A88FD8", stem: "лавандов", label: "Лавандове сяйво", en: "glowing with dreamy lavender-violet aura and soft amethyst twilight sparkles" },
      { k: "sky", hex: "#7AB8F5", stem: "небесн", label: "Небесно-блакитне сяйво", en: "glowing with clear sky-blue celestial light and crisp cyan starlight refractions" },
      { k: "orange", hex: "#E66C2C", stem: "вогнян", label: "Вогняно-помаранчеве сяйво", en: "glowing with vibrant fiery-orange ember light and warm terracotta-gold radiance" },
    ];
    const POWERS = [
      { k: "courage", label: "Дарує сміливість", desc: "Спалахує теплим вогником у долоні, коли треба зробити перший крок назустріч невідомому.", en: "surrounded by tiny dancing golden sparks and protective flame arcs symbolizing inner courage and bold confidence" },
      { k: "calm", label: "Розганяє сум", desc: "Тихий кришталевий передзвін розвіює хмари втоми та повертає легкість думкам.", en: "releasing gentle soothing light ripples and floating luminous motes that dissolve shadows and bring peaceful relief" },
      { k: "friendship", label: "Допомагає подружитися", desc: "Відмикає невидимі двері до щирої розмови та допомагає знайти спільну мову навіть із незнайомцем.", en: "entwined with two delicate harmonizing ribbons of warm light symbolizing trust, openness, and friendship" },
      { k: "insight", label: "Підказує розгадки", desc: "У чарівному світлі проступають приховані підказки — варто лише придивитися спокійним поглядом.", en: "orbited by tiny floating constellations and faint mystical clue-runes hinting at clever discoveries and wisdom" },
      { k: "joy", label: "Наповнює радістю", desc: "Зберігає всередині іскру літнього ранку, яка проростає усмішкою у найпохмуріший день.", en: "bursting with playful effervescent sparkles and uplifting golden-prism light motes of pure joy" },
      { k: "warmth", label: "Зігріває серце", desc: "Зберігає пам'ять про найтепліші обійми та нагадує, що ти завжди маєш внутрішню опору.", en: "emitting a cozy, comforting hearth-like aura and soft floating light petals that evoke tenderness and emotional warmth" },
    ];
    const autoName = (s, h) => { const a = h.stem + END[s.g]; return `${a[0].toUpperCase() + a.slice(1)} ${s.n}`; };
    const prompt = (s, h, p) => `3D fairytale magical artifact illustration in the 'Royal Fantasy Magic' style of the Silavolia universe, ${s.en}, ${h.en}, ${p.en}, rich tactile textures, subtle royal gold (#D8B46A) filigree accents, soft volumetric glow, centered composition on a deep twilight indigo (#121024) museum pedestal with faint enchanted stardust, crisp lighting, high detail, no text, no letters, no watermarks`;
    const make = (si, hi, pi, name) => {
      const s = SHAPES[si], h = HUES[hi], p = POWERS[pi];
      return { shape: s.k, hue: h.k, powerKey: p.k, icon: s.icon, color: h.hex, name: (name || "").trim() || autoName(s, h), power: p.label, desc: p.desc, prompt: prompt(s, h, p), at: Date.now() };
    };
    // старі витвори (до 2026-11-26) мали лише icon/color/name/power — доповнюємо, що можна
    const norm = (c) => {
      const s = SHAPES.find((x) => x.k === c.shape || x.icon === c.icon) || SHAPES[0];
      const OLD = ["#f3a9b9", "#f6c76d", "#77c9b1", "#a78bd2", "#7fb7e8", "#e8692e"];   // кольори старої Майстерні — у тому ж порядку, що HUES
      const col = String(c.color || "").toLowerCase();
      const h = HUES.find((x) => x.k === c.hue || x.hex.toLowerCase() === col) || HUES[OLD.indexOf(col)] || HUES[1];
      const p = POWERS.find((x) => x.k === c.powerKey || x.label === c.power) || POWERS[4];
      return { ...c, shape: s.k, hue: h.k, powerKey: p.k, icon: c.icon || s.icon, color: h.hex, power: p.label, desc: c.desc || p.desc, prompt: c.prompt || prompt(s, h, p), painted: !!(c.painted || c.image), _s: s, _h: h };
    };
    const list = () => store.get("crafts", []);
    const save = (arr) => store.set("crafts", arr);

    /* малюнки — готова галерея: assets/img/crafts/<форма>-<сяйво>.jpg (8 × 6 = 48); сила — анімована аура поверх */
    const gallery = (c) => `assets/img/crafts/${c.shape}-${c.hue}.jpg`;
    const aura = (c) => `<span class="craft-aura" data-p="${c.powerKey}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>`;
    const art = (c, cls = "") => `<div class="craft-emblem ${cls}" ${cls.includes("cd-img") ? 'id="cdImg"' : 'aria-hidden="true"'}><span>${esc(c.icon)}</span>${c.painted ? `<img class="craft-img" src="${gallery(c)}" alt="${esc(c.name)}" loading="lazy" onerror="this.remove()">` : ""}${aura(c)}</div>`;

    function card(c0, i) {
      const c = norm(c0);
      return `<article class="craft-card" data-i="${i}" style="--glow:${c.color}" tabindex="0" role="button" aria-label="Відкрити витвір: ${esc(c.name)}">
        ${art(c)}
        <span class="craft-badge">${esc(c.power)}</span>
        <h3>${esc(c.name)}</h3><p>${esc(c.desc)}</p></article>`;
    }

    /* ---------- вікно витвору: перегляд і «Олівець малює» ---------- */
    function open(i, onChange) {
      const arr = list(); if (!arr[i]) return;
      const c = norm(arr[i]);
      let dlg = document.getElementById("craftDlg");
      if (!dlg) {
        dlg = document.createElement("dialog"); dlg.id = "craftDlg"; dlg.className = "craft-dlg"; document.body.append(dlg);
        dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
      }
      dlg.style.setProperty("--glow", c.color);
      dlg.innerHTML = `<div class="cd-box">
        <button class="cd-x" type="button" aria-label="Закрити">×</button>
        <div class="cd-top">
          ${art(c, "cd-img")}
          <div><h2>${esc(c.name)}</h2>
            <div class="cd-chips"><span>Форма: ${esc(c._s.n)}</span><span>${esc(c._h.label)}</span><span>Сила: ${esc(c.power)}</span></div>
            <p class="cd-desc">${esc(c.desc)}</p>
            <div class="cd-actions">
              ${c.painted ? "" : `<button class="btn gold" type="button" id="cdGen">🪄 Намалювати ілюстрацію</button>`}
            </div>
            <p class="cd-status" id="cdStatus" aria-live="polite"></p></div>
        </div>
      </div>`;
      const $d = (id) => dlg.querySelector("#" + id);
      const status = (t, kind = "") => { const el = $d("cdStatus"); el.textContent = t; el.className = "cd-status " + kind; };
      dlg.querySelector(".cd-x").addEventListener("click", () => dlg.close());
      const gen = $d("cdGen");
      if (gen) gen.addEventListener("click", async () => {
        gen.disabled = true; gen.textContent = "🖍️ Олівець малює…"; status("");
        const src = gallery(c), box = $d("cdImg");
        const ready = new Promise((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => ok(false); im.src = src; });
        box.classList.add("painting");
        const [has] = await Promise.all([ready, new Promise((r) => setTimeout(r, 2600))]);
        if (!has) {
          box.classList.remove("painting"); gen.disabled = false; gen.textContent = "🪄 Намалювати ілюстрацію";
          return status("Олівець ще вчиться малювати таке поєднання. Зазирни трохи пізніше! ✨", "warn");
        }
        box.insertAdjacentHTML("beforeend", `<img class="craft-img reveal" src="${src}" alt="${esc(c.name)}">`);
        burst({ emojis: [{ courage: "🔥", calm: "🫧", friendship: "💞", insight: "🔮", joy: "🌟", warmth: "🌸" }[c.powerKey] || "✨", c.icon, "✨"], count: 30, y: 0.45 });
        box.append(box.querySelector(".craft-aura"));
        setTimeout(() => box.classList.remove("painting"), 900);
        const a = list(); if (a[i]) { a[i] = { ...a[i], painted: true }; delete a[i].image; save(a); }
        status("Готово! Ілюстрація тепер у картці ✨", "ok");
        gen.remove();
        bindClear(); onChange && onChange();
      });
      const bindClear = () => { const clr = $d("cdClear"); if (clr) clr.addEventListener("click", () => { const a = list(); if (a[i]) { delete a[i].painted; delete a[i].image; save(a); } onChange && onChange(); open(i, onChange); }); };
      bindClear();
      dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    }
    // зробити картки витворів у контейнері клікабельними
    function bind(root, onChange) {
      root.querySelectorAll(".craft-card[data-i]").forEach((el) => {
        const go = () => open(+el.dataset.i, onChange);
        el.addEventListener("click", go);
        el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      });
    }
    return { SHAPES, HUES, POWERS, autoName, make, norm, list, save, card, open, bind, gallery, prompt };
  })();

  window.SV = { BI, BX, STAR, D, C, $, esc, byId, story, readable, store, pages, storyCard, HERO_STYLE, checkBadges, refreshCounters, crafts, burst };

  /* ---------- запуск ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;
    if (page === "read") return reader();
    chrome(page);
    const main = $("main");
    if (pages[page]) pages[page](main);
    placeSecrets(page);
    checkBadges();
  });
})();
