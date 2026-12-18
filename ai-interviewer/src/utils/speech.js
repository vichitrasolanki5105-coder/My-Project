export function isSpeechSynthesisSupported() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

export function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionConstructor());
}

export function mapMicrophoneError(error) {
  const code = String(error?.error || error?.name || "").toLowerCase();
  const rawMessage = String(error?.message || "");

  if (
    code === "not-allowed" ||
    code === "service-not-allowed" ||
    code === "notallowederror" ||
    code === "permissiondeniederror" ||
    /permission denied|not allowed/i.test(rawMessage)
  ) {
    return "Microphone access was denied. Please allow microphone permission in your browser settings and try again, or switch to Text mode.";
  }

  if (
    code === "audio-capture" ||
    code === "notfounderror" ||
    code === "devicesnotfounderror"
  ) {
    return "No working microphone was detected. Please connect a microphone or switch to Text mode.";
  }

  if (code === "notreadableerror" || code === "trackstarterror") {
    return "Your microphone is currently in use by another application. Close other apps using the mic and try again.";
  }

  if (code === "network") {
    return "Speech recognition network error. Check your internet connection or edit your answer in the text box.";
  }

  if (code === "no-speech") {
    return "No speech detected. Speak clearly closer to your microphone and try again.";
  }

  return (
    rawMessage ||
    "Unable to use speech recognition right now. You can continue by typing your answer below."
  );
}

export async function ensureMicrophonePermission() {
  if (typeof navigator === "undefined") {
    return { granted: false, error: "Microphone access is unavailable here." };
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    // Let SpeechRecognition attempt permission prompt directly if mediaDevices is absent
    return { granted: true, error: "" };
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { granted: true, error: "" };
  } catch (err) {
    return { granted: false, error: mapMicrophoneError(err) };
  } finally {
    if (stream && typeof stream.getTracks === "function") {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
}

export function pickPreferredVoice(voices = [], lang = "en-US") {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const normalizedLang = String(lang || "en-US").toLowerCase();
  const baseLang = normalizedLang.split("-")[0];

  return (
    voices.find(
      (v) =>
        String(v.lang || "").toLowerCase() === normalizedLang &&
        /natural|google|microsoft|neural/i.test(v.name || "")
    ) ||
    voices.find((v) => String(v.lang || "").toLowerCase() === normalizedLang) ||
    voices.find((v) => String(v.lang || "").toLowerCase().startsWith(baseLang)) ||
    voices[0]
  );
}

export function stopSpeaking() {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}

export function speakText(
  text,
  { lang = "en-US", rate = 1, pitch = 1, onStart, onEnd, onError } = {}
) {
  if (!isSpeechSynthesisSupported()) {
    onError?.("Text-to-Speech is not supported in this browser.");
    return false;
  }

  const content = String(text || "").trim();
  if (!content) {
    onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(content);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;

    const voices = window.speechSynthesis.getVoices();
    const selectedVoice = pickPreferredVoice(voices, lang);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = (event) => {
      if (event?.error === "canceled" || event?.error === "interrupted") {
        onEnd?.();
        return;
      }
      onError?.("Unable to play question audio in this browser.");
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onError?.("Unable to start Text-to-Speech playback.");
    return false;
  }
}
