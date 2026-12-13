# FloofQuest

Read [the permanent UI art direction](docs/UI_STYLE.md) before designing or changing any interface or UI asset. Preserve the protected artwork listed there. Use the browser game as the functional reference.

**VFX:** the approved Godot effects style is **Luminous Fantasy**, at the top of [the VFX art direction](docs/VFX_STYLE.md).
It is mandatory for every character, enemy and generic effect. Read it before making or changing any effect.

Show changes to the creator for validation and get explicit approval before merging. Do not change the game version without permission.

## Working together

Claude Code and OpenAI Codex (Astra) take turns in this folder on the `godot-dev` branch.

- Read [the handover](docs/HANDOVER.md) at the start of a session and update it after any substantial session: state,
  completed work, open issues, decisions and next tasks.
- Do not switch branches, revert the other agent's work, change the game version or redesign an approved interface
  without the creator's explicit approval.
- Approved mockups are specifications. For any UI work, run the real Godot scene in landscape and portrait, capture
  screenshots, compare them with the reference and fix the differences before calling it done. Working code alone is not enough.
- Gameplay parity with the browser game matters: engine changes must keep the golden records and tests passing.
