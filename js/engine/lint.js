// Wording and consistency checks for ability texts (rules in docs/DESIGN.md "Ability wording").
// Used by the tests and by FloofStudio's problems panel, so both always agree.
// FG.lintAbility(ability) -> [message, ...]   (empty = fine)
FG.lintAbility = a => {
  const out = [], d = a.description || "";
  const stats = /\b(ATK|MATK|DEF|MDEF|SPD)\b(?! [+-]\d+%)(?= [+-])/;   // a stat followed by a sign must have the % after it
  if (a.damageType && (a.power || a.perStack)) {
    if (!/\(\d+% (ATK|MATK|DEF)( per [^,)]+)?, (Single|Split|Blast|Full)\)/.test(d)) out.push('damage must read "(X% STAT, Shape)"');
    if (!(/(Neutral|Physical|Magic)/.test(d) && /(Physical|Magic) damage/.test(d))) out.push('needs "<Element> Physical|Magic damage"');
  }
  if (/per \[Rats\] stack, Blast/.test(d) && FG.STACK_TYPES && !d.includes(`(${FG.STACK_TYPES.rats.damagePerStack}% MATK per [Rats] stack, Blast)`)) out.push("rat damage differs from FG.STACK_TYPES.rats.damagePerStack");
  if (/turns? longer|lasts \d turn/.test(d)) out.push('say "increases the duration ... by 1T"');
  if (stats.test(d)) out.push("put the % after the stat value (SPD +20%)");
  if (/\n\[[^\]]+\] :/.test(d) || (FG.genericNames && FG.genericNames().some(n => d.includes(`\n${n} :`)))) out.push("do not write definition lines by hand, they are generated from the buff data");
  for (const n of FG.genericNames ? FG.genericNames() : []) if (d.includes(`[${n}]`)) out.push(`${n} is a generic buff/debuff: write it without brackets`);
  let lines = [];
  try { lines = FG.definitionLines(a); } catch (e) { out.push(`a buff or stack named in the effects does not exist (${e.message})`); }
  for (const line of lines) {
    const name = line.split(" : ")[0];
    if (!d.includes(name)) out.push(`${name} is not named in the text (unique ones in brackets, generic ones without)`);
    if (!FG.abilityText(a).includes("\n" + line)) out.push("definition line missing from the shown text");
  }
  return out;
};

// Every problem in the roster, as [{ where, message }].
FG.lintCharacters = (chars = FG.characters) => chars.flatMap(c =>
  [c.basic, ...(c.moves || []), c.ultimate, c.passive].filter(Boolean).flatMap(a => FG.lintAbility(a).map(message => ({ where: `${c.name} / ${a.name}`, message }))));
