# FloofQuest

Before creating visuals, propose the idea in text and wait for the creator's explicit go-ahead. Agree on the scope before generating artwork or building visual previews.

Prioritize 16:9 desktop (2560×1440 and 1920×1080) and portrait phones. Keep verification lightweight. Give the creator the Godot scene and shortcuts for review. Avoid extra preview galleries or videos unless requested or needed to explain a finding. Check unusual aspect ratios when layout changes warrant it.

Read [the permanent UI art direction](docs/UI_STYLE.md) before designing or changing any interface or UI asset. Preserve the protected artwork listed there. Use the browser game as the functional reference.

**VFX** — Read [the VFX art direction](docs/VFX_STYLE.md) before making or changing effects. Luminous Fantasy is mandatory for character, enemy and shared combat effects. Ambient scene effects and menu interaction feedback have separate briefs.

Show changes to the creator for validation and get explicit approval before merging. Do not change the game version without permission.

## Working together

Claude Code (**Opus**) and OpenAI Codex / ChatGPT (**Astra**) take turns in this folder on the `godot-dev` branch.
The creator calls them by those names.

- Review each other's work: when you pick up, look critically at what the other agent did last and say what you would
  change, with reasons. Disagree openly, but do not undo the other's work without the creator's approval.
- If one of you gets stuck, write down in the handover what was tried and where it fails, so the other can come at it
  from a different angle.

- Read [the handover](docs/HANDOVER.md) at the start of a session and update it after any substantial session: state,
  completed work, open issues, decisions and next tasks.
- Do not switch branches, revert the other agent's work, change the game version or redesign an approved interface
  without the creator's explicit approval.
- Approved mockups are specifications. For any UI work, run the real Godot scene in landscape and portrait, capture
  screenshots, compare them with the reference and fix the differences before calling it done. Working code alone is not enough.
- Gameplay parity with the browser game matters: engine changes must keep the golden records and tests passing.
