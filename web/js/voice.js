/**
 * Progressive Web Speech API dictation helper for emergency input.
 * Hidden automatically when SpeechRecognition is unsupported; never records or uploads audio.
 * @module web/voice
 */

/**
 * Create a configured SpeechRecognition instance wired to targetInput.
 * @param {any} SpeechCtor
 * @param {string} lang
 * @param {HTMLTextAreaElement} targetInput
 * @param {() => void} onStart
 * @param {() => void} onEnd
 * @param {() => void} onTranscriptChange
 * @returns {any}
 */
function createSession(SpeechCtor, lang, targetInput, onStart, onEnd, onTranscriptChange) {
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
  let active = false;
  /** @type {any} */
  let recognition = null;

  const resetUi = () => {
    active = false;
    recognition = null;
    setSpeakUi(speakBtn, false);
  };
  const stopListening = () => {
    if (!active && !recognition) {
      return;
    }
    try {
      recognition?.stop();
    } catch {
      /* already stopped */
    }
    resetUi();
    announce("Voice dictation stopped.");
  };

  speakBtn.addEventListener("click", () => {
    if (active && recognition) {
      stopListening();
      return;
    }
    recognition = createSession(
      SpeechCtor,
      langSelect.value || "en-IN",
      targetInput,
      () => {
        active = true;
        setSpeakUi(speakBtn, true);
        announce("Listening for speech dictation.");
      },
      resetUi,
      onTranscriptChange
    );
    recognition.start();
  });

  return { stop: stopListening };
}
