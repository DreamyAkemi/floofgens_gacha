// Ascension's story events (the "?" mystery nodes) and shrine offerings. Engine: js/engine/ascension.js; screens: js/ascension-ui.js.
//
// An EVENT is a little scene on the biome's scenery: a title, a speaker (a party member), text, and 2-3 choices.
//   biomes   where it can happen (omit: anywhere)
//   speaker  "leader" or "ally" (a random party member who isn't the leader; the leader if alone)
//   text     the scene; {leader}, {ally} and {biome} are filled in. Write it without pronouns for the party (names instead).
//   choices  [{ label, hint, need: { gold }, outcome }]: a choice that needs more gold than the party has is shown, but locked
// An OUTCOME (also a shrine offering's):
//   text     what happens (same fill-ins)
//   gold     + or - gold;  heal: share of Max HP for every standing ally;  hurt: share of Max HP lost (never below 1 HP)
//   revive   the fallen get back up with this share of Max HP
//   perk     a perk pick of that rarity ("bronze" ... "prismatic");  curse: a random Cursed perk, taken at once
//   fight    "battle" or "elite": a fight right here (won: its usual reward)
//   recruit  true: someone offers to join (a recruit pick)
//   chance   { p, win, lose }: a roll; p (0-1) gives `win`, else `lose` (each an outcome)
FG.ASCENSION_EVENTS = [
  { id: "wishingWell", title: "The Wishing Well", speaker: "ally",
    text: "An old stone well sits by the path, its bottom glittering with coins. {ally} leans over the edge. \"They say it grants wishes. For a price.\"",
    choices: [
      { label: "Toss in 30 gold", hint: "Maybe a perk", need: { gold: 30 }, outcome: { gold: -30, chance: { p: 0.65,
        win: { text: "The water glows. Something rises to the surface, dripping and shining.", perk: "silver" },
        lose: { text: "Plink. The coins sink. Nothing happens. {ally} looks a little embarrassed." } } } },
      { label: "Fish out a few coins", hint: "+20 gold", outcome: { gold: 20, text: "{ally} fishes out a handful of wet coins. The well seems to sigh." } },
      { label: "Walk on", outcome: { text: "Wishes can wait. The party walks on." } },
    ] },
  { id: "woundedTraveler", title: "A Traveler in Need", speaker: "leader",
    text: "Someone sits against a tree, nursing a twisted ankle. \"Climbing too? I could use a hand... and you look like you could use another fighter.\"",
    choices: [
      { label: "Share your supplies", hint: "25 gold: someone may join", need: { gold: 25 }, outcome: { gold: -25, recruit: true, text: "{leader} bandages the ankle. Grateful, they offer to climb with you." } },
      { label: "Point the way down", outcome: { heal: 0.1, text: "{leader} points the safest way back down. Helping out feels good: the party rests a moment." } },
    ] },
  { id: "berryBushes", title: "Sunberry Bushes", speaker: "ally", biomes: ["meadow", "forest", "sakura"],
    text: "Bushes heavy with golden berries line the path. {ally} is already chewing. \"These are amazing. Try some!\"",
    choices: [
      { label: "Feast", hint: "Everyone heals 25%", outcome: { heal: 0.25, text: "Sweet, warm and sticky. Everyone feels better." } },
      { label: "Pick them to sell", hint: "+35 gold", outcome: { gold: 35, text: "The party fills a sack. A merchant will pay well for these." } },
    ] },
  { id: "banditToll", title: "Toll Bridge", speaker: "leader", biomes: ["forest", "canyon", "desert"],
    text: "A rope bridge, and a grinning bandit in the middle of it. \"Toll's 40 gold. Or you can try to cross without paying...\" More of them wait in the shadows.",
    choices: [
      { label: "Pay the toll", hint: "-40 gold", need: { gold: 40 }, outcome: { gold: -40, text: "The bandit bows deeply and steps aside." } },
      { label: "Fight your way across", hint: "An elite fight", outcome: { fight: "elite", text: "{leader} draws first. The bandits charge!" } },
    ] },
  { id: "abandonedCamp", title: "Abandoned Camp", speaker: "ally",
    text: "A cold fire, a torn tent, bags left behind in a hurry. {ally} frowns. \"Whoever was here left fast. Should we look around?\"",
    choices: [
      { label: "Search the bags", hint: "Gold... or trouble", outcome: { chance: { p: 0.55,
        win: { gold: 50, text: "A pouch of coins, tucked under a bedroll. Lucky!" },
        lose: { fight: "battle", text: "Whatever chased them off comes back for seconds!" } } } },
      { label: "Rest by the old fire", hint: "Everyone heals 15%", outcome: { heal: 0.15, text: "The party rekindles the fire and catches its breath." } },
    ] },
  { id: "petalRain", title: "Petal Rain", speaker: "ally", biomes: ["sakura"],
    text: "The wind shakes the trees and the air fills with petals. {ally} goes quiet. It is very peaceful here.",
    choices: [
      { label: "Meditate", hint: "Everyone heals 30%", outcome: { heal: 0.3, text: "For a while, nobody says anything. It helps." } },
      { label: "Catch a falling petal", hint: "A Silver perk", outcome: { perk: "silver", text: "{ally} catches a petal mid-air. It shimmers with something strange." } },
    ] },
  { id: "hotSprings", title: "Hot Springs", speaker: "leader", biomes: ["volcano", "peak", "canyon"],
    text: "Steam curls from a pool of warm, blue water among the rocks. {leader} dips a paw in. \"Oh. Oh, that's nice.\"",
    choices: [
      { label: "Soak", hint: "The fallen get up, everyone heals 20%", outcome: { revive: 0.3, heal: 0.2, text: "Sore muscles, frozen paws, bruises: the water takes it all." } },
      { label: "Bottle some water", hint: "+35 gold", outcome: { gold: 35, text: "Spring water like this sells for a lot at the bottom of the mountain." } },
    ] },
  { id: "mirage", title: "The Mirage Trader", speaker: "ally", biomes: ["desert"],
    text: "A stall shimmers in the heat, and behind it a smiling trader made of sand. \"I don't take gold, friends. I take... vigor.\"",
    choices: [
      { label: "Trade your strength", hint: "Everyone loses 20% HP: a Gold perk", outcome: { hurt: 0.2, perk: "gold", text: "A chill runs through the party. The trader hands over a heavy, warm parcel." } },
      { label: "Look away", outcome: { text: "{ally} blinks. The stall is gone. Was it ever there?" } },
    ] },
  { id: "echo", title: "A Voice in the Rocks", speaker: "ally", biomes: ["canyon", "peak", "volcano"],
    text: "\"Up here...\" a voice calls from a crack in the cliff. \"Help me, and I'll make it worth your while...\"",
    choices: [
      { label: "Climb up", hint: "A Gold perk... or an elite", outcome: { chance: { p: 0.5,
        win: { perk: "gold", text: "A tiny, grateful spirit. It leaves a gift behind." },
        lose: { fight: "elite", text: "It was a trap!" } } } },
      { label: "Keep moving", outcome: { text: "{ally} doesn't like the sound of it. Neither does anyone else." } },
    ] },
  { id: "dice", title: "The Gambler", speaker: "leader",
    text: "A cloaked figure rolls two bone dice on a flat stone. \"Double or nothing, climbers? 40 gold says you lose.\"",
    choices: [
      { label: "Bet 40 gold", hint: "Win 80, or lose it", need: { gold: 40 }, outcome: { gold: -40, chance: { p: 0.5,
        win: { gold: 120, text: "Double sixes! The gambler pays up, grumbling." },
        lose: { text: "Snake eyes. The gambler grins and pockets the gold." } } } },
      { label: "Decline", outcome: { text: "{leader} isn't a gambler. Not today, anyway." } },
    ] },
  { id: "idol", title: "The Cursed Idol", speaker: "ally",
    text: "A small idol of black stone sits on a pedestal, warm to the touch, humming. {ally} can't stop looking at it.",
    choices: [
      { label: "Take it", hint: "A Cursed perk and 60 gold", outcome: { curse: true, gold: 60, text: "Power, with a catch. The idol crumbles, leaving coins in the dust." } },
      { label: "Leave it", outcome: { text: "Some things are better left alone. {ally} looks back once." } },
    ] },
  { id: "sparringPartner", title: "A Friendly Duel", speaker: "ally",
    text: "A wandering fighter blocks the path, grinning. \"You look tough. Spar with me! Win and I'll teach you a trick.\"",
    choices: [
      { label: "Accept the duel", hint: "A fight, then a Silver perk", outcome: { fight: "battle", perk: "silver", text: "{ally} cracks a knuckle. \"You're on.\"" } },
      { label: "Not today", outcome: { text: "The fighter shrugs and waves you on." } },
    ] },
];

// Shrine offerings: a shrine shows a few of these (FG.ASCENSION.shrineOffers); the party picks one, or none.
// Each: { name, hint, need, outcome } (an outcome as above). `need` can also be { fallen: true } (someone is down).
FG.ASCENSION_SHRINE = [
  { name: "Offering of Blood", hint: "Everyone loses 25% HP: a Gold perk", outcome: { hurt: 0.25, perk: "gold", text: "The stone drinks it in. A light kindles in the shrine." } },
  { name: "Offering of Gold", hint: "60 gold: a Gold perk", need: { gold: 60 }, outcome: { gold: -60, perk: "gold", text: "The coins melt into the stone. Something gleams in their place." } },
  { name: "Prayer of Mending", hint: "40 gold: everyone heals fully", need: { gold: 40 }, outcome: { gold: -40, heal: 1, text: "Warmth washes over the party. Every wound closes." } },
  { name: "Prayer for the Fallen", hint: "The fallen get back up at full HP", need: { fallen: true }, outcome: { revive: 1, text: "A soft light, and the fallen open their eyes." } },
  { name: "Pact of Ruin", hint: "A Cursed perk and 100 gold", outcome: { curse: true, gold: 100, text: "The shrine darkens. Power comes, and a price with it." } },
  { name: "Roll of Fate", hint: "A perk of any rarity", outcome: { chance: { p: 0.5, win: { perk: "gold", text: "Fate smiles." }, lose: { perk: "bronze", text: "Fate shrugs." } } } },
  { name: "Quiet Prayer", hint: "Everyone heals 20%", outcome: { heal: 0.2, text: "A moment of calm before the climb goes on." } },
];
