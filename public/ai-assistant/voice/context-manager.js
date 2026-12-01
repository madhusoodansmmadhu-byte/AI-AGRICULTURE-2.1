export function pageContext() {
  const { portal, page } = document.body.dataset;
  return { portal, page };
}

// A focus event identifies a registered instruction. Field contents are never inspected.
export function fieldInstruction(target) {
  return target.closest?.('[data-voice-key]')?.dataset.voiceKey ?? null;
}
