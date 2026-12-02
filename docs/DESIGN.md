# FloofGens: Design Doc (draft)

Browser-based, free, turn-based RPG built on the FloofGens character archive.
Inspired by Honkai: Star Rail (weaknesses, shared skill points) and Pokemon Masters (3-ally teams, move variety).
No backend and no accounts: progress lives in the browser (localStorage) with export/import save codes.

## Roadmap
1. Define elements, roles, rarity (this doc)
2. Restructure code; extend character data (abilities, passive, lore)
3. Battle engine (pure JS, no UI), tested headless
4. Board UI
5. Balance + roster expansion (22 characters now, 30 planned)
6. Gacha + save system

## Elements
Water, Fire, Wind, Thunder, Earth, Light, Dark, Cosmic.
- Characters have one element. Enemies have no element, only a list of weaknesses (1-3 each).
- Hitting a weakness: x1.5 damage.
- Cosmic counts as a weakness hit against enemies weak to Light or Dark. Only one of the two is needed (confirmed), and the bonus never stacks above x1.5.
- No enemy is weak to Cosmic.
- No weakness-break / toughness mechanic (maybe later).

## Roles (generic, gameplay-relevant)
| Role | Job |
|---|---|
| Fighter | High single-target damage |
| Mage | AoE damage; less single-target than Fighter |
| Support | Healing and/or niche buffs |
| Tank | Provoke or shields |
| Saboteur | Debuffs that make enemies less dangerous |

Flavour "classes" (e.g. knight, witch) are separate, cosmetic, and do not affect gameplay.

## Battle rules
- Team of 3 vs enemy group. Simple rounds: player characters act left to right, then enemies act.
- Shared team resource (skill points): max 5, start at 4.
  - Basic attack: free, +1 point.
  - Moves: cost 1+ points (some give or cost more).
- Each character has:
  - Basic attack
  - 2 moves: any mix of attack/support (2 attack, 2 support, or 1 each)
  - 1 ultimate (charges from dealing/taking hits, costs no points)
  - 1 passive

## Rarity
SSR / SR / R means how rare to pull, not how strong.
- SR: community characters. SSR: staff characters.
- R: generic characters, to be added later.

## Open questions
- Role names: Fighter / Mage / Support / Tank / Saboteur are placeholders for now.
- Per-character role, element and rarity reassignment (22 characters).
- Character kits (abilities/passive) based on personality; keep each character distinct.
