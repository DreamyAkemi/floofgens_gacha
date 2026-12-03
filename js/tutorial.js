// Tutorials screen: a list of boxed topics on the left, the lesson on the right.
// Numbers come from FG.BATTLE so the lessons never drift from the real rules.
FG.tutorialTopic = "battle";

(() => {

const T = {
  pips: (full, total = FG.BATTLE.maxSp) => `<span class="t-pips">${Array.from({ length: total }, (_, i) =>
    `<img src="${FG.asset(i < full ? FG.UI_ASSETS.skillPoint : FG.UI_ASSETS.skillPointEmpty)}" alt="">`).join("")}</span>`,
  el: name => `<span class="el-badge" title="${name}">${FG.elementIcon(name)}</span>`,
  fig: (src, caption) => `<figure class="t-fig"><img src="assets/tutorial/${src}.webp" alt=""><figcaption>${caption}</figcaption></figure>`,
  box: (title, html) => `<div class="t-note"><b>${title}</b>${html}</div>`,
  unit: (label, cls = "") => `<span class="t-unit ${cls}">${label}</span>`,
  good: s => `<b class="bf-good">${s}</b>`,
  bad: s => `<b class="bf-bad">${s}</b>`,
};

const B = () => FG.BATTLE;

FG.TUTORIALS = [
  { id: "battle", title: "How a Battle Works", sub: "Goal, waves and controls", icon: "⚔",
    body: () => `
      <p>You lead a party of <b>3 characters</b> against waves of enemies. Defeat every enemy in every wave to win. If all three of your characters fall, you lose, and there is no healing between waves, so protect your health.</p>
      ${T.fig("board", "The board: enemies on top, your party below, your abilities and the turn order at the bottom.")}
      <h4>Taking your turn</h4>
      <ul>
        <li>The character whose turn it is glows, and their abilities appear at the bottom. Click one (or press <b>1</b>–<b>4</b>), then click the target.</li>
        <li><b>Right-click</b> any ability, enemy move or character to read exactly what it does. In this game the text is the rule: read it.</li>
        <li>The <b>Fast</b> button speeds up animations. <b>Leave battle</b> takes you back to team select.</li>
      </ul>` },

  { id: "turns", title: "Turn Order", sub: "Speed decides who acts", icon: "»",
    body: () => `
      <p>There is no fixed round. Every unit has a <b>SPD</b> stat: the higher it is, the sooner they act again, so fast units can act several times before a slow one acts once.</p>
      ${T.fig("turnbar", "The bar at the bottom shows who acts next (left is now). Enemies are lettered A, B, C to match their cards. The number is the action counter.")}
      <ul>
        <li>SPD buffs and debuffs change the order immediately, and the bar updates.</li>
        <li>Each enemy card shows its <b>next move and its target</b> above it, so you can plan around it.</li>
      </ul>` },

  { id: "sp", title: "Skill Points", sub: "The fuel for skills", icon: "◆",
    body: () => `
      <p>Skills cost <b>Skill Points (SP)</b>. Your whole party shares one pool of up to <b>${B().maxSp}</b>.</p>
      <div class="t-row">${T.pips(B().startSp)} <span>You start a battle with ${B().startSp}.</span></div>
      <ul>
        <li><b>+${B().spOnTurnStart} SP</b> at the start of every one of your characters' turns.</li>
        <li><b>+1 SP</b> when a character uses their <b>Basic</b> attack.</li>
        <li>Skills <b>spend</b> SP: it is shown on the ability (for example <b>-1 SP</b> or <b>-2 SP</b>).</li>
        <li>Enemy turns give no SP, and the pool never goes above ${B().maxSp}.</li>
      </ul>
      ${T.fig("abilities", "Basic attacks show <b>+1 SP</b>, skills show their cost, the ultimate shows its energy.")}
      ${T.box("Tip", "A 1 SP skill pays for itself each turn, but 2 SP skills need a Basic attack now and then. Do not let SP sit at the cap: any SP you would gain while full is wasted.")}` },

  { id: "energy", title: "Energy & Ultimates", sub: "Your strongest move", icon: "★",
    body: () => `
      <p>Every character has an <b>energy</b> gauge (the ring on their card). When it is full, their <b>Ultimate</b> lights up. Ultimates are the biggest things a character can do, and they cost no SP.</p>
      <h4>Gaining energy</h4>
      <ul>
        <li>Basic attack: <b>+${B().energyBasic}</b></li>
        <li>Skill: <b>+${B().energySkill[1]}</b> / <b>+${B().energySkill[2]}</b> / <b>+${B().energySkill[3]}</b> for a 1 / 2 / 3 SP skill</li>
        <li>Taking damage: <b>+${B().energyOnHit}</b></li>
        <li>Some passives give extra energy (for example a counter or a detonation).</li>
      </ul>
      ${T.fig("allies", "The ring in the corner of each card is the energy gauge. It turns bright when the ultimate is ready.")}
      <p>Each ultimate has its own energy cost: stronger ones need a bigger bar. Using an ultimate empties the gauge and gives no energy.</p>` },

  { id: "elements", title: "Elements & Weakness", sub: "Hit where it hurts", icon: "✦",
    body: () => `
      <p>Attacks have an element, shown by the icon on the ability.</p>
      <div class="t-els">${Object.keys(FG.ELEMENTS).map(e => `<span>${T.el(e)}${e}</span>`).join("")}<span>${`<span class="el-badge" title="Neutral">${`<img class="element-icon" src="${FG.ELEMENT_NONE.icon}" alt="Neutral">`}</span>`}Neutral</span></div>
      <ul>
        <li>Every enemy has <b>1 to 3 weaknesses</b>, shown under its card. Hitting one deals <b>x${B().weaknessEnemy}</b> damage and says <i>weakness!</i> in the log.</li>
        <li>Your characters have a weakness too: enemy attacks of that element deal <b>x${B().weaknessAlly}</b> to them.</li>
        <li><b>Neutral</b> attacks are never weak, but never resisted either.</li>
        <li><b>Cosmic</b> counts as hitting a Light <i>or</i> Dark weakness (one is enough, it never stacks).</li>
        <li>Some abilities can <b>implant</b> a new weakness on an enemy, so the whole team can exploit it.</li>
      </ul>
      ${T.fig("enemies", "The icons under each enemy are its weaknesses. Above each card: its next move and who it will hit.")}` },

  { id: "damage", title: "Damage", sub: "Physical, magic and defense", icon: "✸",
    body: () => `
      <p>Every attack is <b>Physical</b> (uses the attacker's ATK, resisted by DEF) or <b>Magic</b> (uses MATK, resisted by MDEF). Ability text always shows the numbers:</p>
      ${T.box("Reading ability text", "<i>Deals (50% MATK, Single) Light Magic damage…</i><br>= 50% of the caster's MATK, hitting one target, as Light element, Magic type.")}
      <ul>
        <li>The more DEF/MDEF a target has, the less damage it takes.</li>
        <li><b>Basic attacks</b> hit lightly, <b>skills</b> hit moderately, <b>ultimates</b> hit the hardest.</li>
        <li>Enemies have a lot more health than your characters, so battles are a marathon of good turns, not one big hit.</li>
        <li>Buffs and debuffs add up inside their own group (stats, damage dealt, damage taken) and the groups multiply with each other.</li>
      </ul>` },

  { id: "targets", title: "Targets & Area Attacks", sub: "Single, Blast, Split, Full", icon: "◎",
    body: () => `
      <p>The text in brackets tells you the shape of an attack:</p>
      <div class="t-aoe">
        <div><div class="t-line">${T.unit("", "")}${T.unit("100%", "hit")}${T.unit("", "")}</div><b>Single</b><span>Only the target you pick.</span></div>
        <div><div class="t-line">${T.unit("50%", "half")}${T.unit("100%", "hit")}${T.unit("50%", "half")}</div><b>Blast</b><span>Full damage to the target, ${Math.round(B().blastAdjacent * 100)}% to the targets next to it. Effects land on everything it hits.</span></div>
        <div><div class="t-line">${T.unit("÷", "split")}${T.unit("÷", "split")}${T.unit("÷", "split")}</div><b>Split</b><span>One amount of damage shared evenly between all enemy targets.</span></div>
        <div><div class="t-line">${T.unit("100%", "hit")}${T.unit("100%", "hit")}${T.unit("100%", "hit")}</div><b>Full</b><span>Everyone takes the full hit. Rare, and usually an ultimate.</span></div>
      </div>
      <p>Enemies use the same shapes on your party, so a Full attack on you is a real threat.</p>` },

  { id: "buffs", title: "Buffs & Debuffs", sub: "Colors, turns and stacks", icon: "▲",
    body: () => `
      <p>Abilities can leave effects on units. They show as small badges on the card, and right-clicking a unit lists them.</p>
      <ul>
        <li>${T.good("Buffs")} are green in ability text, ${T.bad("debuffs")} are red.</li>
        <li><b>Durations</b> are in turns, written like <b>2T</b>. An effect counts down on its owner's own turns, so a 2T buff on yourself lasts through your next turn.</li>
        <li>A unit can carry at most <b>${B().maxBuffs} buffs</b> and <b>${B().maxDebuffs} debuffs</b>. A new one pushes out the oldest of its kind.</li>
        <li>The same effect never doubles up, re-applying it just refreshes its duration.</li>
        <li>Effects written in <b>[Brackets]</b>, like ${T.good("[Braced]")}, are special: the ability text lists their exact rules on a line below.</li>
      </ul>
      <h4>Stacks</h4>
      <p>Some debuffs build up as <b>stacks</b> (for example ${T.bad("[Rats]")}, shown as a counter like <b>x3</b>). They do not run out with time, they take a debuff slot, and another effect usually sets them off for damage.</p>
      <h4>Shields</h4>
      <p>A shield is a blue bar on top of health. Damage hits the shield first.</p>` },

  { id: "cover", title: "Enemy Moves & Cover", sub: "Reading the enemy", icon: "◈",
    body: () => `
      <p>Enemies show their next move and its target <b>before</b> they act. Use that information.</p>
      <ul>
        <li><b>Single-target</b> moves hit one of your characters: someone weak to that element is more likely to be picked.</li>
        <li><b>Area</b> moves hit several or all of you. Nothing redirects them.</li>
        <li><b>Taunt</b> forces single-target attacks onto the taunting character.</li>
        <li><b>Cover</b> sends single-target attacks aimed at a covered ally to the one covering them. Only single-target attacks are redirected.</li>
        <li>Bosses have patterns. Some moves are warnings (a charging boss usually hits hard next). Right-click the boss's moves to read them.</li>
      </ul>
      ${T.box("Tip", "The intent line above an enemy updates if you cover someone or an enemy dies. Check it again before you commit.")}` },

  { id: "roles", title: "Roles", sub: "What each character does", icon: "☗",
    body: () => `
      <p>Each character has a role. It sets their basic stat spread, but every character also has their own unique skills and numbers.</p>
      <div class="t-roles">${Object.entries(FG.ROLES).map(([r, d]) => `
        <div><img class="role-ico" src="${FG.asset(FG.UI_ASSETS.roleIcons[r])}" alt=""><b>${r}</b><span>${d}</span></div>`).join("")}</div>
      <p>Open any character in the <b>Characters</b> menu to see their stats, skills and passive.</p>` },
];

FG.renderTutorial = () => {
  const root = FG.$("screen-tutorial");
  const cur = FG.TUTORIALS.find(t => t.id === FG.tutorialTopic) || FG.TUTORIALS[0];
  root.innerHTML = `
    <div class="screen-head"><h2>Tutorials</h2><button class="btn" id="back-tut">← Back</button></div>
    <div class="tut-grid">
      <nav class="tut-list">${FG.TUTORIALS.map(t => `
        <button class="tut-item ${t === cur ? "on" : ""}" data-topic="${t.id}">
          <span class="tut-ico">${t.icon}</span><span><strong>${t.title}</strong><small>${t.sub}</small></span></button>`).join("")}</nav>
      <article class="panel tut-body"><h3>${cur.title}</h3>${cur.body()}
        <div class="tut-nav">${[-1, 1].map(d => {
          const n = FG.TUTORIALS[FG.TUTORIALS.indexOf(cur) + d];
          return n ? `<button class="btn small" data-topic="${n.id}">${d < 0 ? "← " + n.title : n.title + " →"}</button>` : "<span></span>";
        }).join("")}</div></article>
    </div>`;
  FG.$("back-tut").onclick = () => FG.show("home");
  root.querySelectorAll("[data-topic]").forEach(b => b.onclick = () => { FG.tutorialTopic = b.dataset.topic; FG.renderTutorial(); root.querySelector(".tut-body").scrollTop = 0; scrollTo(0, 0); });
};
})();
