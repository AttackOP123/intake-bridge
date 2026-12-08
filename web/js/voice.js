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
 * Initialize voice dictation controls when browser speech recognition exists.
 * @param {Object} opts
 * @param {HTMLTextAreaElement} opts.targetInput
 * @param {(msg: string) => void} opts.announce
 * @param {() => void} opts.onTranscriptChange
 */
export function initVoiceDictation({ targetInput, announce, onTranscriptChange }) {
  const win = /** @type {any} */ (window);
  const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
  const container = document.getElementById("voice-controls");
  const speakBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("speak-btn"));
  const langSelect = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("voice-lang")
  );
  if (!SpeechCtor || !container || !speakBtn || !langSelect) {
    return;
  }

  container.classList.remove("hidden");
  let active = false;
  /** @type {any} */
  let recognition = null;

  const stopListening = () => {
    if (!active) {
      return;
    }
    active = false;
    speakBtn.textContent = "Speak";
    speakBtn.setAttribute("aria-pressed", "false");
    announce("Voice dictation stopped.");
  };

  speakBtn.addEventListener("click", () => {
    if (active && recognition) {
      recognition.stop();
      stopListening();
      return;
    }
    recognition = createSession(
      SpeechCtor,
      langSelect.value || "en-IN",
      targetInput,
      () => {
        active = true;
        speakBtn.textContent = "Listening... (tap to stop)";
        speakBtn.setAttribute("aria-pressed", "true");
        announce("Listening for speech dictation.");
      },
      stopListening,
      onTranscriptChange
    );
    recognition.start();
  });
}
