// 1.70.0 (Jenya, Nov 13): 🏫 the studio log (the last two weeks, a few taps, emojis over words), its nudge on Today, what
// it counts for, and 🧠 Memorize for each dance. Reads files and pure functions only: every date is passed in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installEnv } from "./_env.mjs";
installEnv();
const json = (f) => JSON.parse(readFileSync(new URL("../data/" + f + ".json", import.meta.url), "utf8"));
const src = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const { applyData, DATA_FILES } = await import("../js/data.js");
const got = {}; for (const f of DATA_FILES) got[f] = json(f); applyData(got);
const L = await import("../js/studiolog.js");
const W = await import("../js/working.js");
const D = "2026-11-13"; // a Friday

test("a day's studio log: always the same fields, saved inside that day's practice record", () => {
  assert.deepEqual(L.studioRec({}, D), { classes: [], dances: [], skills: [], feel: "", note: "", skip: false });
  assert.deepEqual(L.studioRec({ [D]: { studio: { dances: ["solo", "solo", 3], skills: "x", feel: "nope", note: 7 } } }, D), { classes: [], dances: ["solo"], skills: [], feel: "", note: "7", skip: false }, "whatever is stored reads safely");
  const home = { done: ["a"], note: "home note", runs: [{ danceId: "solo" }], skills: ["split-r"] };
  const one = L.withStudio(home, { dances: ["trio"] }); assert.deepEqual(one.studio, { classes: [], dances: ["trio"], skills: [], feel: "", note: "" });
  assert.deepEqual([one.done, one.note, one.runs, one.skills], [home.done, home.note, home.runs, home.skills], "the day's home practice is untouched");
  const two = L.withStudio(one, { feel: "great", note: "  x".repeat(100) }); assert.deepEqual(two.studio.dances, ["trio"], "a patch keeps the rest"); assert.equal(two.studio.feel, "great"); assert.equal(two.studio.note.length, L.NOTE_MAX);
  assert.deepEqual(L.withStudio(undefined, { skills: ["a-aerial"] }), { done: [], note: "", runs: [], studio: { classes: [], dances: [], skills: ["a-aerial"], feel: "", note: "" } }, "a day with no record yet gets one");
  assert.equal(L.withStudio(undefined, { skip: true }).studio.skip, true); assert.equal(L.withStudio(L.withStudio(undefined, { skip: true }), { dances: ["solo"] }).studio.skip, undefined, "logging something lifts the skip");
  assert.deepEqual(L.toggleIn(["a"], "b"), ["a", "b"]); assert.deepEqual(L.toggleIn(["a", "b"], "a"), ["b"]);
  assert.equal(L.hasLog(L.studioRec({ [D]: { studio: { skip: true } } }, D)), false); assert.equal(L.hasLog(L.studioRec({ [D]: { studio: { feel: "ok" } } }, D)), true);
});

test("the last two weeks can be changed at any time; the nudge asks about the last three days only", () => {
  const days = L.logDays(D); assert.equal(L.LOG_DAYS, 14); assert.equal(days.length, 14); assert.equal(days[0], "2026-10-31"); assert.equal(days[13], D);
  const cls = (d) => [1, 2, 3, 6].includes(new Date(d + "T00:00:00").getDay()); // Mon Tue Wed Sat
  assert.deepEqual(L.nudgeDays({}, D, cls), ["2026-11-11"], "Fri: Wednesday's class is the only one in the last three days");
  assert.deepEqual(L.nudgeDays({}, "2026-11-10", cls), ["2026-11-10", "2026-11-09"], "newest first, today included");
  assert.deepEqual(L.nudgeDays({ "2026-11-11": { studio: { dances: ["solo"] } } }, D, cls), [], "logged: not asked");
  assert.deepEqual(L.nudgeDays({ "2026-11-11": { studio: { skip: true } } }, D, cls), [], "🚫 nothing to log: not asked again");
  assert.equal(L.nudgeHtml([], D), ""); const n = L.nudgeHtml(["2026-11-12", "2026-11-11"], D);
  assert.match(n, /🏫 Yesterday/); assert.match(n, /openStudioLog\('2026-11-12'\)">✏️ Log/); assert.match(n, /slSkip\('2026-11-12'\)" aria-label="Nothing to log">No class/); assert.match(n, /and 1 more day/);
  assert.equal(L.dayWords(D, D), "Today");
});

test("the sheet: a strip of 14 days, chips for dances and goals, four faces, a note; a tap saves", () => {
  const practice = { "2026-11-11": { studio: { dances: ["trio"], skills: ["a-aerial"], feel: "good", note: "new lift" } } };
  const h = L.sheetHtml({ date: "2026-11-11", today: D, practice, list: [{ id: "solo", n: "Solo" }, { id: "trio", n: "Trio" }], goals: [{ id: "a-aerial", n: "Aerial", ic: "🦋" }, { id: "split-r", n: "Right split", ic: "🦵" }], isClassDay: (d) => d === "2026-11-11" });
  assert.equal((h.match(/class="sl-day/g) || []).length, 14); assert.equal((h.match(/sl-day on has/g) || []).length, 1, "the chosen day, marked as logged"); assert.equal((h.match(/🏫<\/span>/g) || []).length, 1, "class days carry 🏫");
  assert.match(h, /onclick="slDance\('trio'\)" aria-pressed="true">✅ Trio/); assert.match(h, /onclick="slDance\('solo'\)" aria-pressed="false">Solo/);
  assert.match(h, /onclick="slSkill\('a-aerial'\)" aria-pressed="true">✅ 🦋 Aerial/); assert.match(h, /slSkill\('split-r'\)" aria-pressed="false">🦵 Right split/);
  assert.equal((h.match(/<button class="sl-feel/g) || []).length, 4); assert.match(h, /sl-feel on" onclick="slFeel\('good'\)"/); assert.match(h, /value="new lift" onchange="slNote\(this\.value\)"/);
  assert.doesNotMatch(h, />Save</, "no Save button: every tap saves"); assert.ok(h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(w => /^[A-Za-z]{2,}/.test(w)).length < 40, "few words");
  const s = src("js/studiolog.js"); assert.match(s, /await storeSet\("practice", date, withStudio\(S\.practice\[date\], patch\)\)/); assert.match(s, /cur = DATE\.test\(String\(date\)\) && logDays\(today\)\.includes\(date\) \? date : today/, "only the last two weeks open");
});

test("studio work counts: stepping stones, a skill's days, a dance's row", () => {
  const practice = { "2026-11-09": { runs: [{ danceId: "solo" }], skills: ["split-r"], studio: { dances: ["solo", "pitch-jazz"], skills: ["split-r", "a-aerial"] } }, "2026-11-02": { studio: { dances: ["pitch-jazz"], skills: [] } } };
  const st = W.stones({ practice, photos: {}, corrections: {} }, D);
  assert.deepEqual(st.week, { dances: 3, skills: 2, notes: 0, photos: 0, fixes: 0, n: 5 }, "a skill worked on at home and at the studio the same day is one stone"); assert.equal(st.all.dances, 4);
  assert.deepEqual(W.workedDates(practice, "a-aerial"), ["2026-11-09"]); assert.deepEqual(W.workedDates(practice, "split-r"), ["2026-11-09"]);
  const rows = W.danceProgress([{ id: "solo", name: "Solo · X" }, { id: "pitch-jazz", name: "PITCH · Jazz group · Groove" }], { practice, corrections: {}, settings: {} }, D);
  assert.deepEqual([rows[0].runs, rows[0].studio, rows[0].week], [1, 1, 2]); assert.deepEqual([rows[1].runs, rows[1].studio, rows[1].week, rows[1].last], [0, 2, 1, "2026-11-09"]);
  const h = W.danceProgressHtml(rows, D); assert.match(h, /🎵 Danced 1 time · 🏫 1 time at the studio · 2 this week/); assert.match(h, /PITCH · Jazz group<\/b><small>🏫 2 times at the studio · 1 this week · last 4 days ago/);
});

test("the ways in, the wiring, and 🧠 Memorize for each dance", () => {
  const home = src("js/views/home.js"), html = src("index.html");
  assert.match(home, /onclick="openStudioLog\(\)">🏫 ✏️ Log studio work<\/button>/); assert.ok(html.includes('id="studioNudge"')); assert.ok(html.indexOf('id="todayCard"') < html.indexOf('id="studioNudge"'));
  assert.match(src("sw.js"), /"\.\/js\/studiolog\.js"/); assert.match(src("js/app.js"), /guard\("home", renderStudioNudge, "studiolog"\)/);
  assert.match(home, /memoDances\(dances\(\)\)\.filter\(d=>d\.id==="solo"\|\|d\.id==="trio"\)\.map\(memoBtn\)/, "one Memorize for the solo and one for the trio, not the day's turn only");
  assert.match(src("js/version.js"), /APP_VERSION = "1\.(7\d|[89]\d)/); assert.match(src("README.md"), /\*\*1\.70\.0: 🏫 Studio log/);
});

// ---- 1.71.0 (Jenya, Nov 13: the log is for writing down what the teacher said, working on it at home, and showing it) ----
test("📝 Teacher said: a note from class is a correction with its class day, what it is about and one emoji", () => {
  const n = L.noteRec({ about: "trio", text: "  Point   your foot on the lift ", tag: "", date: "2026-11-11", id: "c1" });
  assert.deepEqual(n, { id: "c1", danceId: "trio", text: "Point your foot on the lift", tag: "feet", source: "class", date: "2026-11-11", status: "working", studio: true }, "no emoji picked: worked out from the words");
  assert.equal(L.noteRec({ about: "skill:a-aerial", text: "Kick harder", tag: "energy", date: D, id: "c2" }).tag, "energy"); assert.equal(L.aboutSkill("skill:a-aerial"), "a-aerial"); assert.equal(L.aboutSkill("trio"), "");
  for (const bad of [{ about: "trio", text: "  ", date: D, id: "x" }, { about: "", text: "hi", date: D, id: "x" }, { about: "trio", text: "hi", date: "soon", id: "x" }]) assert.equal(L.noteRec(bad), null);
  assert.equal(L.noteRec({ about: "solo", text: "x".repeat(400), date: D, id: "c3" }).text.length, L.SAID_MAX);
  const all = { a: { id: "a", studio: true, date: "2026-11-09", status: "working" }, b: { id: "b", studio: true, date: "2026-11-11", status: "done" }, c: { id: "c", studio: true, date: "2026-11-11", status: "working", deleted: true }, d: { id: "d", date: "2026-11-12", status: "working" }, e: { id: "e", studio: true, date: "2026-11-11", status: "working" } };
  assert.deepEqual(L.classNotes(all).map(c => c.id), ["e", "b", "a"], "class notes only, newest first"); assert.deepEqual(L.classNotes(all, { open: true }).map(c => c.id), ["e", "a"]); assert.deepEqual(L.classNotes(all, { date: "2026-11-09" }).map(c => c.id), ["a"]);
});

test("the sheet takes a teacher's note in a few taps and offers any other skill", () => {
  const practice = { "2026-11-11": { studio: { dances: ["trio"], skills: ["a-aerial"] } } }, list = [{ id: "solo", n: "Solo" }, { id: "trio", n: "Trio" }], goals = [{ id: "a-aerial", n: "Aerial", ic: "🦋" }];
  const said = [{ id: "c1", danceId: "trio", text: "Point your foot", tag: "feet" }];
  const h = L.sheetHtml({ date: "2026-11-11", today: D, practice, list, goals, said, about: "skill:a-aerial", tag: "eyes", label: (a) => a === "trio" ? "Trio" : "", more: [{ label: "🤸 Acro", items: [{ id: "a-cartwheel", n: "Cartwheel" }] }] });
  assert.match(h, /📝 <span class="sl-labw">Teacher said<\/span>/); assert.match(h, /🦶 Point your foot<small>Trio<\/small>/); assert.match(h, /slSaidDel\('c1'\)/);
  assert.equal((h.match(/onclick="slAbout\('/g) || []).length, 2, "about: what she logged for that day"); assert.match(h, /sl-chip sm on" onclick="slAbout\('skill:a-aerial'\)"/); assert.match(h, /onclick="slAbout\('trio'\)" aria-pressed="false">Trio/);
  assert.equal((h.match(/class="sl-tag/g) || []).length - 1, 9, "nine emoji, one tap"); assert.match(h, /sl-tag on" onclick="slTag\('eyes'\)" aria-label="Eyes"/); assert.match(h, /onclick="slSaidAdd\(\)" aria-label="Add">＋/);
  assert.match(h, /<details class="sl-more"><summary>＋ ⭐ another skill<\/summary><details class="sl-grp"><summary>🤸 Acro · \d+<\/summary>.*slSkill\('a-cartwheel'\)/s, "＋ any other skill");
  const empty = L.sheetHtml({ date: D, today: D, practice: {}, list, goals }); assert.equal((empty.match(/onclick="slAbout\('/g) || []).length, 2, "nothing logged yet: every dance"); assert.match(empty, /sl-chip sm on" onclick="slAbout\('solo'\)"/);
});

test("📝 From my teachers on Today: 💪 worked on it today, ✅ got it, and a class-day reminder to show it", () => {
  const notes = [{ id: "c1", danceId: "trio", text: "Point your foot", tag: "feet", date: "2026-11-11" }, { id: "c2", danceId: "skill:a-aerial", text: "Kick harder", tag: "energy", date: "2026-11-09" }];
  const practice = { "2026-11-12": { notes: ["c1"] }, [D]: { notes: ["c1", "c1"] }, junk: { notes: ["c1"] } };
  assert.deepEqual(L.noteDays(practice, "c1"), ["2026-11-12", D]); assert.deepEqual(L.noteDays(practice, "c2"), []);
  const h = L.notesCardHtml(notes, { today: D, practice, label: (a) => a === "trio" ? "Trio" : "🦋 Aerial" });
  assert.match(h, /📝 From my teachers/); assert.match(h, /🦶 Point your foot<\/b><small>Trio · 🏫 Wed, Nov 11 · 💪 ×2/); assert.match(h, /tn-btn on" onclick="tnWorked\('c1'\)" aria-pressed="true"/); assert.match(h, /onclick="tnWorked\('c2'\)" aria-pressed="false"/); assert.match(h, /onclick="tnGot\('c2'\)" aria-label="Got it">✅/);
  assert.match(h, /💪 = I worked on it today · ✅ = got it/); assert.match(L.notesCardHtml(notes, { today: D, practice, classToday: true }), /🏫 Class today: show them you worked on these!/);
  assert.equal(L.notesCardHtml([], { today: D }), ""); assert.match(L.notesCardHtml(Array.from({ length: 6 }, (_, i) => ({ id: "n" + i, text: "t", date: D })), { today: D }), /tnAll\(\)">＋ 2 more · show all/);
  const st = W.stones({ practice, photos: {}, corrections: {} }, D); assert.equal(st.week.notes, 2, "a note worked on is one stone a day"); assert.match(W.stoneWords(st.week), /💪 2 teacher notes worked on/);
  const cart = W.goalRow("s-cartwheel", { goals: {}, photos: {}, skills: {}, reviews: {}, settings: { working: ["s-cartwheel"] } });
  assert.match(W.workHtml(cart, { dates: [], today: D, notes: [{ text: "Head up" }] }), /📝 My teacher said<\/b><p>Head up<\/p>/);
  const html = src("index.html"); assert.ok(html.indexOf('id="studioNudge"') < html.indexOf('id="teacherNotes"'));
  assert.match(src("js/studiolog.js"), /storeSet\("practice", today, \{ \.\.\.rec, notes: on \? \[\.\.\.have, id\] : have\.filter\(x => x !== id\) \}\)/);
});

// ---- 1.72.0 (Jenya, Nov 13: she liked the aerial drill videos; they were hidden in the Drill box) ----
test("🎬 a goal's drill videos sit on its page, the aerial's next step first", async () => {
  const DR = await import("../js/drills.js");
  const drills = { d1: { url: "https://www.youtube.com/watch?v=aaaaaaaaaaa", host: "youtube", vid: "aaaaaaaaaaa", skill: "a-aerial", note: "Kick the back leg", at: "2026-10-01" }, d2: { url: "https://www.youtube.com/watch?v=bbbbbbbbbbb", host: "youtube", vid: "bbbbbbbbbbb", skill: "one-hand-far", note: "", at: "2026-10-05" }, d3: { url: "https://x.test/p", host: "other", skill: "s-cartwheel", at: "2026-10-02" }, d4: { url: "", skill: "a-aerial" }, d5: { url: "https://y.test", host: "other", skill: "a-aerial", deleted: true } };
  const aerial = W.goalRow("a-aerial", { goals: {}, photos: {}, skills: {}, reviews: {}, settings: { working: ["a-aerial"], aerial: ["cartwheel-clean"] } });
  const ids = W.drillIds(aerial); assert.equal(ids[0], aerial.aerial.next.id, "the next step's videos first"); assert.equal(ids[1], "a-aerial"); assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(DR.drillsForGoal(ids, drills).map(p => p.id), aerial.aerial.next.id === "one-hand-far" ? ["d2", "d1"] : ["d1", "d2"]);
  assert.deepEqual(DR.drillsForGoal(W.drillIds(W.goalRow("s-cartwheel", { goals: {}, photos: {}, skills: {}, reviews: {}, settings: { working: ["s-cartwheel"] } })), drills).map(p => p.id), ["d3"]); assert.deepEqual(W.drillIds(null), []);
  const h = DR.goalVideosHtml(DR.drillsForGoal(ids, drills)); assert.match(h, /🎬 Watch a drill first/); assert.match(h, /2 saved/); assert.match(h, /drillOpen\('d1'\)/); assert.match(h, /<small>Kick the back leg<\/small>/); assert.equal(DR.goalVideosHtml([]), "");
  assert.match(W.workHtml(aerial, { dates: [], today: D, videos: h }), /gw-vids/); assert.match(W.todaySkillHtml(aerial, { dates: [], today: D, videos: 2 }), /🎬 2 videos/); assert.doesNotMatch(W.todaySkillHtml(aerial, { dates: [], today: D }), /🎬/);
  assert.match(src("js/goalpage.js"), /videos: goalVideosHtml\(drillsForGoal\(drillIds\(r\), S\.drills\)\)/);
});

// ---- 1.74.0 (Jenya, Nov 13: a note is tied to the class, its teacher, and optionally the dance or skill) ----
test("a note starts from the class: one tap gives the class and its teacher; the dance or skill is optional", () => {
  const classes = json("classes"); for (const c of classes) assert.ok(c.teacher && c.teacher.length > 3, c.name + " has its teacher (from the portal's feed)");
  assert.ok(!classes.some(c => /hip hop/i.test(c.name)), "hip hop is off the weekly schedule");
  const weekly = [{ day: 1, t: "4:30–5:30", name: "Mini Ballet III", teacher: "Thyra Demetrick" }, { day: 1, t: "5:30–6:30", name: "Mini/Jr Acro II/III", teacher: "Ava Wine" }, { day: 3, t: "6:30–7:30", name: "Mini Contemporary III", teacher: "Brittany Mains" }];
  const oneOffs = [{ id: "x", kind: "class", name: "Solo rehearsal with Angie", start: "2026-11-21", time: "9:30–10:00", teacher: "Angie" }];
  assert.deepEqual(L.classesOn("2026-11-16", { weekly, oneOffs }), [{ name: "Mini Ballet III", label: "Ballet III", t: "4:30–5:30", teacher: "Thyra Demetrick" }, { name: "Mini/Jr Acro II/III", label: "Acro II/III", t: "5:30–6:30", teacher: "Ava Wine" }], "Monday's classes, with times and teachers");
  assert.deepEqual(L.classesOn("2026-11-21", { weekly, oneOffs }).map(c => [c.name, c.teacher]), [["Solo rehearsal with Angie", "Angie"]], "a booked private carries its own teacher");
  assert.deepEqual(L.classesOn("2026-11-19", { weekly, oneOffs }).map(c => c.t), ["", "", ""], "a day with nothing booked (a make-up): every weekly class, no time");
  const n = L.noteRec({ cls: "Mini/Jr Acro II/III", teacher: "Ava Wine", text: "Push through the shoulders", date: D, id: "c1" });
  assert.deepEqual(n, { id: "c1", danceId: "class:Mini/Jr Acro II/III", text: "Push through the shoulders", tag: n.tag, source: "Ava Wine", date: D, status: "working", studio: true, cls: "Mini/Jr Acro II/III" }, "class, teacher and day with no extra tap");
  const withSkill = L.noteRec({ about: "skill:a-aerial", cls: "Mini/Jr Acro II/III", teacher: "Ava Wine", text: "Kick harder", date: D, id: "c2" }); assert.equal(withSkill.danceId, "skill:a-aerial"); assert.equal(withSkill.cls, "Mini/Jr Acro II/III"); assert.equal(withSkill.source, "Ava Wine");
  assert.equal(L.noteRec({ text: "hi", date: D, id: "c3" }), null, "no class and nothing it is about: no note"); assert.equal(L.aboutClass("class:Mini Ballet III"), "Mini Ballet III"); assert.equal(L.shortClass("Mini/Jr Acro II/III"), "Acro II/III");
  const cs = L.classesOn("2026-11-16", { weekly, oneOffs }), practice = { "2026-11-16": { studio: { classes: ["Mini Ballet III"] } } };
  const h = L.sheetHtml({ date: "2026-11-16", today: D, practice, list: [{ id: "solo", n: "Solo" }], goals: [], classes: cs, cls: "Mini/Jr Acro II/III" });
  assert.match(h, /onclick="slCls\(0\)" aria-pressed="false">✅ 🏫 Ballet III<small>4:30–5:30<\/small>/, "✅ = she was there"); assert.match(h, /sl-chip on" onclick="slCls\(1\)" aria-pressed="true">🏫 Acro II\/III/); assert.match(h, /👩‍🏫 Ava Wine/);
  assert.match(h, /data-about="" data-cls="Mini\/Jr Acro II\/III" onclick="slSaidAdd\(\)"/, "the dance or skill is not pre-picked"); assert.match(h, /aria-pressed="false">Solo/);
  const card = L.notesCardHtml([n], { today: D, practice: {}, label: () => "🏫 Acro II/III" }); assert.match(card, /🏫 Acro II\/III · 👩‍🏫 Ava Wine · 🏫 Today/);
  assert.equal(L.hasLog(L.studioRec(practice, "2026-11-16")), true, "being at a class is a log");
  const plan = json("plan15"); assert.ok(plan.checkpoints.some(c => /DRESS REHEARSAL at the studio, in full costume/.test(c.t))); assert.ok(plan.checkpoints.some(c => c.show && /Winter Showcase ★/.test(c.t))); // 1.95.0: the ★ is her class dances in Show 6 and Show 7; PITCH on stage is the closed Jan 10 dress rehearsal
  assert.doesNotMatch(src("data/classes.json") + src("data/events.json") + src("README.md") + src("js/studiolog.js"), /beclassmanager\.com\/api\/public\/calendars/, "the portal's private feed link is not in the repository");
});

// ---- 1.75.0 (Jenya, Nov 13: every card starts folded, with its name and maybe one line under it) ----
test("Today's and Skills' cards start folded, each with a count and one line", () => {
  const html = src("index.html");
  for (const [fold, inner] of [["teacherFold", "teacherNotes"], ["danceFold", "danceProgress"], ["stonesFold", "stonesCard"], ["photoFoldSk", "photoPrompt"]]) {
    const m = new RegExp(`<details class="card acc [a-z]+ tfold" id="${fold}"( hidden)?><summary>.*?</summary><div class="[a-z-]+" id="${inner}"></div></details>`).exec(html); assert.ok(m, fold + " wraps " + inner); assert.doesNotMatch(m[0], / open/, fold + " is closed to start");
  }
  assert.doesNotMatch(html, /id="(workingFold|albumFold)" open/, "My goals and My album start closed too"); for (const id of ["teacherSub", "danceSub", "stonesSub", "workingSub", "albumSub", "photoSubSk"]) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.indexOf('id="todayCard"') < html.indexOf('id="teacherFold"') && !/<details[^>]*id="todayCard"/.test(html), "the one card on top stays open");
  assert.equal(W.photoSub([{ why: "first", n: "Aerial" }, { why: "again", n: "Right split" }]), "Starting picture: Aerial ＋1"); assert.equal(W.photoSub([{ why: "again", n: "Right split" }]), "New picture: Right split"); assert.equal(W.photoSub([]), "");
  assert.equal(W.stonesSub({ week: { n: 8 }, all: { n: 13 } }), "This week: 8 stones"); assert.equal(W.stonesSub({ week: { n: 1 }, all: { n: 1 } }), "This week: 1 stone"); assert.equal(W.stonesSub({ week: { n: 0 }, all: { n: 5 } }), "Your next one is waiting"); assert.equal(W.stonesSub({ week: { n: 0 }, all: { n: 0 } }), "Your first one is one tap away");
  assert.equal(W.danceSub([{ n: "Solo", runs: 4, studio: 0 }, { n: "Trio", runs: 0, studio: 2 }, { n: "PITCH · Jazz group", runs: 0, studio: 0 }, { n: "PITCH · Contemporary group", runs: 1, studio: 0 }]), "Solo 4× · Trio 2× · Jazz 0×");
  assert.equal(W.goalsSub([{ n: "Cartwheel" }, { n: "Aerial" }, { n: "Right split" }]), "Cartwheel · Aerial · Right split"); assert.ok(W.goalsSub(Array.from({ length: 8 }, () => ({ n: "Handstand hold" }))).length <= 46);
  assert.equal(W.albumSub([{ count: 2 }, { count: 0 }, { count: 1 }]), "2 of 3 with a picture"); assert.equal(W.albumSub([]), "");
  assert.equal(L.notesSub([{ text: "Push through the shoulders in the handstand, every single time" }]), "Push through the shoulders in the handstand…"); assert.equal(L.notesSub([{ text: "x" }], true), "🏫 Class today: show them!"); assert.equal(L.notesSub([]), "");
  assert.match(src("js/goalpage.js"), /TODAY_FOLDS = \["teacherFold", "danceFold", "stonesFold"\]/); assert.match(src("js/goalpage.js"), /initFolds\("spotlight:todayFolds", TODAY_FOLDS\)/);
});

// ---- 1.76.0 (Jenya, Nov 14: fold the goal page's cards too; the large group dances on Today, and what to do at home) ----
test("a goal's page folds, and her group dances are one tap away on Today", async () => {
  const html = src("index.html"), GP = await import("../js/goalpage.js");
  for (const k of ["gpNext", "gpWork", "gpPhotos", "gpCoach"]) { const m = new RegExp(`<details class="card acc [a-z]+ gfold" id="${k}Fold"><summary>.*?id="${k}T".*?id="${k}Sub"></small></span></summary><div id="${k}"></div></details>`).exec(html); assert.ok(m, k + " is a fold"); assert.doesNotMatch(m[0], / open/); }
  assert.deepEqual(GP.GOAL_FOLDS, ["gpNextFold", "gpWorkFold", "gpPhotosFold", "gpCoachFold"]); assert.match(src("js/goalpage.js"), /initFolds\("spotlight:goalFolds", GOAL_FOLDS\)/);
  const ctx = { goals: {}, photos: { k1: { url: "k1.jpg", card: "s-cartwheel", taken: "2026-10-01", at: "2026-10-01T10:00:00Z" } }, skills: {}, reviews: {} };
  const cart = W.goalRow("s-cartwheel", { ...ctx, settings: { working: ["s-cartwheel"] } }), aerial = W.goalRow("a-aerial", { ...ctx, settings: { working: ["a-aerial"] } });
  const f = GP.goalFoldLines(cart, { dates: ["2026-11-11", D], today: D, tips: [{ text: "Head up until the hands go down" }], videos: 2 });
  assert.deepEqual(f, { nextT: "How it's going", next: cart.how, workT: "🪜 How to work on it today", work: "2 stepping stones · one today ⭐ · 🎬 2 videos", photos: "1 picture", coach: "Head up until the hands go down" });
  const a = GP.goalFoldLines(aerial, { dates: [], today: D }); assert.equal(a.nextT, "What's next"); assert.match(a.next, /^Step 1 of \d+ · Next: /); assert.equal(a.workT, "🪜 My stepping stones"); assert.equal(a.work, "Not practiced yet. Today can be the first."); assert.match(a.photos, /take your starting picture/); assert.match(a.coach, /One thing you did well/);
  const dances = json("dances"), groups = W.groupDances(dances); assert.deepEqual(groups, [{ id: "pitch-jazz", n: "Jazz" }, { id: "pitch-contemp", n: "Contemporary" }], "the competition dances that are not her solo or trio; no class dances");
  const h = W.groupButtonsHtml(groups, ["pitch-jazz"]); assert.match(h, /👯 My group dances/); assert.match(h, /btn sm ghost" onclick="openPlayer\('pitch-jazz',\{once:true\}\)">✅ Jazz/); assert.match(h, /btn sm violet" onclick="openPlayer\('pitch-contemp',\{once:true\}\)">▶ Contemporary/); assert.ok(h.includes(W.GROUP_HOME)); assert.equal(W.groupButtonsHtml([]), "");
  assert.match(W.GROUP_HOME, /your own part with the music/); assert.match(src("js/views/dances.js"), /group-home">🏠 \$\{GROUP_HOME\}/, "the same line on a group dance's page");
  assert.match(src("js/views/home.js"), /kind==="show"\?"":groupButtonsHtml\(groupDances\(dances\(\)\)/);
  const pc = dances.find(d => d.id === "pitch-contemp"); assert.equal(pc.song, "Listening Chair"); assert.equal(pc.choreo, "Brittany Mains"); assert.doesNotMatch(pc.notes, /TBD/);
});

// ---- 1.77.0 (Jenya, Nov 14: add Ms. Angie's two notes; no day says "no home practice") ----
test("Ms. Angie's two notes ship as class notes; a class day welcomes one thing at home", async () => {
  const C = await import("../js/corrections.js"), H = await import("../js/views/home.js");
  const solo = json("dances").find(d => d.id === "solo"), notes = C.classNotesFromDance(solo);
  assert.equal(notes.length, 4); assert.deepEqual(notes.map(n => n.tag), ["timing", "other", "timing", "energy"]); // 1.89.0: the Nov 18/21 privates' two notes
  assert.equal(notes[2].source, "Ms. Brittany & Ms. Angie"); assert.equal(notes[2].date, "2026-11-21"); assert.match(notes[2].text, /^Slow down: hold each pose/); assert.match(notes[3].text, /claim the space on stage/);
  for (const n of notes.slice(0, 2)) { assert.equal(n.studio, true); assert.equal(n.source, "Ms. Angie"); assert.equal(n.date, "2026-11-08"); assert.equal(n.danceId, "solo"); assert.equal(n.status, "working"); assert.equal(n.pinned, undefined, "she can close it herself"); assert.match(n.id, /^c-solo-/); }
  assert.match(notes[0].text, /^Timing: finish every shape on the beat/); assert.match(notes[1].text, /^Add texture/);
  assert.deepEqual(L.classNotes(Object.fromEntries(notes.map(n => [n.id, n])), { open: true }).length, 4, "they show under From my teachers");
  assert.deepEqual(C.classNotesFromDance({ id: "x" }), []); assert.match(src("js/corrections.js"), /for \(const c of classNotesFromDance\(d\)\) \{ if \(!S\.corrections\[c\.id\]\)/, "copied once: one she took off stays off");
  assert.equal(H.DAY_ASK.studio, "Class comes first today. Got a chance at home? Dance one thing."); for (const v of Object.values(H.DAY_ASK)) assert.doesNotMatch(v, /no home practice/i);
  const pass = json("pass"); assert.doesNotMatch(JSON.stringify(pass.tips), /No home practice/); assert.ok(pass.parts.find(p => p.id === "week").lines.filter(l => /No home practice/i.test(l)).every(l => /Show day/.test(l)), "only show day keeps it");
});

// ---- 1.78.0 (Jenya, Nov 14: a reminder every day to prep the solo and trio and to log; a dancer's tip for the part of
// the season; everything in sync with "no day off by default"; American English) ----
test("the daily reminder, the log reminder and the dancer's tip", async () => {
  const WS = await import("../js/wisdom.js"), RM = await import("../js/remind.js"), WK = await import("../worker/src/remind-core.js"), H = await import("../js/views/home.js");
  assert.equal(WS.tipSet("2026-11-14"), "clean", "Nov 14 is in Clean it"); assert.equal(WS.tipSet("2026-10-05"), "own"); assert.equal(WS.tipSet("2026-12-07"), "perform"); assert.equal(WS.tipSet("2027-01-05"), "rest"); assert.equal(WS.tipSet("2027-02-01"), "comp"); assert.equal(WS.tipSet("2027-05-20"), "auditions");
  assert.ok(WS.TIPS.clean.includes(WS.tipFor("2026-11-14"))); assert.notEqual(WS.tipFor("2026-11-14"), WS.tipFor("2026-11-15"), "a new one each day");
  for (const [set, list] of Object.entries(WS.TIPS)) for (const t of list) { assert.ok(t.length <= 80, set + ": short enough for a 9-year-old: " + t); assert.doesNotMatch(t, /practis|colour|favourite|centre|realis/i, "American English: " + t); assert.doesNotMatch(t, /—|"/, "no quote marks: these are the app's own words, not a named dancer's"); }
  const [th, bh] = WS.reminderMsg("2026-11-15", "home"), [ts, bs] = WS.reminderMsg("2026-11-16", "studio");
  assert.equal(th, "Dance time 🎵"); assert.match(bh, /^Solo once, trio once: about 5 minutes\. 💬 /); assert.equal(ts, "Class day 🏫"); assert.match(bs, /^After class, got a chance at home\? One run of your solo\. 💬 /); assert.ok(bh.length <= WK.MSG_BODY && bs.length <= WK.MSG_BODY);
  assert.deepEqual(RM.dailyPlan([{ day: 1 }, { day: 6 }]), { days: [0, 1, 2, 3, 4, 5, 6], kinds: { 0: "home", 1: "studio", 2: "home", 3: "home", 4: "home", 5: "home", 6: "studio" } });
  assert.equal(RM.dailyKind("d", () => "show"), "off"); assert.equal(RM.dailyKind("d", () => "home"), "home"); assert.equal(RM.dailyKind("d", () => "rest"), "home"); assert.equal(RM.dailyKind("d", () => "memory"), "studio"); assert.equal(RM.dailyKind("d", () => "watch"), "studio");
  const r = RM.reminderOf({ reminder: { on: true } }); assert.deepEqual([r.log, r.lh, r.lm], [true, 19, 45], "the log reminder: on, 7:45 pm unless she sets it");
  const base = { familyId: "ABCDEFGHJKLMNPQRSTUVWXYZ", endpoint: "https://push.example/abcdefghij", keys: { p256dh: "p".repeat(87), auth: "a".repeat(22) }, tz: "America/Los_Angeles" };
  const body = RM.subscribeBody(r, { ...base, dates: { "2027-01-08": "off" }, msgs: { "2026-11-16": [ts, bs] } });
  assert.equal(body.log, true); assert.equal(body.lh, 19); assert.equal("h2" in body, false, "an older worker never sends a last call"); assert.deepEqual(body.days, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal("log" in RM.subscribeBody({ ...r, log: false }, { ...base, dates: {}, msgs: {} }), false);
  const v = WK.validateSubscribe({ ...body, h: 16, m: 30 }); assert.ok(v.ok, v.error); const sub = v.sub;
  assert.deepEqual([sub.h2, sub.m2, sub.log], [19, 45, true]); assert.equal(sub.kinds[1], "studio"); assert.deepEqual(sub.msgs["2026-11-16"], [ts, bs]);
  assert.deepEqual(JSON.parse(WK.payloadFor(sub, "2026-11-16", 1)), { title: ts, body: bs, url: "./", tag: "dance-bite" }, "the app's own words for that day");
  assert.equal(JSON.parse(WK.payloadFor(sub, "2026-11-17", 1)).title, "Class day 🏫", "no words sent for a day: the worker's class-day line");
  const p2 = JSON.parse(WK.payloadFor(sub, "2026-11-16", 2)); assert.equal(p2.tag, "dance-log"); assert.ok(WK.LOG_LINES.some(l => l[0] === p2.title));
  assert.equal(WK.quietKey(sub, "2026-11-16", 2), "logged:" + base.familyId + ":2026-11-16"); assert.equal(WK.quietKey(sub, "2026-11-16", 1), "done:" + base.familyId + ":2026-11-16");
  assert.equal(WK.secondSlotFor("memory", sub), true, "the log reminder goes out on class days too"); assert.equal(WK.secondSlotFor("memory", {}), false);
  const mon = new Date("2026-11-17T03:50:00Z"); assert.deepEqual(WK.dueSlot({ ...sub, lastSent: "2026-11-16" }, mon), { slot: 2, date: "2026-11-16" }, "7:50 pm Monday in Seattle: the log reminder");
  assert.equal(WK.validateSubscribe({ ...body, h: 16, m: 30, msgs: { "2026-11-16": ["x".repeat(200), "y".repeat(400)], bad: ["a", "b"] } }).sub.msgs["2026-11-16"][1].length, WK.MSG_BODY, "long words are cut, bad dates dropped");
  assert.match(src("worker/src/remind.js"), /\(body \|\| \{\}\)\.what === "log" \? loggedKey\(familyId, date\) : doneKey\(familyId, date\)/); assert.match(src("worker/src/remind.js"), /quietKey\(sub, date, slot\)/);
  for (const f of ["js/studiolog.js", "js/goalpage.js", "js/player.js"]) assert.match(src(f), /pingLogged\(\)/, f + " tells the worker she logged");
  assert.match(src("js/views/home.js"), /💬 Dancer's tip<\/span>\$\{esc\(tipFor\(today\)\)\}/); assert.match(src("sw.js"), /"\.\/js\/wisdom\.js"/);
  assert.match(H.sessionLink({ kind: "memory", mins: 16, total: 5 }), /📋 Today's short session · 16 min ›/, "a class day offers its short session"); assert.equal(H.sessionLink({ kind: "show", mins: 16, total: 5 }), "");
  assert.doesNotMatch(src("tools/print/Sofia-Backstage-Pass.html"), /No dancing tonight|Hip Hop · Ballroom/); assert.doesNotMatch(src("js/pmode.js") + src("js/costume.js") + src("data/events.json"), /Nothing to practise|Skirt colour|Trim colour|pyjamas/);
});

// 1.79.0: the audit's fixes, and 🌟 Look how far I've come with its 🖨️ Print button.
test("1.79.0: audit fixes and the progress page", async () => {
  const D = "2026-11-14", C = await import("../js/corrections.js"), R = await import("../js/remind.js"), PL = await import("../js/plan.js"), P = await import("../js/progress.js");
  // every open note can be reached; Megan's notes count as a teacher's; a note with no teacher is "your teacher"
  const six = Array.from({ length: 6 }, (_, i) => ({ id: "n" + i, text: "t" + i, date: D }));
  assert.equal((L.notesCardHtml(six, { today: D, all: true }).match(/tn-row/g) || []).length, 6); assert.match(L.notesCardHtml(six, { today: D, all: true }), /Show fewer/);
  const nn = C.newTeacherNotes({ a: { id: "a", text: "Frame up", source: "Megan LaFleur", date: D, status: "working", danceId: "class:Ballroom" }, b: { id: "b", text: "x", source: "me", date: D, status: "working", danceId: "solo" } }, D);
  assert.deepEqual(nn.map(n => n.id), ["a"], "Megan is a teacher, 'me' is not"); assert.equal(PL.fixWho("class"), "Your teacher");
  // a typed note is saved by ✓ Done; the sheet starts clean; nothing is written before the day's record has arrived
  const sl = src("js/studiolog.js"); assert.match(sl, /onclick="slDone\(\)">✓ Done/); assert.match(sl, /clsSel = ""; about = ""; tag = "";\n/); assert.match(sl, /if \(!loaded\(\)\) return toast/); assert.match(sl, /hasLog\(studioRec\(S\.practice, date\)\)\) try \{ pingLogged\(\)/);
  // the log ping has its own route (an old worker answers 404 and keeps dance time ringing); the new worker takes both
  assert.match(src("js/remind.js"), /"\/remind\/logged"/); assert.match(src("worker/src/remind.js"), /path === "\/remind\/done" \|\| path === "\/remind\/logged"/);
  // competition, convention and showcase days are quiet; a school break is not a show
  const ev = [{ start: "2027-01-22", end: "2027-01-24", type: "Convention + Competition" }, { start: "2027-02-15", end: "2027-02-21", type: "School break" }, { start: "2026-11-25", end: "2026-11-29", kind: "closed" }];
  assert.equal(R.awayDay("2027-01-23", ev), true); assert.equal(R.awayDay("2027-02-16", ev), false); assert.equal(R.awayDay("2026-11-26", ev), false);
  assert.equal(R.dailyKind("2027-01-23", () => "home", (d) => R.awayDay(d, ev)), "off"); assert.equal(R.dailyKind("2027-01-25", () => "home", (d) => R.awayDay(d, ev)), "home");
  // an apostrophe in a trick's name; a double tap on Save; the history lists home practice only
  assert.match(src("js/goalpage.js"), /const quote = \(n\) => esc\(String\(n\)\.replace/); assert.match(src("js/goals.js"), /if \(saving\) return;/); assert.match(src("js/views/practice.js"), /filter\(\(\[,r\]\)=>r&&\(\(r\.done\|\|\[\]\)\.length/);
  // the progress page
  const practice = { "2026-11-02": { runs: [{ danceId: "solo" }], done: [] }, "2026-11-09": { runs: [], done: [], studio: { dances: ["trio"], skills: [], classes: [] } }, "2026-11-10": { runs: [], done: [], studio: { skip: true } }, [D]: { runs: [], done: [], skills: ["s-cartwheel"] } };
  assert.equal(P.activeDay(practice["2026-11-10"]), false, "a 🚫 is not a day danced"); assert.equal(P.activeDay(practice["2026-11-09"]), true);
  const rows = [{ id: "s-cartwheel", n: "Cartwheel", ic: "🌸", how: "Working on it", shots: [{ url: "a.jpg", date: "2026-10-01" }, { url: "b.jpg", date: "2026-11-08" }] }, { id: "x", n: "Hannah's <turn>", ic: "⭐", how: "", shots: [] }];
  const pd = P.progressData({ practice, list: [{ id: "solo", name: "Solo · Song" }, { id: "trio", name: "Trio · Song" }], rows }, D);
  assert.equal(pd.days.length, 28); assert.equal(pd.days[0].d, "2026-10-19"); assert.equal(pd.activeDays, 3); assert.equal(pd.since, "2026-11-02"); assert.equal(pd.days.filter(x => x.future).length, 1, "Sunday is still to come");
  assert.equal(pd.goals[0].stones, 1); assert.equal(pd.goals[0].first.url, "a.jpg"); assert.equal(pd.goals[0].last.url, "b.jpg"); assert.equal(pd.goals[1].first, null);
  const h = P.progressHtml(pd); assert.match(h, /🌟 Look how far I've come/); assert.match(h, /I danced on <b>3 days<\/b>/); assert.match(h, /Start · Oct 1/); assert.match(h, /Now · Nov 8/); assert.match(h, /Hannah's &lt;turn&gt;/); assert.match(h, /What I'm proud of/);
  assert.equal((h.match(/<i class="on/g) || []).length, 3); assert.match(P.progressHtml(P.progressData({}, D)), /The first one is waiting/);
  assert.match(src("js/working.js"), /onclick="openProgress\(\)">🌟 Look how far I've come · 🖨️/); assert.match(src("js/progress.js"), /onclick="pgPrint\(\)">🖨️ Print/); assert.match(src("sw.js"), /"\.\/js\/progress\.js"/); assert.match(src("css/app.css"), /body\.print-sheet>\*:not\(\.pg-sheet\)\{display:none!important\}/);
});

// 1.80.0: the rest of the browser audit.
test("1.80.0: part names cut on a word, 'you' not 'she', friendly dates, a counter and a confirm", async () => {
  const P = await import("../js/player.js"), R = await import("../js/ready.js");
  assert.equal(P.shortLabel("donut roll on the "), "donut roll"); assert.equal(P.shortLabel("kneeling arch + leg + "), "kneeling arch + leg"); assert.equal(P.shortLabel(") → rolls"), "rolls"); assert.equal(P.shortLabel("final push to the end of it"), "final push to the end"); assert.equal(P.shortLabel("floor ending — hold until the music is gone"), "floor ending — hold");
  const lines = Object.values(R.BAR_LINES({ perform: { window: 14, of: 3 } })).join(" "); assert.doesNotMatch(lines, /\bshe\b|\bher\b/); assert.match(lines, /when you get it right twice/);
  assert.doesNotMatch(src("js/coach.js"), /behind her\)|only looks at Sofia/);
  const g = src("js/goals.js"); assert.match(g, /Before and now: slide/); assert.match(g, /esc\(nice\(c\.date\)\)/); assert.doesNotMatch(g, /First vs latest|>Timeline</);
  const sl = src("js/studiolog.js"); assert.match(sl, /oninput="slLeft\(this\)"/); assert.match(sl, /confirm\("Delete this note\?"\)/); assert.match(src("js/remind.js"), /No reminder once you've danced\./); assert.match(src("js/views/home.js"), /" · 5 steps"/);
  assert.match(src("css/app.css"), /@media \(max-height:620px\)\{ body\.pg-home header\.hero/);
});

// 1.81.0: the frame picker in Cue check.
test("1.81.0: scrub, step and choose a cue's photo", async () => {
  const K = await import("../js/cuecheck.js");
  assert.equal(K.scrubTime(10, 0.25, 124), 10.25); assert.equal(K.scrubTime(0.1, -1, 124), 0); assert.equal(K.scrubTime(123.99, 1, 124), 123.95, "never past the end"); assert.equal(K.scrubTime(5, K.FRAME, 0), 5.03);
  const s = src("js/cuecheck.js"); assert.match(s, /data-ck-scrub min="0"/); assert.match(s, /oninput="ckGrabTo\(this\.value\)"/); assert.match(s, /ckGrabHome\(\)">↩ Cue time/); assert.match(s, /onclick="ckGrabSave\(\)">Use this photo/);
  assert.match(s, /if \(drawing\) \{ again = true; return; \}/, "one seek at a time"); assert.match(s, /ckGrabStep: grabStep, ckGrabTo: grabTo, ckGrabHome: grabHome/);
});

// 1.82.0: 📍 Where I stand on a group dance's page.
test("1.82.0: the jazz group's spots show on its page", async () => {
  const W = await import("../js/working.js"), jz = json("dances").find(d => d.id === "pitch-jazz");
  assert.equal(jz.spots.length, 9); assert.equal(jz.spots[0].t, "0:00"); assert.ok(jz.spots.filter(s => s.star).length === 3);
  const h = W.spotsHtml(jz); assert.match(h, /<summary>📍 Where I stand<\/summary>/); assert.match(h, /<li class="star"><b>1:10<\/b><span>⭐ Back row, CENTER/); assert.match(h, /Dance bigger/); assert.match(h, /From the run-through video/);
  assert.equal(W.spotsHtml({ id: "x" }), ""); assert.match(W.spotsHtml({ spots: [{ t: "0:01", w: "<b>x</b>" }] }), /&lt;b&gt;x/);
  assert.match(src("js/views/dances.js"), /\$\{spotsHtml\(d\)\}/);
});

// 1.90.0: the team hair and makeup look.
test("1.90.0: every competition dance and the comp packing list carry the team look", () => {
  const D = json("dances"), P = json("packs");
  for (const id of ["solo", "trio"]) { const h = D.find(d => d.id === id).hair; assert.match(h, /center part, low ponytail/, id); assert.match(h, /MAKI YIKA, "party go"/, id); assert.match(h, /Routine Details spreadsheet/, id); }
  assert.match(D.find(d => d.id === "solo").hair, /^Per Hannah\. /); // 1.93.0: the PITCH groups follow the Costume Guide instead (their own test)
  assert.ok(P.comp.items.some(i => /wax stick/.test(i) && /hair ties matching/.test(i))); assert.ok(P.comp.items.some(i => /Backup costume: black leggings \+ black crop top/.test(i)));
});

// 1.91.0: Sofia misses the Jan 3 team rehearsal.
test("1.91.0: the Jan 3 team rehearsal is a not-attending note, not a studio day", async () => {
  const e = json("events").find(x => x.id === "team-reconvene-0103");
  assert.equal(e.kind, "hold"); assert.match(e.name, /^Not attending: /); assert.match(e.notes, /private time to rehearse before the showcase/);
  const St = await import("../js/store.js"); assert.equal(St.isStudioDate(e), false); assert.equal(St.isCalendarOnly(e), true);
});

// 1.92.0: the Dec 28 back-to-back privates.
test("1.92.0: the Dec 28 solo and trio privates are studio dates", async () => {
  const E = json("events"), solo = E.find(x => x.id === "solo-rehearsal-1228"), trio = E.find(x => x.id === "trio-private-1228");
  assert.deepEqual([solo.start, solo.time, trio.start, trio.time], ["2026-12-28", "2:00–2:30", "2026-12-28", "2:30–3:00"]);
  const St = await import("../js/store.js"), Sd = await import("../js/studio.js");
  assert.ok(St.isStudioDate(solo) && St.isStudioDate(trio)); assert.equal(Sd.routineOf(solo), "solo"); assert.equal(Sd.routineOf(trio), "trio");
});

// 1.93.0: PITCH hair from the Costume Guide, and the showcase days from La's Dec 12 email.
test("1.93.0: PITCH high ponytails (pink scrunchie for jazz), barefoot; showcase Jan 8–9 + dress rehearsal Jan 10", () => {
  const D = json("dances"), P = json("packs"), wf = json("events").find(e => e.id === "wf");
  const jz = D.find(d => d.id === "pitch-jazz"), ct = D.find(d => d.id === "pitch-contemp");
  assert.match(jz.hair, /HIGH ponytail with a PINK SCRUNCHIE/); assert.match(ct.hair, /HIGH ponytail/); assert.doesNotMatch(jz.hair + ct.hair, /low ponytail/);
  for (const d of [jz, ct]) { assert.match(d.hair, /MAKI YIKA, "party go"/); assert.match(d.shoes, /^Bare feet/); }
  assert.ok(P.comp.items.some(i => /Pink scrunchie/.test(i)));
  assert.equal(wf.start, "2027-01-09"); assert.match(wf.notes, /4:20–4:30 PM/); assert.match(wf.notes, /4:50–5:00 PM/); assert.match(wf.notes, /3:50 PM/); assert.match(wf.charge, /\$75 .*Jan 2, 2027/);
});

// 1.94.0: the showcase practice videos.
test("1.94.0: the jazz and acro class dances link their routine videos in Memorize it", async () => {
  const D = json("dances"), { videoLinks } = await import("../js/memo.js");
  for (const id of ["wf-jazz", "wf-acro"]) { const v = videoLinks(D.find(d => d.id === id)); assert.equal(v.length, 2, id); assert.match(v[0].url, /^https:\/\/drive\.google\.com\/file\/d\//); assert.match(v[1].url, /drive\/folders\/19RG7Lkft7Oohkv_sx6OoAxIVGwJsf6mT/); }
});

// 1.95.0: Show 6 and Show 7 (the studio's Informal Showcase line-up and its Sammamish quick reference guide, read Jan 1).
test("1.95.0: her two shows are Sat Jan 9: Show 6 at 4:30 PM and Show 7 at 6:00 PM, on the event, the class dances and show day", async () => {
  const D = json("dances"), wf = json("events").find(e => e.id === "wf"), plan = json("plan15");
  assert.equal(wf.start, "2027-01-09"); assert.equal(wf.end, "2027-01-10"); assert.equal(plan.showDay, "2027-01-09");
  assert.match(wf.type, /Sat Jan 9: Show 6 at 4:30 PM and Show 7 at 6:00 PM/);
  assert.match(wf.times, /Show 6: be there 4:00 PM, the show starts 4:30 PM/); assert.match(wf.times, /Show 7: be there 5:30 PM, the show starts 6:00 PM/); assert.match(wf.times, /Sun Jan 10 \(PITCH dress rehearsal\): be there 3:50 PM/);
  assert.match(wf.dances, /Show 6: Acro and Ballet III class dances/); assert.match(wf.dances, /Show 7: Contemporary III, Jazz Tech III and Ballroom class dances/);
  assert.match(wf.notes, /TICKETS: PURCHASED for Show 6 and for Show 7/); assert.match(wf.notes, /in no Friday show/); // 1.97.0: bought Jan 1
  const show = { "wf-acro": [6, "1st"], "wf-ballet": [6, "6th"], "wf-contemp": [7, "4th"], "wf-jazz": [7, "8th"], "wf-ballroom": [7, "12th"] };
  for (const [id, [n, pos]] of Object.entries(show)) { const d = D.find(x => x.id === id); assert.match(d.notes, new RegExp(`^Show ${n} · Sat Jan 9 · starts ${n === 6 ? "4:30 PM, be there 4:00 PM" : "6:00 PM, be there 5:30 PM"} · ${pos} dance in the show`), id); }
  assert.equal(D.find(x => x.id === "wf-hiphop").deleted, true, "1.96.0: the Hip Hop II card is removed"); assert.doesNotMatch(wf.dances + wf.times, /hip hop/i);
  // The kid's Events card shows when to be there; the class dances' clothes still fold in (the word "class" in `dances`).
  const KE = await import("../js/kidevents.js"); const row = KE.kidEventRow(wf, "2027-01-02", {}, D);
  assert.match(row, /⏰ When to be there/); assert.match(row, /Show 6: be there 4:00 PM/); assert.match(row, /kev-wear/); assert.doesNotMatch(row, /tickets/i, "ticket talk stays on Grown-ups");
  // Show day follows: Sat Jan 9 is the show, Fri Jan 8 the night before, Fri Jan 8 is no longer a show day.
  const S15 = await import("../js/season15.js");
  assert.equal(S15.sessionRules("2027-01-09", plan).show, true); assert.equal(S15.sessionRules("2027-01-08", plan).show, false); assert.equal(S15.sessionRules("2027-01-08", plan).nightBefore, true);
});

// 1.96.0: the Hip Hop II class dance card is removed.
test("1.96.0: the Hip Hop II card is gone from the app, even when the family space holds an edited copy; the other five class dances stay", async () => {
  const D = json("dances"), ST = await import("../js/store.js"), KE = await import("../js/kidevents.js"), V = await import("../js/views/dances.js");
  const hh = D.find(d => d.id === "wf-hiphop"); assert.equal(hh.deleted, true);
  const keep = ST.S.dances; try {
    ST.S.dances = {}; const ids = ST.dances().map(d => d.id); assert.ok(!ids.includes("wf-hiphop"));
    assert.deepEqual(V.danceGroups(ST.dances()).cls.map(d => d.id), ["wf-ballet", "wf-acro", "wf-jazz", "wf-ballroom", "wf-contemp"]);
    assert.deepEqual(V.danceGroups(ST.dances()).comp.map(d => d.id), ["solo", "trio", "pitch-jazz", "pitch-contemp"]);
    ST.S.dances = { "wf-hiphop": { id: "wf-hiphop", name: "Winter Formal · Hip Hop II class dance", shoes: "Sneakers" } }; // an edit saved before the removal
    assert.ok(!ST.dances().some(d => d.id === "wf-hiphop"), "a saved copy does not bring it back");
    const wf = json("events").find(e => e.id === "wf"); assert.doesNotMatch(KE.wearHtml(KE.wearRows(ST.dances(), wf)), /Hip Hop/, "not in what to wear either");
  } finally { ST.S.dances = keep; }
});

// 1.97.0: the showcase tickets are purchased.
test("1.97.0: the tickets for Show 6 and Show 7 are marked purchased on Grown-ups → Events; her Events card still has no ticket talk", async () => {
  const wf = json("events").find(e => e.id === "wf");
  assert.match(wf.notes, /^UPDATE from the studio website/); assert.match(wf.notes, /TICKETS: PURCHASED for Show 6 and for Show 7 \(Jenya, Jan 1\)/);
  assert.doesNotMatch(wf.notes, /TICKETS: the family needs tickets/);
  assert.match(wf.cost, /tickets \$10 each: purchased Jan 1 for Show 6 and Show 7/);
  const KE = await import("../js/kidevents.js"); assert.doesNotMatch(KE.kidEventRow(wf, "2027-01-02", {}, json("dances")), /ticket|purchased/i);
});
