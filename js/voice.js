// Voice lines in fights: which events make whom speak, and which line. The lines are FG.VOICE_LINES (data/voice-lines.js, made
// from docs/VOICE_LINES.md); the bubble itself is FG.speak (js/battle-cards.js). No DOM here, so the rules are testable in Node.
//
// FG.Voice.tracker() keeps what the rules need between events (HP before a hit, who last hit an enemy, [Flourish] so far).
// tracker.see(ev, units, next) returns the lines to show for this event: [{ id, moment, text, priority }]
//   units  { id: unit } as the board knows them;   next  the events after this one (to find the target of an ultimate)
// A moment with no written lines for that character returns nothing. Frequent moments only speak `CHANCE` of the time.
// FG.Voice.gate() decides what actually shows: ONE bubble on screen at a time (see below).
FG.Voice = (() => {
  // the share of times a moment speaks (moments not listed always speak when they happen). Lower = rarer: the moments
  // that happen many times a fight (dodges, follow-ups, rats bursting) are the lowest.
  const CHANCE = { skill: 0.25, hit: 0.3, dodge: 0.25, allyDodge: 0.2, counter: 0.3, followUp: 0.2, wardFlares: 0.3, ratsBurst: 0.15,
    implant: 0.35, batonPass: 0.4, kill: 0.6 };
  const PRIORITY = new Set(["ultimate", "down", "victory", "kill", "jackpot", "tailwind", "soulRend", "fullPyre", "fullFlourish", "lowHp", "allyDown"]);
  // a character's passive acting (no other way to tell them apart in the events): the moment it speaks
  const PASSIVE_MOMENT = { Knotanother: "counter", DRLa: "followUp", Soloko: "jackpot", Saffra: "wardFlares", Erlyn: "tailwind" };

  const linesOf = (name, moment) => ((FG.VOICE_LINES || {})[name] || {})[moment] || [];
  const has = (name, moment) => linesOf(name, moment).length > 0;
  const fill = (text, vars) => text.replace(/\{(enemy|ally)\}/g, (m, k) => vars[k] || (k === "enemy" ? "you" : "friend"));

  const tracker = (rng = Math.random) => {
    const hp = {}, lastBy = {}, charge = {};
    let lastLine = {};   // name/moment -> last line used (no immediate repeats)
    const pick = (name, moment, vars) => {
      const pool = linesOf(name, moment);
      if (!pool.length) return null;
      const key = `${name}/${moment}`;
      let options = pool.length > 1 ? pool.filter(l => l !== lastLine[key]) : pool;
      const line = options[Math.floor(rng() * options.length)];
      lastLine[key] = line;
      return fill(line, vars);
    };
    const allies = units => Object.values(units).filter(u => u.side === "ally" && !u.isSummon);
    const named = (units, name) => allies(units).find(u => u.name === name && u.alive !== false);
    const say = (out, unit, moment, vars = {}) => {
      if (!unit || !has(unit.name, moment)) return;
      if (CHANCE[moment] !== undefined && rng() >= CHANCE[moment]) return;
      const text = pick(unit.name, moment, vars);
      if (text) out.push({ id: unit.id, moment, text, priority: PRIORITY.has(moment) });
    };
    const firstEnemyHit = (units, next) => {   // the enemy the coming action hits first (until the next action)
      for (const e of next || []) {
        if (e.type === "act") break;
        if (e.type === "damage" && units[e.targetId] && units[e.targetId].side === "enemy") return units[e.targetId];
      }
      return null;
    };

    const see = (ev, units, next) => {
      const out = [], u = units[ev.targetId], caster = units[ev.casterId];
      if (ev.type === "act" && caster && caster.side === "ally") {
        const foe = firstEnemyHit(units, next), vars = { enemy: foe && foe.name };
        if (ev.passive) { if (PASSIVE_MOMENT[caster.name]) say(out, caster, PASSIVE_MOMENT[caster.name], vars); }
        else if (ev.ult) say(out, caster, "ultimate", vars);
        else if (caster.name === "Godking" && ev.name === "Soul Rend" && (ev.stacks || 0) >= 5 && has("Godking", "soulRend")) say(out, caster, "soulRend", vars);
        else if (ev.skill) say(out, caster, "skill", vars);
      } else if (ev.type === "damage" && u) {
        const before = hp[u.id] ?? (ev.hpAfter + ev.amount);
        hp[u.id] = ev.hpAfter;
        if (u.side === "enemy" && ev.by) lastBy[u.id] = ev.by;
        if (u.side === "ally" && !u.isSummon && ev.amount > 0 && ev.hpAfter > 0) {
          const attacker = units[ev.by], line = u.maxHp * 0.3;
          if (before >= line && ev.hpAfter < line) say(out, u, "lowHp", { enemy: attacker && attacker.name });
          else if (ev.amount >= u.maxHp * 0.15) say(out, u, "hit", { enemy: attacker && attacker.name });
        }
      } else if ((ev.type === "heal" || ev.type === "hpCost") && u) {
        hp[u.id] = ev.hpAfter;
      } else if (ev.type === "down" && u) {
        if (u.side === "enemy") {
          const killer = units[lastBy[u.id]];
          if (killer && killer.side === "ally") say(out, killer, "kill", { enemy: u.name });
        } else if (!u.isSummon) {
          say(out, u, "down");
          const others = allies(units).filter(a => a !== u && a.alive !== false && has(a.name, "allyDown"));
          if (others.length) say(out, others[Math.floor(rng() * others.length)], "allyDown", { ally: u.name });
        }
      } else if (ev.type === "dodge" && u) {
        const polar = named(units, "Polar");
        if (u.name === "Polar") say(out, u, "dodge", { enemy: units[ev.attackerId] && units[ev.attackerId].name });
        else if (polar) say(out, polar, "allyDodge", { ally: u.name, enemy: units[ev.attackerId] && units[ev.attackerId].name });
      } else if (ev.type === "charge" && u && !ev.silent) {
        const was = charge[u.id] ?? 0;
        charge[u.id] = ev.count;
        if (ev.name === "Flourish" && ev.count >= ev.max && was < ev.max) say(out, u, "fullFlourish");
      } else if (ev.type === "pyreFull" && u) {
        say(out, u, "fullPyre");
      } else if (ev.type === "effect" && ev.kind === "gain" && u) {
        if (/ Weakness$/.test(ev.name || "") && u.side === "enemy") say(out, named(units, "Mlem"), "implant", { enemy: u.name });
        else if (ev.label === "Acts next!") say(out, named(units, "Oarebt"), "batonPass", { ally: u.name });
      } else if (ev.type === "fx" && ev.style === "ratExplosion") {
        const foe = units[ev.primaryId];
        say(out, named(units, "Jello"), "ratsBurst", { enemy: foe && foe.name });
      } else if (ev.type === "end" && ev.result === "won") {
        const alive = allies(units).filter(a => a.alive !== false && has(a.name, "victory"));
        if (alive.length) say(out, alive[Math.floor(rng() * alive.length)], "victory");
      }
      return out;
    };
    // the fight begins: one of the team says their `start` line
    const start = units => {
      const pool = allies(units).filter(a => has(a.name, "start"));
      if (!pool.length) return [];
      const a = pool[Math.floor(rng() * pool.length)], text = pick(a.name, "start", {});
      return text ? [{ id: a.id, moment: "start", text, priority: true }] : [];
    };
    return { see, start };
  };

  // ONE bubble on screen at a time, whoever speaks:
  //  - while a bubble shows, a minor line (skill, hit, dodge...) is dropped; an important one (PRIORITY: ultimate, kill, down...)
  //    waits for it to end (only the latest one waits, and only for MAX_WAIT ms, so it never comes late)
  //  - minor lines also keep MINOR_GAP ms apart, so they stay a treat
  // offer(list, now, msOf) -> the line to show now (or null); after(now) -> a waiting line that can show now (or null).
  const MINOR_GAP = 4000, MAX_WAIT = 2500, PAUSE = 250;
  const gate = () => {
    let until = 0, lastMinor = -1e9, waiting = null;
    const show = (v, now, msOf) => { until = now + msOf(v) + PAUSE; if (!v.priority) lastMinor = now; return v; };
    const offer = (list, now, msOf) => {
      const v = list.slice().sort((a, b) => b.priority - a.priority)[0];   // one per event: an important line first
      if (!v) return null;
      if (now < until) { if (v.priority) waiting = { v, at: now, msOf }; return null; }
      if (!v.priority && now - lastMinor < MINOR_GAP) return null;
      return show(v, now, msOf);
    };
    const after = now => {
      if (!waiting || now < until) return null;
      const w = waiting; waiting = null;
      return now - w.at <= MAX_WAIT ? show(w.v, now, w.msOf) : null;
    };
    return { offer, after, until: () => until };
  };
  return { tracker, linesOf, gate, CHANCE };
})();
