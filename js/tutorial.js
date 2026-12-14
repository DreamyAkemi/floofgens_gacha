// Tutorials screen: a list of boxed topics on the left, the lesson on the right.
// Numbers come from FG.BATTLE so the lessons never drift from the real rules.
FG.tutorialTopic = "battle";

(() => {

const T = {
  pips: (full, total = FG.BATTLE.maxSp) => `<span class="t-pips">${Array.from({ length: total }, (_, i) =>
    `<img src="${FG.asset(i < full ? FG.UI_ASSETS.skillPoint : FG.UI_ASSETS.skillPointEmpty)}" alt="">`).join("")}</span>`,
  el: name => `<span class="el-badge" title="${name}">${FG.elementIcon(name)}</span>`,
  // width: how wide the picture shows (the files are twice that, so they stay sharp)
  fig: (src, caption, width) => `<figure class="t-fig"><img src="assets/tutorial/${src}.webp" alt=""${width ? ` style="width:${width}px"` : ""}><figcaption>${caption}</figcaption></figure>`,
  box: (title, html) => `<div class="t-note"><b>${title}</b>${html}</div>`,
  unit: (label, cls = "") => `<span class="t-unit ${cls}">${label}</span>`,
  good: s => `<b class="bf-good">${s}</b>`,
  bad: s => `<b class="bf-bad">${s}</b>`,
  unique: s => `<b class="bf-unique">${s}</b>`,
};

const B = () => FG.BATTLE;
const pct = v => `${Math.round(v * 100)}%`;

FG.TUTORIALS = [
  { id: "battle", title: "How a Battle Works", sub: "Goal, waves and controls", icon: "⚔",
    body: () => `
      <p>You lead a party of <b>3 characters</b> against waves of enemies. Defeat every enemy in every wave to win. If all three of your characters fall, you lose. Nobody heals between waves, so the health you lose early stays lost unless someone in your party heals.</p>
      ${T.fig("board", "The board: enemies on top (the top-left label shows the wave and difficulty), your party below, abilities and the turn order at the bottom, the battle log on the left.", 800)}
      <h4>Taking your turn</h4>
      <ul>
        <li>The character whose turn it is glows, and their four abilities appear at the bottom. Click one (or press <b>1</b> to <b>4</b>), then click the target.</li>
        <li><b>Hover</b> any ability, enemy move or effect icon to read exactly what it does, and <b>right-click</b> a character for their profile. In this game the text is the rule, so read it.</li>
        <li>The <b>battle log</b> on the left lists every hit, heal and effect, and warns you about big enemy attacks.</li>
        <li><b>Auto</b> lets your party play by itself (it stays on between fights until you turn it off, and never picks perks for you; picking a move yourself takes over). <b>Fast</b> speeds up the animations and <b>Leave battle</b> takes you back to team select. They sit in the bottom-right corner, next to Options and Sound.</li>
      </ul>` },

  { id: "fights", title: "Fights, Difficulty & Score", sub: "Easy or Hard, grades S to D", icon: "♛",
    body: () => `
      <p>Pick a fight in <b>Casual Battle</b>. Every fight has an <b>Easy</b> and a <b>Hard</b> version.</p>
      ${T.fig("stage", "Each fight shows what to expect, how to win and a recommended team. The red tips are for Hard only.", 700)}
      <ul>
        <li><b>Easy</b> is forgiving: most teams win it.</li>
        <li><b>Hard</b> enemies hit much harder and have extra tricks (enrages, shields, more dangerous moves). Bring <b>sustain</b>: a healer (Erlyn) or a tank (Knotanother, Soloko). Teams without one struggle.</li>
        <li><b>How to win</b> lists the enemies' tricks, and the <b>recommended team</b> is the one that reaches S most often on Hard. Any team can win, though.</li>
      </ul>
      <h4>Score and grade</h4>
      ${T.fig("result", "The result screen: who did the damage, who supported, the score and its grade.", 550)}
      <p>A win gives a score and a grade from <b>S</b> (best) to <b>D</b>. Three things raise it:</p>
      <ul>
        <li><b>Speed</b>: win in fewer actions (the counter on the turn bar counts every turn, the enemies' too).</li>
        <li><b>Survival</b>: keep your party's health high.</li>
        <li><b>Trading well</b>: deal much more damage than you take.</li>
      </ul>
      <p>Your best score for each fight is saved. <b>Export log</b> saves the whole fight to a file you can share.</p>` },

  { id: "turns", title: "Turn Order", sub: "Speed decides who acts", icon: "»",
    body: () => `
      <p>There is no fixed round. Every unit has a <b>SPD</b> stat: the higher it is, the sooner they act again, so fast units can act several times before a slow one acts once.</p>
      ${T.fig("turnbar", "The turn bar. The left icon is acting now, the others follow in order. Enemies are lettered A, B, C to match their cards. The badge marks extra turns.", 511)}
      <ul>
        <li>When a turn ends, its icon leaves on the left and the next ones slide in from the right.</li>
        <li>Effects that change speed or the order move icons right away: one that <b>hops forward</b> (green) acts sooner, one that <b>falls back</b> (red) acts later.</li>
        <li><b>Extra turns</b> drop into the bar with a <b>»</b> badge, like the team turns from Erlyn's ${T.unique("[Tailwind]")}. They do not count as actions.</li>
        <li>The <b>Action</b> number counts every turn taken so far. Fewer actions means a better score.</li>
        <li>Each enemy card shows its <b>next move and its target</b> above it, so you can plan around it.</li>
      </ul>` },

  { id: "sp", title: "Skill Points", sub: "The fuel for skills", icon: "◆",
    body: () => `
      <p>Skills cost <b>Skill Points (SP)</b>. Your whole party shares one pool of up to <b>${B().maxSp}</b>, shown as gold orbs just above the turn order.</p>
      <div class="t-row">${T.pips(B().startSp)} <span>You start a battle with ${B().startSp}.</span></div>
      <ul>
        <li><b>+1 SP</b> when a character uses their <b>Basic</b> attack.</li>
        <li>Skills <b>spend</b> SP: it is shown on the ability (for example <b>-1 SP</b> or <b>-2 SP</b>). A skill you cannot afford is greyed out.</li>
        <li>Enemy turns give no SP, and the pool never goes above ${B().maxSp}.</li>
        <li>Some effects make skills free for a while (Oarebt's ${T.unique("[Fluffy Companion]")}).</li>
      </ul>
      ${T.fig("abilities", "Basic attacks show <b>+1 SP</b>, skills show their cost, the ultimate shows how full its energy is.", 634)}
      ${T.box("Tip", "Basic attacks are how you earn SP, and skills are how you spend it. Use a Basic when you are low, and do not let SP sit at the cap: any SP you would gain while full is wasted.")}` },

  { id: "energy", title: "Energy & Ultimates", sub: "Your strongest move", icon: "★",
    body: () => `
      <p>Every character has an <b>energy</b> gauge: the round icon at the <b>bottom right</b> of their card. When it is full it glows gold and their <b>Ultimate</b> lights up. Ultimates are the biggest thing a character can do, and they cost no SP.</p>
      ${T.fig("allies", "Bottom right of each card: the energy gauge. Bottom left: the character's role. Bottom centre: their unique effect (Jello's Pocket Rats, Erlyn's Tailwind at 4/100). The red glow means a heavy hit is aimed at them.", 535)}
      <h4>Gaining energy</h4>
      <ul>
        <li>Basic attack: <b>+${B().energyBasic}</b></li>
        <li>Skill: <b>+${B().energySkill[1]}</b> / <b>+${B().energySkill[2]}</b> / <b>+${B().energySkill[3]}</b> for a 1 / 2 / 3 SP skill</li>
        <li>Taking damage: <b>+${B().energyOnHit}</b></li>
        <li>Some abilities give energy to allies (Erlyn's ultimate gives every other ally some).</li>
      </ul>
      <p>Each ultimate has its own energy cost: stronger ones need a bigger bar. Using an ultimate empties the gauge and gives no energy.</p>` },

  { id: "stats", title: "Stats & Damage", sub: "What stats do, how damage works", icon: "✸",
    body: () => {
      const ic = k => `<span class="t-stat"><img src="assets/ui/status-${k}.svg" alt=""></span>`;
      const gl = c => `<span class="t-stat">${c}</span>`;
      const ds = B().defScale, dr = def => Math.round(100 * ds / (ds + def));
      const shredGain = (ds / (ds + 200 * 0.6)) / (ds / (ds + 200));
      return `
      <p>Every character and enemy has six stats. You can see them in a character's profile (right-click a card, or open it from the Characters menu).</p>
      <div class="t-stats">
        <div>${gl("♥")}<b>HP</b><span>Health. At 0 the unit is defeated. Only healing wins it back.</span></div>
        <div>${ic("atk")}<b>ATK</b><span>Attack power of <b>Physical</b> abilities.</span></div>
        <div>${ic("matk")}<b>MATK</b><span>Attack power of <b>Magic</b> abilities.</span></div>
        <div>${ic("def")}<b>DEF</b><span>Reduces damage from <b>Physical</b> attacks.</span></div>
        <div>${ic("mdef")}<b>MDEF</b><span>Reduces damage from <b>Magic</b> attacks.</span></div>
        <div>${gl("»")}<b>SPD</b><span>Speed. Decides how often a unit acts (see Turn Order).</span></div>
      </div>
      <h4>Reading ability text</h4>
      ${T.box("Example", "<i>Deals (50% MATK, Single) Light Magic damage…</i><br>= 50% of the caster's MATK, hitting one target, Light element, Magic type. The bracket also gives the shape of the attack (see Targets).")}
      <h4>How damage is calculated</h4>
      <div class="t-formula">damage = <b>%</b> × <b>ATK or MATK</b> × <b>${ds} ÷ (${ds} + DEF or MDEF)</b> × <b>(1 + DMG Up)</b> × <b>(1 + DMG Taken Up)</b> × <b>(1 − DMG Res)</b> × <b>weakness</b></div>
      <div class="t-def"><span>DEF / MDEF</span>${[50, 100, 200, 300].map(d => `<span><b>${d}</b> → takes ${dr(d)}%</span>`).join("")}</div>
      <ul>
        <li><b>Basic attacks</b> hit lightly, <b>skills</b> moderately, <b>ultimates</b> the hardest.</li>
        <li>Enemies have far more health than your characters, so a fight is a marathon of good turns, not one big hit.</li>
        <li>Effects of the same kind <b>add up</b> (two +20% DMG Up = +40%), and the different kinds <b>multiply</b> with each other.</li>
        <li>Enemies carry a lot of DEF / MDEF, so <b>shred</b> is the strongest damage boost: DEF Down on the target and "ignores DEF" on the attacker add up into one pool (40% shred on a 200 DEF enemy: ×${shredGain.toFixed(2)} damage).</li>
        <li>Some fights are built for one damage type: Nul the Void Titan's side has thick DEF but thin MDEF, so magic hits it much harder.</li>
      </ul>`;
    } },

  { id: "elements", title: "Elements & Weakness", sub: "Hit where it hurts", icon: "✦",
    body: () => `
      <p>Attacks have an element, shown by the icon on the ability.</p>
      <div class="t-els">${Object.keys(FG.ELEMENTS).map(e => `<span>${T.el(e)}${e}</span>`).join("")}<span>${`<span class="el-badge" title="Neutral">${`<img class="element-icon" src="${FG.ELEMENT_NONE.icon}" alt="Neutral">`}</span>`}Neutral</span></div>
      <ul>
        <li>Every enemy has <b>1 to 3 weaknesses</b>, shown under its card. Hitting one deals <b>x${B().weaknessEnemy}</b> damage and says <i>weakness!</i> in the log.</li>
        <li>Your characters have a weakness too: enemy attacks of that element deal <b>x${B().weaknessAlly}</b> to them, and enemies like to aim at it.</li>
        <li><b>Neutral</b> attacks are never weak, but never resisted either.</li>
        <li><b>Cosmic</b> counts as hitting a Light <i>or</i> Dark weakness (one is enough, it never stacks).</li>
        <li>Mlem can <b>implant</b> a new weakness on an enemy, picked from your party's elements, so the whole team can exploit it.</li>
      </ul>
      ${T.fig("enemies", "The icons under each enemy are its weaknesses. Above each card: its next move and target. A red, burning move is a heavy hit (see Reading the Enemy).", 421)}` },

  { id: "targets", title: "Targets & Area Attacks", sub: "Single, Blast, Split, Full", icon: "◎",
    body: () => `
      <p>The text in brackets tells you the shape of an attack:</p>
      <div class="t-aoe">
        <div><div class="t-line">${T.unit("", "")}${T.unit("100%", "hit")}${T.unit("", "")}</div><b>Single</b><span>Only the target you pick.</span></div>
        <div><div class="t-line">${T.unit("50%", "half")}${T.unit("100%", "hit")}${T.unit("50%", "half")}</div><b>Blast</b><span>Full damage to the target, ${pct(B().blastAdjacent)} to the targets next to it. Effects land on everything it hits.</span></div>
        <div><div class="t-line">${T.unit("÷", "split")}${T.unit("÷", "split")}${T.unit("÷", "split")}</div><b>Split</b><span>One amount of damage shared evenly between all enemy targets.</span></div>
        <div><div class="t-line">${T.unit("100%", "hit")}${T.unit("100%", "hit")}${T.unit("100%", "hit")}</div><b>Full</b><span>Everyone takes the full hit. Rare, and usually an ultimate.</span></div>
      </div>
      <p>Enemies use the same shapes on your party, so a Full attack on you is a real threat.</p>` },

  { id: "buffs", title: "Buffs & Debuffs", sub: "Core and generic effects, stacks", icon: "▲",
    body: () => `
      <p>Abilities leave effects on units. They show as icons on the card's edges: <b>buffs on the left</b>, <b>debuffs on the right</b>. Hover one to read it, or right-click the unit to list them all.</p>
      ${T.fig("effects", "Core debuffs (gold squares: Corrupted, Soaked, an implanted Light weakness) and generic ones beside them (round: SPD, MATK and ATK Down). A generic DEF Up buff on the left.", 360)}
      <ul>
        <li>${T.good("Buffs")} are green in ability text, ${T.bad("debuffs")} are red and ${T.unique("unique effects")} are purple.</li>
        <li><b>Durations</b> are in turns, written like <b>2T</b>. An effect counts down on its owner's own turns, so a 2T buff on yourself lasts through your next turn.</li>
        <li>The same effect never doubles up: applying it again just refreshes its duration.</li>
        <li>Effects written in <b>[Brackets]</b>, like ${T.good("[Braced]")}, are special: the ability text lists their exact rules on a line below.</li>
      </ul>
      <h4>Core and generic</h4>
      <ul>
        <li><b>Core</b> effects are a character's own named effects: ${T.bad("[Rats]")}, ${T.bad("[Marked]")}, Mlem's implanted weakness, ${T.good("[Wildflower Meadow]")}, ${T.good("[Braced]")}… They show as <b>gold-framed squares</b> right on the card's edge.</li>
        <li><b>Generic</b> effects are the plain ones anyone can give: the +X% / −X% stat changes, Asleep and Paralyzed. They are <b>round icons</b> beside the squares.</li>
        <li>A unit holds up to <b>${B().coreSlots} unique</b> and <b>${B().maxBuffs} generic</b> buffs, and as many debuffs. <b>Generic</b> ones (round icons, no brackets: ATK +20%, Provoke, Asleep…) can be pushed out by a newer one or cleansed. <b>Unique</b> ones (rounded squares, [in brackets]) are never pushed out or cleansed; if a unit's unique slots are full, a new one fails.</li>
        <li><b>Asleep</b> skips the unit's turn. <b>Paralyzed</b> slows it and gives it a 40% chance to lose each turn. Erlyn's Gentle Breeze removes a debuff.</li>
      </ul>
      <h4>Stacks</h4>
      <p>Some effects build up as <b>stacks</b>, like ${T.bad("[Rats]")}, shown with a counter like <b>x3</b>. They do not run out with time, and another effect usually sets them off for damage.</p>
      <h4>Unique effects</h4>
      <p>Every character has one ${T.unique("unique effect")} of their own, like DRLa's ${T.unique("[Tidal Charge]")}, Jello's ${T.unique("[Pocket Rats]")} or Erlyn's ${T.unique("[Tailwind]")}. It takes no slot and can never be pushed out. Its icon sits at the <b>bottom centre of the card</b> (hover it to read what it does), with beads or a number when it has stacks, and it turns <b>grey</b> when it is off or empty.</p>` },

  { id: "healing", title: "Healing & Protection", sub: "Heals, shields, DMG Res, cover", icon: "✚",
    body: () => `
      <p>Damage you take stays unless something wins it back, so on Hard your party needs <b>sustain</b>: a healer, a tank, or both.</p>
      <ul>
        <li><b>Healing</b> restores HP, never above the maximum. Erlyn's heals are based on <b>his</b> Max HP. Some effects heal a little every turn (Wildflower Meadow).</li>
        <li><b>Shields</b> are a blue bar on top of health: damage hits the shield first. A shield lasts until it is broken.</li>
        <li><b>DMG Res</b> cuts the damage a unit takes by a percentage, after DEF / MDEF (Knotanother's [Braced] gives his whole team some, Erlyn's [Wildflower Meadow] too). It adds up, but never past ${pct(B().reductionCap)}.</li>
        <li><b>Cover</b> sends every single-target attack aimed at the covered ally to the one covering them. Area attacks are not stopped by Cover.</li>
      </ul>
      ${T.box("Tip", "Time your protection: a shield, a Brace or Unyielding up just before a telegraphed heavy hit saves far more than healing afterwards.")}` },

  { id: "cover", title: "Reading the Enemy", sub: "Intents, heavy hits, patterns", icon: "◈",
    body: () => `
      <p>Enemies show their next move and its target <b>before</b> they act. Use that information.</p>
      <ul>
        <li><b>Single-target</b> moves hit one of your characters: someone weak to that element is more likely to be picked.</li>
        <li><b>Area</b> moves hit several or all of you.</li>
        <li><b>Heavy hits</b> are telegraphed: the move turns <b>red and burning</b>, shows how much HP it could take ("up to −54% HP"), the allies it targets glow red, and the battle log warns you. Shield, Brace, Cover or heal before it lands.</li>
        <li>Bosses have patterns, and some moves are warnings: when Nul, the Void Titan, <b>Gathers Void</b> it takes extra damage until its next turn (spend your burst) and Void Nova comes right after.</li>
        <li><b>Reactions</b> happen outside the turn order: Knotanother <b>counters</b> when he is hit, and DRLa <b>follows up</b> when an ally hits his [Marked] enemy.</li>
      </ul>
      ${T.box("Tip", "The intent above an enemy updates when you cover someone or an enemy dies. Check it again before you commit.")}` },

  { id: "roles", title: "Roles & Characters", sub: "What each character does, skins", icon: "☗",
    body: () => `
      <p>Each character has a role: it tells you their job in the party. The role icon sits at the bottom left of their card. Every character has their own stats, skills and passive on top of it.</p>
      <div class="t-roles">${Object.entries(FG.ROLES).map(([r, d]) => `
        <div><img class="role-ico" src="${FG.asset(FG.UI_ASSETS.roleIcons[r])}" alt=""><b>${r}</b><span>${d}</span></div>`).join("")}</div>
      <ul>
        <li>A good team covers <b>damage</b> (a Fighter or Mage), <b>sustain</b> (a healer or a Tank) and a third slot that helps the damage land (a Support or Saboteur).</li>
        <li>The <b>Characters</b> menu lists everyone (available ones first). Open a character to see their stats, skills and passive.</li>
        <li>Some characters have <b>skins</b>: pick one on their profile. Skins only change the picture.</li>
      </ul>` },
];

FG.renderTutorial = () => {
  const root = FG.$("screen-tutorial");
  const cur = FG.TUTORIALS.find(t => t.id === FG.tutorialTopic) || FG.TUTORIALS[0];
  root.classList.toggle("tut-open", !!FG.tutorialOpen);   // narrow screens: the chosen topic opens as a popup over the list
  root.innerHTML = `
    <div class="screen-head"><h2>Tutorials</h2><button class="btn" id="back-tut">← Back</button></div>
    <div class="tut-grid">
      <nav class="tut-list">${FG.TUTORIALS.map(t => `
        <button class="tut-item ${t === cur ? "on" : ""}" data-topic="${t.id}">
          <span class="tut-ico">${t.icon}</span><span><strong>${t.title}</strong><small>${t.sub}</small></span></button>`).join("")}</nav>
      <article class="panel tut-body"><button class="tut-close" id="tut-close" type="button" title="Close">✕</button><h3>${cur.title}</h3>${cur.body()}
        <div class="tut-nav">${[-1, 1].map(d => {
          const n = FG.TUTORIALS[FG.TUTORIALS.indexOf(cur) + d];
          return n ? `<button class="btn small" data-topic="${n.id}">${d < 0 ? "← " + n.title : n.title + " →"}</button>` : "<span></span>";
        }).join("")}</div></article>
    </div>`;
  FG.$("back-tut").onclick = () => { FG.tutorialOpen = false; FG.show("home"); };
  FG.$("tut-close").onclick = () => { FG.tutorialOpen = false; root.classList.remove("tut-open"); };
  const popup = () => matchMedia("(max-width:860px)").matches;
  root.querySelectorAll("[data-topic]").forEach(b => b.onclick = () => {
    FG.tutorialTopic = b.dataset.topic; FG.tutorialOpen = true; FG.renderTutorial();
    root.querySelector(".tut-body").scrollTop = 0;
    if (!popup()) scrollTo(0, 0);   // (the popup keeps the list where it was behind it)
  });
};
})();
