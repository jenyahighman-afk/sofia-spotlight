// Smoke tests: every screen's init + render runs in Node against a fake DOM (tests/_env.mjs), with empty state and with
// sample records — and every element id the code looks up by name exists in index.html.
// Run through `npm test` (the loader in tests/_register.mjs stands in for the Firebase CDN imports).
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { installEnv, resetDom, el } from "./_env.mjs";

installEnv();
const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const html = read("index.html");
const dataFiles = ["dances","events","classes","home-days","practice-items","phases","packs","aerial","season","styles","moves","avatar-options","oops","trio","compday","sparkle","skills","practice-pool","exercises","daily","mind","plan10","workout-presets","pet","advent","dares","costumes","news","buddy","plan15","howto"];

let M = {};
before(async () => {
  const data = await import("../js/data.js"); const got = {}; for (const f of dataFiles) got[f] = JSON.parse(read("data/" + f + ".json")); data.applyData(got);
  M.store = await import("../js/store.js"); M.studio = await import("../js/studio.js"); M.util = await import("../js/util.js"); M.season15 = await import("../js/season15.js"); M.daykind = await import("../js/daykind.js"); M.advent = await import("../js/advent.js");
  M.data = await import("../js/data.js"); M.home = await import("../js/views/home.js"); M.dances = await import("../js/views/dances.js"); M.practice = await import("../js/views/practice.js"); M.play = await import("../js/views/play.js"); M.me = await import("../js/views/me.js");
  M.events = await import("../js/views/events.js"); M.schedule = await import("../js/views/schedule.js"); M.notes = await import("../js/views/notes.js"); M.lists = await import("../js/views/lists.js"); M.settings = await import("../js/views/settings.js"); M.skillcheck = await import("../js/views/skillcheck.js");
  M.grownups = await import("../js/grownups.js"); M.showme = await import("../js/showme.js"); M.player = await import("../js/player.js"); M.reports = await import("../js/reports.js"); M.badges = await import("../js/badges.js"); M.corrections = await import("../js/corrections.js"); M.nav = await import("../js/nav.js"); M.stage = await import("../js/stage.js"); M.pmode = await import("../js/pmode.js"); M.coach = await import("../js/coach.js"); M.goals = await import("../js/goals.js"); M.working = await import("../js/working.js"); M.mirror = await import("../js/games/mirror.js"); M.demos = await import("../js/demos.js"); M.stars = await import("../js/stars.js"); M.along = await import("../js/games/along.js"); M.hub = await import("../js/coachhub.js");
});

// A studio day (any weekly class or a one-off date) has the short memory run instead of the full plan.
// 1.88.0: a light week (Thanksgiving), the night before the show and the plan's memory-only dates are short too; this test reads
// the clock, and the Nov 26 deploy failed on the light week.
const shortDay = () => M.studio.isShortDay(M.util.todayStr(), JSON.parse(read("data/classes.json")), M.store.studioDates()) || !!M.season15.sessionRules(M.util.todayStr()).short;
// Monday is the watch day: Hannah's videos and the solo in her head, a short list and no memory run. This test reads the clock, so it has to hold on a Monday too (the UTC runner's Monday starts Sunday 4 pm in Seattle).
const watchDay = () => shortDay() && new Date(M.util.todayStr() + "T00:00:00").getDay() === 1;
const SCREENS = () => ({
  home: M.home.renderHome, dances: M.dances.renderDances, practice: M.practice.renderPractice, play: M.play.renderPlay, me: M.me.renderMe,
  events: M.events.renderEvents, schedule: () => { M.schedule.renderClasses(); M.schedule.renderCalendar(); }, notes: () => { M.notes.renderNotes(); M.notes.renderPhotos(); M.notes.renderFiles(); },
  lists: () => { M.lists.renderTodos(); M.lists.renderPack(); }, skillcheck: M.skillcheck.renderSkillCheck, reviews: M.coach.renderReviews, coach: M.hub.renderCoachHub, reports: M.reports.renderReports, grownups: M.grownups.renderGrownups, settings: M.settings.renderSettings,
});
const inits = () => [M.nav.initNav, M.dances.initDances, M.events.initEvents, M.schedule.initSchedule, M.practice.initPractice, M.notes.initNotes, M.lists.initLists, M.play.initPlay, M.me.initMe, M.skillcheck.initSkillCheck, M.settings.initSettings, M.grownups.initGrownups, M.showme.initShowMe, M.player.initPlayer, M.reports.installReportLinks, M.stage.initStage, M.pmode.initPracticeMode, M.coach.initCoach, M.goals.initGoals, M.mirror.initMirror, M.demos.initDemos, M.along.initAlong];

// What Play shows today depends on the weekday (home days gate the filler games until the plan is done) and on the Nov 9 gate.
// Build 4: "home" is the kind of day as Play reads it (daykind.js); the tiles are the games plus the ✨ Extras when the gate is open.
const playToday = () => { const today = M.util.todayStr(); const ev = M.advent.showEvent(); const doors = M.advent.doorsFor(); const doorsOn = !!ev && doors.length > 0 && today >= doors[0].date && today <= (ev.end || ev.start);
  return M.play.playSections(today, { home: M.daykind.dayKindNow(today) === "home", knees: M.season15.memoryKnees(today), done: false, doors: doorsOn }).sections.flatMap(s => s.games); };
test("every element id looked up in the code exists in index.html", () => {
  const ids = new Set(); const walk = (dir) => { for (const f of readdirSync(new URL("../" + dir, import.meta.url))) { if (f.endsWith(".js")) { const src = read(dir + "/" + f); for (const m of src.matchAll(/\$\("#([A-Za-z0-9_-]+)"\)/g)) ids.add(m[1]); for (const m of src.matchAll(/getElementById\(["']([A-Za-z0-9_-]+)["']\)/g)) ids.add(m[1]); } } };
  walk("js"); walk("js/views"); walk("js/games");
  const DYNAMIC = new Set(["goalReminder", "wkHint", "wkOwnName", "wkOwnDance", "filmVideo", "dayPlan", "seasonDeco", "tcLineup", "lfStatus", "rmTime", "mmPair", "mmStatus", "mmCanvas", "mmPhoto", "mmThen", "mmNow", "rcStart", "rcLines", "mindClock", "qsClock", "qsNote", "qsCamBox", "qsCam", "qsShot", "qsBig", "plYes", "plNo", "ckGrab", "coachTapSkip", "todayCount", "cdNote", "plRunCue", "coachVideo", "coachPickClip", "coachPhotos", "coachSkill", "coachBusyText", "goalPhoto", "goalValue", "goalCustomName", "goalCustomUnit", "goalCompareTop", "mgCount", "goalSlider", "swapTitle", "swapList", "demoFile", "demoUrl", "mgCount", "drillUrl", "drillSkill", "drillNote", "rmTime2", "sdWent", "sdNote"]); // created inside a render, not in the markup
  const missing = [...ids].filter(id => !DYNAMIC.has(id) && !html.includes(`id="${id}"`));
  assert.deepEqual(missing, [], "ids referenced in js/ but absent from index.html");
  assert.ok(ids.size > 60, "expected a healthy number of ids, got " + ids.size);
});

test("the five kid tabs and every Grown-ups page exist; nothing text-heavy was deleted, only moved", () => {
  for (const p of ["home","dances","skills","practice","play","me","pin","grownups","events","schedule","notes","lists","skillcheck","reviews","reports","settings"]) assert.ok(html.includes(`id="p-${p}"`), "section p-" + p);
  for (const id of ["coach","goal","mirror","workingFold","workingCard","albumFold","albumCard","p-goal","reviewList"]) assert.ok(html.includes(`id="${id}"`), id);
  for (const p of []) assert.ok(html.includes(`id="p-${p}"`), "section p-" + p);
  const tabs = [...html.matchAll(/<button data-p="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ["home","dances","skills","me"], "1.61.0: Today · Dances · Skills · Me");
  for (const id of ["eventList","calGrid","packList","todoList","noteList","fileList","photoGrid","setExport","setImportFile","setLeave","aerialList","phases","momentsArea","meMoments","meReminder"]) assert.ok(html.includes(`id="${id}"`), id + " still present");
  assert.ok(html.includes('id="showme"') && html.includes('id="player"'));
});

// 1.62.0: the Dances tab opens on tiles and a dance's card is on its own page. Every dance's page, one after the other.
const dancePages = () => { const out = M.store.dances().map(d => { M.dances.danceOpen(d.id); return el("#danceList").innerHTML; }).join("\n"); M.dances.danceOpen(null); return out; };

test("every screen initialises and renders with an empty family space (no throw, content produced)", async () => {
  resetDom(); for (const k of Object.keys(M.store.S)) M.store.S[k] = {};
  for (const init of inits()) init();
  for (const [name, render] of Object.entries(SCREENS())) assert.doesNotThrow(render, name + " render");
  const tc = el("#todayCard").innerHTML, hc = el("#habitCard").innerHTML; assert.equal((hc.match(/class="choice-card/g) || []).length, 4, "the extras card has four choice cards (the fourth is Memorize it)"); assert.ok(hc.includes("memoFocus(") || hc.includes("openMemorize("), "the Memorize card points at the dance or the memorize sheet"); assert.ok(hc.includes("habitTired('stretch')"), "the extras card has the tired-day row");
  assert.ok(tc.includes("today-once") && tc.includes("openPlayer('solo',{once:true})") && tc.includes("dance day") && !tc.includes("off left this week"), "Today's one card has ▶ My solo and ▶ My trio and a count that only goes up (1.60.0)"); assert.equal((tc.match(/class="choice-card/g) || []).length, 0, "no choice cards on the one card");
  assert.ok(hc.includes("openMoments()"), "the extras card has the Moment button"); assert.ok(el("#meMoments").innerHTML.includes("openMoments()"), "Me has the Moments card");
  assert.ok(dancePages().includes("openPlayer('solo')"), "solo cover has ▶ Practice");
  assert.ok(dancePages().includes("More ▸"), "More ▸ is collapsed by default");
  assert.ok(dancePages().includes('data-memo="solo"') && dancePages().includes('data-memo="trio"'), "the solo and the trio get a Memorize card");
  assert.ok(dancePages().includes("Today's chunk:") && dancePages().includes("memoPlay('trio','test')"), "the card names today's chunk and opens Test me");
  assert.ok(!dancePages().includes('data-memo="wf-tap"'), "a dance without chunks gets none");
  { const dl = dancePages(); assert.ok(/<div class="memo-via-sheet"><details class="more memo" data-memo="solo" >/.test(dl), "the solo's Memorize it starts folded and out of view: the sheet's Five steps opens it (Build 4)"); assert.ok(/<details class="more memo" data-memo="trio" >/.test(dl), "the trio's fold stays in view");
    const cards = (dl.match(/data-memo="/g) || []).length; assert.ok(cards >= 2);
    assert.equal((dl.match(/class="memo-how"/g) || []).length, cards * 6, "each of the five steps and the full run explain themselves behind How?, on every Memorize card");
    assert.equal((dl.match(/memo-how memo-rule/g) || []).length, cards, "the rules sit behind How does this work?"); assert.ok(dl.includes("“"), "the story itself stays in view"); }
  assert.match(read("js/views/dances.js"), /Google Photos/, "the links field says Google Photos albums go there");
  assert.ok(!dancePages().includes("<details class=\"more\" open"), "no More opened by default");
  assert.ok(el("#practiceChecklist").innerHTML.split("pchk").length > (watchDay() ? 2 : shortDay() ? 5 : 8), "checklist rows rendered"); // 1.91.0: a full day over the winter break has 9 items (no trio or group runs that week), and the Dec 28 run failed on 10
  if (shortDay() && !watchDay()) assert.ok(el("#practiceChecklist").innerHTML.includes("Solo from the top · 5 min"), "a studio day has the memory run (its run item is 'Solo from the top · 5 min' since Build 4)");
  assert.ok(html.includes('<details class="more plan-fold" id="planFold">') && html.indexOf('id="planFold"') < html.indexOf('id="practiceChecklist"'), "the exercise list sits inside a closed fold on Practice");
  assert.match(el("#planCount").textContent, /^\d+ of \d+ done$/, "the fold's summary counts today's exercises");
  assert.ok(html.includes('<body class="pg-home">'), "the body starts on Today");
  { const { dayPlan, renderDayPlan } = await import("../js/dayplan.js"); assert.ok(dayPlan("2026-10-17"), "the dated plan loaded from data/plan10.json"); renderDayPlan("2026-10-22"); const dp = el("#dayPlan"); assert.equal(dp.hidden, false); assert.ok(dp.innerHTML.includes("📋 <b>strength + flex + solo run</b>") && !dp.innerHTML.includes("dpTick(") && !dp.innerHTML.includes("if there's time"), "the dated box is its headline only — no item list under the one card (Build 4)"); renderDayPlan("2027-05-01"); assert.equal(el("#dayPlan").hidden, true, "no entry → no card"); }
  M.nav.showPage("practice"); assert.equal(document.body.classList.contains("pg-home"), false, "off Today the banner shrinks");
  M.nav.showPage("home"); assert.equal(document.body.classList.contains("pg-home"), true);
  assert.ok(el("#whoRow").innerHTML.includes("whoPick('all')") && el("#whoRow").innerHTML.includes("💃 Sofia") && el("#meFriends").innerHTML.includes("Hannah") && el("#meFriends").innerHTML.includes("Lauren"), "the who's-dancing picker on Play and the friends card on Me");
  assert.ok(el("#drillForm").innerHTML.includes("drillAdd()") && el("#drillList").innerHTML.includes("Nothing saved yet"), "the drill box shelf on Practice");
  assert.ok(el("#badgeCase").innerHTML.includes("3-day streak"), "badge case lists locked badges");
  assert.equal((el("#gameGrid").innerHTML.match(/game-tile/g) || []).length, playToday().length, "the game tiles the gates allow today (eleven; ten while Trick Quest waits for Nov 9; the three solo games on a home day until the plan is done)");
  assert.ok(el("#alongList").innerHTML.includes("No routines yet"), "Dance Along empty state");
  assert.ok(el("#meStars").innerHTML.includes("⭐ 0") && el("#meStars").innerHTML.includes("Gold leotard"), "stars card shows the next unlock");
  assert.ok(el("#skillRings").innerHTML.includes("Acro"), "skill rings per style");
  assert.ok(el("#skillCheckList").innerHTML.includes("Teacher checked"), "grown-ups can teacher-check");
  assert.ok(el("#reportList").innerHTML.includes("No reports"), "reports empty state");
  assert.ok(el("#weekFix").innerHTML.includes("No open notes"), "week fix empty state");
});

test("with records: fixes become chips, patterns show up, this week's fix appears on Today, badges light up, runs count", () => {
  resetDom(); for (const k of Object.keys(M.store.S)) M.store.S[k] = {};
  const S = M.store.S; const today = new Date(); const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); const t = iso(today);
  S.corrections = { a: { id: "a", danceId: "solo", text: "Point your foot", tag: "feet", status: "working", date: t, source: "Hannah" }, b: { id: "b", danceId: "solo", text: "Eyes up", tag: "eyes", status: "working", date: t, source: "Mom" }, c: { id: "c", danceId: "trio", text: "Point the foot", tag: "feet", status: "working", date: t, source: "Larisa" }, d: { id: "d", danceId: "pitch-jazz", text: "Feet!", tag: "feet", status: "done", date: t, source: "me" } };
  S.settings = { pin: "2027", pinOn: true, weekFix: { id: "a", week: M.corrections.planWeekKey(t) }, gameBest: 1350 }; // the plan week's Monday since Build 4
  S.practice = { [t]: { done: ["warmup"], runs: [{ at: t, danceId: "solo", speed: 100, full: true, ending: true, eyes: true }] } };
  S.badges = { fix1: { key: "fix1", label: "First fix closed", emoji: "✅", at: t } };
  S.skills = { "a-cartwheel": { state: "checked", teacher: "Hannah" }, "a-onehand": { state: "learning" } };
  S.corrections.e = { id: "e", danceId: "pitch-jazz", text: "Feet again", tag: "feet", status: "working", date: t, source: "Isadora" }; S.corrections.f = { id: "f", danceId: "pitch-jazz", text: "And again", tag: "feet", status: "working", date: t, source: "Isadora" };
  S.reviews = { v1: { id: "v1", danceId: "solo", kind: "video", date: t, at: t + "T09:00:00Z", thumbs: [], pose: { knee: 176 }, review: { loved: "Great reach", fix: "Point your foot", tag: "feet", feet: "flexed", knees: "✓", eyes: "✓", arms: "✓", try: "" } } };
  S.goals = { g1: { id: "g1", name: "Right split", preset: "split-r", unit: "deg", target: 180, emoji: "🦵", createdAt: "2026-09-01", checkins: [{ id: "c1", date: "2026-09-01", value: 150 }, { id: "c2", date: "2026-09-15", value: 160 }] }, g2: { id: "g2", name: "Bridge", preset: "bridge", unit: "sec", target: 20, emoji: "🌉", createdAt: "2026-09-01", checkins: [{ id: "c3", date: "2026-09-01", value: 8 }] } };
  S.reports = { r1: { page: "home", note: "it froze", error: "TypeError: x", at: t + "T10:00:00Z", version: "1.1.0" } };
  for (const [name, render] of Object.entries(SCREENS())) assert.doesNotThrow(render, name + " render");
  const dl = dancePages();
  assert.ok(dl.includes("fixchip") && dl.includes("showMe('a')"), "chip opens Show me");
  { window.meStyle("acro"); const sl = el("#skillList").innerHTML;
    assert.ok(sl.includes("Glass House Dance") && sl.includes("her group: <b>Level 2–3</b>"), "the acro list names the studio chart and her group");
    assert.equal((sl.match(/<details class="lvl"/g) || []).length, 5, "Levels 1–4 and Bonus moves fold"); assert.equal((sl.match(/<details class="lvl" open>/g) || []).length, 3, "her two levels and the bonus moves start open");
    assert.ok(sl.includes("✨ Bonus moves") && sl.includes("meSkill('a-handstand')") && sl.includes("meSkill('a-chin')"), "bonus moves tap through");
    assert.ok(sl.includes("⭐ To level up · Level 3") && sl.includes("⭐ To level up · Level 4") && !sl.includes("To level up · Level 2"), "level-up lines for the levels above her lowest");
    assert.ok(sl.includes("meSkill('a-onehand')") && sl.includes("Cartwheel: 1 handed"), "skills tap through as before");
    assert.ok(sl.includes('<div class="lvl-sec">Partner moves</div>') && sl.indexOf("Acro basics") < sl.indexOf("Power tumbling"), "sections in chart order inside a level"); window.meStyle("acro");
    const sc = el("#skillCheckList").innerHTML; assert.ok(sc.includes("Glass House Dance") && (sc.match(/<details class="lvl"/g) || []).length === 5, "Skill check folds acro by level too"); }
  assert.ok(el("#mePatterns").innerHTML.includes("You've had this note 5 times"), "Me shows the repeated tag across dances");
  assert.ok(dl.includes("You've had this note 3 times") && dl.includes("gotIt('d')") === false && dl.includes("Show me"), "jazz card shows its own 3-times line with Show me on an open note (1.85.0: the note is shown before it is closed)");
  assert.ok(el("#weekFix").innerHTML.includes("Point your foot") && el("#weekFix").innerHTML.includes("This week's fix"), "Today shows this week's fix");
  assert.ok(el("#badgeCase").innerHTML.includes("badge on"), "earned badge lit");
  assert.ok(el("#practiceHead").innerHTML.includes("1 run"), "run shown on Practice");
  assert.ok(el("#todayCard").innerHTML.includes("1 dance day"), "a run makes today a dance day");
  assert.ok(el("#reportList").innerHTML.includes("it froze"), "report listed for Mom");
  assert.ok(el("#reviewList").innerHTML.includes("Great reach") && !el("#reviewList").innerHTML.includes("Mom can see"), "review card renders for Grown-ups");
  assert.ok(el("#coachHub").innerHTML.includes("Solo") && el("#coachHub").innerHTML.includes("Fixes the coach gave") && el("#coachHub").innerHTML.includes("Point your foot"), "Coach corner groups the review under its dance with the fix");
  assert.ok(el("#coachNew").innerHTML.includes("openCoach('solo')"), "Coach corner starts a review for any dance");
  assert.ok(el("#gameGrid").innerHTML.includes("playOpen('nextmove')"), "What's Next? has a tile on Play");
  assert.equal(el("#gameGrid").innerHTML.includes("playOpen('quest')"), playToday().some(g => g.id === "quest"), "Trick Quest on Play once the solo is memorized (Nov 9) and the day's gate allows it"); assert.equal(el("#coachTricks").innerHTML.includes("qsStart()"), playToday().some(g => g.id === "quest"), "Trick Quest in the Coach corner exactly when Play shows it (Build 4, Part B)");
  assert.ok(el("#coachNew").innerHTML.includes("Run check"), "Coach corner offers a run check");
  assert.ok(el("#modeRow").innerHTML.includes("setMode('comp')"), "Settings has the mode row");
  assert.ok(el("#bitesCard").innerHTML.includes("How are you today?") && el("#bitesCard").innerHTML.includes("biteFeel('e',1)"), "Today asks how she feels"); assert.ok(el("#paletteRow").innerHTML.includes("setPalette('ocean')"), "Me has the color schemes"); assert.ok(el("#mindCard").innerHTML.includes("mindTry()"), "Today shows this week's mind skill"); assert.ok(el("#ritualCard").innerHTML.includes("ritualToggle('shake')") && el("#ritualCard").innerHTML.includes("ritualRun()"), "Me builds the pre-stage routine"); assert.ok(el("#coachNew").innerHTML.length > 0); assert.ok(el("#teacherText").value.startsWith("Sofia — practice summary"), "teacher summary renders on Coach reviews"); assert.ok(html.includes('id="compCard"'), "Today has a comp card");
  S.dances = { solo: { id: "solo", links: ["Original choreo | https://photos.app.goo.gl/abc", "https://example.com/x"] } }; M.dances.danceEdit("solo"); M.dances.danceEdit(null); const dh = dancePages(); assert.ok(dh.includes(">🔗 Original choreo<") && dh.includes(">🔗 Link 2<") && dh.includes("href=\"https://photos.app.goo.gl/abc\""), "dance links take a name before a |"); S.dances = {};
  assert.ok(el("#quickRow").innerHTML.includes("openQuick('strength')") && el("#quickRow").innerHTML.includes("openQuick('flex')"), "Practice offers the two quick sessions");
  assert.ok(el("#workoutRow").innerHTML.includes("My workouts") && el("#workoutRow").innerHTML.includes("woAdd()"), "Practice has the My workouts row with an Add button"); assert.ok(el("#workoutRow").innerHTML.includes("woPreset(0)") && el("#workoutRow").innerHTML.includes("Core Control"), "the suggested Dance Masterclass programs are offered");
  assert.ok(el("#coachTricks").innerHTML.includes("Donut roll") && el("#coachTricks").innerHTML.includes("Scorpion → needle") && el("#coachTricks").innerHTML.includes("openCoach('solo','Calypso')"), "solo tricks are tracked and coachable in the Coach corner");
  assert.ok(el("#skillList").innerHTML.includes("goalOpen('split-r')") && el("#skillList").innerHTML.includes("▲ 10° since your first one"), "1.64.2: a split is a row in the skill list, with her change since her first check-in; 1.66.0: it opens the split's page");
  M.working.renderWorking(); assert.ok(el("#goalReminder").innerHTML.includes("📸 Picture time") && el("#goalReminder").innerHTML.includes("more on Skills") && el("#photoPrompt").innerHTML.includes("Take your starting picture"), "1.67.0: Today shows one picture prompt for her goals and Skills the list (the old check-in reminder is gone)");
  M.goals.openGoal("g1"); assert.ok(el("#goalBody").innerHTML.includes("openCoach('','Right split')"), "a goal's sheet has a coach button for that goal");
  assert.ok(dancePages().includes("openCoach('solo')"), "Coach me on the dance cover");
  if (!shortDay()) assert.ok(el("#practiceChecklist").innerHTML.includes("openCoach('',"), "Coach me on tricks in Practice");
  assert.ok(el("#skillCheckList").innerHTML.includes("Hannah"), "teacher name shown");
  M.showme.showMe("a"); assert.ok(el("#showmeStage").innerHTML.includes("Flexed foot") && el("#showmeStage").innerHTML.includes("Point your foot"), "Show me renders both sides");
  for (const tag of ["feet","knees","eyes","arms","spacing","energy","timing","other"]) { M.showme.showMe(null, tag); assert.equal((el("#showmeStage").innerHTML.match(/<svg/g) || []).length, 2, tag + " has two stages"); }
});

test("practice player presets come from the dance's loops and its music-map timestamps", () => {
  const solo = JSON.parse(read("data/dances.json")).find(d => d.id === "solo");
  const ps = M.player.presetsFor(solo, 124);
  assert.ok(ps.some(p => p.n === "Soft half" && p.a === 0 && p.b === 48));
  assert.ok(ps.some(p => p.fromMap && p.a === 49.5 && p.b === 67.75 && p.n === "cartwheel"), "0:49.5 cartwheel → next stamp 1:07.75");
  assert.ok(ps.some(p => p.fromMap && p.a === 67.75 && p.n === "walkover to knees"), "1:07.75, parenthetical dropped");
  assert.ok(ps.every(p => p.b > p.a));
  assert.equal(M.player.parseTime("1:52"), 112); assert.equal(M.player.parseTime("1:07.75"), 67.75); assert.equal(M.player.parseTime("x"), null);
  assert.equal(M.player.shortLabel("floor ending — hold until the music is gone"), "floor ending — hold");
  assert.deepEqual(M.player.presetsFor({ id: "x" }, 0), []);
});

test("Grown-ups gate: locked by default, wrong PIN stays, right PIN opens, PIN off skips the pad", () => {
  resetDom(); M.store.S.settings = { pin: "2027", pinOn: true }; globalThis.sessionStorage.clear();
  assert.equal(M.grownups.isUnlocked(), false);
  assert.equal(M.store.pin(), "2027");
  globalThis.sessionStorage.setItem("spotlight:grownups", String(Date.now())); assert.equal(M.grownups.isUnlocked(), true);
  M.grownups.lockGrownups(); assert.equal(M.grownups.isUnlocked(), false);
  M.store.S.settings = { pinOn: false }; assert.equal(M.grownups.isUnlocked(), true); assert.equal(M.store.pin(), "2027");
  assert.ok(M.grownups.GROWNUP_PAGES.includes("settings") && M.grownups.GROWNUP_PAGES.includes("events"));
});

test("demo pictures: kind from the link, html per kind, none → dancer", async () => {
  const D = M.demos;
  assert.equal(D.demoKindForUrl("https://x/a.MP4?x=1"), "video"); assert.equal(D.demoKindForUrl("https://x/a.jpeg"), "photo"); assert.equal(D.demoKindForUrl("https://youtube.com/watch?v=1"), "link");
  assert.ok(D.demoHtml({ kind: "video", url: "https://x/a.mp4" }).includes("<video") && D.demoHtml({ kind: "video", url: "https://x/a.mp4" }).includes("muted"));
  assert.ok(D.demoHtml({ kind: "photo", url: "https://x/a.jpg" }).startsWith("<img")); assert.ok(D.demoHtml({ kind: "link", url: "https://y" }).includes("Open the clip")); assert.equal(D.demoHtml(null), "");
  M.store.S.settings = { demos: { planks: { kind: "photo", url: "https://x/p.jpg" } } }; assert.equal(D.demoFor("planks").url, "https://x/p.jpg"); assert.equal(D.demoFor("nope"), null);
});

test("stars: 1–3 per play by result, unlock ladder, next unlock", () => {
  const St = M.stars;
  assert.equal(St.starsFor("sparkle", 1350), 3); assert.equal(St.starsFor("sparkle", 600), 2); assert.equal(St.starsFor("sparkle", 10), 1);
  assert.equal(St.starsFor("oops", 9), 3); assert.equal(St.starsFor("oops", 7), 2); assert.equal(St.starsFor("oops", 2), 1);
  assert.equal(St.starsFor("compday", 84), 3); assert.equal(St.starsFor("choreo", 74), 2); assert.equal(St.starsFor("trio", 50), 1); assert.equal(St.starsFor("mirror", 250), 3); assert.equal(St.starsFor("practice", 100), 2); assert.equal(St.starsFor("unknown", 0), 1);
  assert.equal(St.isUnlocked("leo", "#FF6FA3", 0), true, "default pink is free"); assert.equal(St.isUnlocked("leo", "#FFD23F", 9), false); assert.equal(St.isUnlocked("leo", "#FFD23F", 10), true);
  assert.equal(St.nextUnlock(0)[3], "Gold leotard"); assert.equal(St.nextUnlock(10)[3], "Flower"); assert.equal(St.nextUnlock(999), null);
  assert.equal(St.unlockedList(35).length, 3);
  const ladder = St.UNLOCKS.map(u => u[2]); assert.deepEqual(ladder, [...ladder].sort((a, b) => a - b), "ladder climbs");
});

test("Coach corner: grouping by dance or skill, check trends, fix status", () => {
  const H = M.hub; const rv = (id, danceId, trick, date, checks, extra = {}) => ({ id, danceId, trick, date, at: date + "T10:00:00Z", review: { loved: "x", fix: "fix " + id, tag: "feet", feet: "✓", knees: "✓", eyes: "✓", arms: "✓", ...checks }, ...extra });
  const reviews = { a: rv("a", "solo", "", "2026-10-01", { feet: "flexed" }), b: rv("b", "solo", "", "2026-10-03", { feet: "✓" }), c: rv("c", "", "Calypso", "2026-10-02", { knees: "bent" }), gone: { ...rv("z", "solo", "", "2026-10-04", {}), deleted: true } };
  const g = H.groupReviews(reviews); assert.deepEqual(g.map(x => x.key), ["dance:solo", "trick:Calypso"]); assert.deepEqual(g[0].list.map(r => r.id), ["b", "a"], "newest first, deleted skipped");
  const t = H.checkTrend(g[0].list); assert.deepEqual(t.feet.hist, [true, false]); assert.equal(t.feet.good, 1); assert.equal(t.feet.of, 2); assert.equal(t.knees.good, 2);
  const many = [true, true, true, false, false, true].map((v, i) => rv("m" + i, "solo", "", "2026-09-" + (20 - i), { eyes: v ? "✓" : "down" })); assert.equal(H.checkTrend(many).eyes.trend, "up");
  assert.equal(H.fixStatus(reviews.a, {}), "open");
  assert.equal(H.fixStatus({ ...reviews.a, fixAdded: true, fixId: "c1" }, { c1: { id: "c1", status: "working" } }), "working");
  assert.equal(H.fixStatus({ ...reviews.a, fixAdded: true, fixId: "c1" }, { c1: { id: "c1", status: "done" } }), "done");
  assert.equal(H.fixStatus({ ...reviews.a, fixAdded: true }, { x: { source: "AI coach", danceId: "solo", text: "fix a", status: "done" } }), "done", "older reviews match by text");
  assert.equal(H.fixStatus({ ...reviews.a, fixAdded: true, fixId: "gone" }, {}), "noted");
  assert.equal(H.lastTrickReview(reviews, "Calypso").id, "c"); assert.equal(H.lastTrickReview(reviews, "Donut roll"), null);
});

test("the tab bar is a row of the app shell, never position:fixed (iOS drifts fixed bars while scrolling)", () => {
  const css = readFileSync(new URL("../css/app.css", import.meta.url), "utf8");
  const nav = /nav\.tabs\{([^}]*)\}/.exec(css)[1]; assert.ok(!/position\s*:\s*fixed/.test(nav), "nav.tabs is not fixed"); assert.match(nav, /flex:none/);
  const body = /\nbody\{([^}]*)\}/.exec(css)[1]; assert.match(body, /display:flex/); assert.match(body, /flex-direction:column/); assert.match(body, /100dvh/);
  const wrap = /\.wrap\{([^}]*)\}/.exec(css)[1]; assert.match(wrap, /overflow-y:auto/); assert.match(wrap, /min-height:0/);
  assert.match(css, /@media print\{[^@]*html,body\{height:auto;overflow:visible/, "printing still flows across pages");
});

test("the service worker's file list: no repeats, and every listed file exists", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8"); const list = sw.slice(sw.indexOf("const APP_FILES"), sw.indexOf("];", sw.indexOf("const APP_FILES")));
  const files = list.match(/"\.\/[^"]*"/g).map(x => x.slice(1, -1));
  assert.equal(new Set(files).size, files.length, "repeated: " + files.filter((f, i) => files.indexOf(f) !== i).join(", "));
  for (const f of files) if (f !== "./") assert.ok(existsSync(new URL("../" + f.slice(2), import.meta.url)), "missing " + f);
});

test("the service worker caches every JS module and data file, so the app opens offline", () => {
  const sw = read("sw.js"); const missing = [];
  for (const dir of ["js", "js/views", "js/games"]) for (const f of readdirSync(new URL("../" + dir, import.meta.url))) if (f.endsWith(".js") && !sw.includes(`"./${dir}/${f}"`)) missing.push(`${dir}/${f}`);
  for (const f of readdirSync(new URL("../data", import.meta.url))) if (f.endsWith(".json") && !sw.includes(`"./data/${f}"`)) missing.push("data/" + f);
  assert.deepEqual(missing, []);
});
