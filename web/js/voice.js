/**
 * Progressive Web Speech API dictation helper for emergency input.
 * Hidden automatically when SpeechRecognition is unsupported; never records or uploads audio.
 * @module web/voice
 */

/**
 * Create a configured SpeechRecognition instance wired to targetInput.
 * @param {{
 *   SpeechCtor: any,
 *   lang: string,
 *   targetInput: HTMLTextAreaElement,
 *   onStart: () => void,
 *   onEnd: () => void,
 *   onTranscriptChange: () => void
 * }} opts
 * @returns {any}
 */
function createSession({ SpeechCtor, lang, targetInput, onStart, onEnd, onTranscriptChange }) {
  const recognition = new SpeechCtor();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.continuous = true;
  recognition.onstart = onStart;
  recognition.onerror = onEnd;
  recognition.onend = onEnd;
  recognition.onresult = (/** @type {any} */ event) => {
    let added = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      if (event.results[i].isFinal) {
        added += `${event.results[i][0].transcript} `;
      }
    }
    if (added.trim()) {
      targetInput.value = `${targetInput.value} ${added}`.trim();
      onTranscriptChange();
    }
  };
  return recognition;
}

/**
 * Update speak toggle button label and aria-pressed state.
 * @param {HTMLButtonElement} speakBtn
 * @param {boolean} listening
 */
function setSpeakUi(speakBtn, listening) {
  speakBtn.textContent = listening ? "Listening... (tap to stop)" : "Speak";
  speakBtn.setAttribute("aria-pressed", listening ? "true" : "false");
}

/**
 * Resolve voice SpeechRecognition constructor and required DOM elements.
 * @returns {{ SpeechCtor: any, container: HTMLElement, speakBtn: HTMLButtonElement, langSelect: HTMLSelectElement } | null}
 */
function resolveVoiceElements() {
  const win = /** @type {any} */ (window);
  const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
  const container = document.getElementById("voice-controls");
  const speakBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("speak-btn"));
  const langSelect = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("voice-lang")
  );
  return SpeechCtor && container && speakBtn && langSelect
    ? { SpeechCtor, container, speakBtn, langSelect }
    : null;
}

/**
 * Start a Web Speech recognition session on speakBtn tap.
 * @param {{
 *   session: { active: boolean, recognition: any },
 *   SpeechCtor: any,
 *   speakBtn: HTMLButtonElement,
 *   langSelect: HTMLSelectElement,
 *   targetInput: HTMLTextAreaElement,
 *   announce: (msg: string) => void,
 *   onTranscriptChange: () => void,
 *   stopListening: () => void
 * }} ctx
 */
function handleSpeakClick(ctx) {
  if (ctx.session.active && ctx.session.recognition) {
    ctx.stopListening();
    return;
  }
  ctx.session.recognition = createSession({
    SpeechCtor: ctx.SpeechCtor,
    lang: ctx.langSelect.value || "en-IN",
    targetInput: ctx.targetInput,
    onStart: () => {
      ctx.session.active = true;
      setSpeakUi(ctx.speakBtn, true);
      ctx.announce("Listening for speech dictation.");
    },
    onEnd: () => {
      ctx.session.active = false;
      ctx.session.recognition = null;
      setSpeakUi(ctx.speakBtn, false);
    },
    onTranscriptChange: ctx.onTranscriptChange,
  });
  ctx.session.recognition.start();
}

/**
 * Initialize voice dictation controls when browser speech recognition exists.
 * @param {Object} opts
 * @param {HTMLTextAreaElement} opts.targetInput
 * @param {(msg: string) => void} opts.announce
 * @param {() => void} opts.onTranscriptChange
 * @returns {{ stop: () => void } | undefined}
 */
export function initVoiceDictation({ targetInput, announce, onTranscriptChange }) {
  const dom = resolveVoiceElements();
  if (!dom) {
    return undefined;
  }
  const { SpeechCtor, container, speakBtn, langSelect } = dom;
  container.classList.remove("hidden");
  /** @type {{ active: boolean, recognition: any }} */
  const session = { active: false, recognition: null };

  const stopListening = () => {
    if (!session.active && !session.recognition) {
      return;
    }
    try {
      session.recognition?.stop();
    } catch {
      /* already stopped */
    }
    session.active = false;
    session.recognition = null;
    setSpeakUi(speakBtn, false);
    announce("Voice dictation stopped.");
  };

  speakBtn.addEventListener("click", () =>
    handleSpeakClick({
      session,
      SpeechCtor,
      speakBtn,
      langSelect,
      targetInput,
      announce,
      onTranscriptChange,
      stopListening,
    })
  );
  return { stop: stopListening };
}
