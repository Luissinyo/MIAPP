// Estado global de la aplicación
const state = {
  course: null,
  currentUnitIndex: 0,
  currentExerciseIndex: 0,
  spokenText: "",
  isRecording: false,
  activeRecognition: null,
  cantSpeakMode: false,
  cantListenMode: false,
  notebook: JSON.parse(localStorage.getItem("lc_notebook") || "[]"),
  reviewQueue: JSON.parse(localStorage.getItem("lc_reviews") || "[]")
};

// Elementos del DOM
const el = {
  langSelector: document.getElementById("language-selector"),
  tabs: document.querySelectorAll(".tab-btn"),
  tabContents: document.querySelectorAll(".tab-content"),
  notebookCount: document.getElementById("notebook-count"),
  reviewCount: document.getElementById("review-count"),
  unitTag: document.getElementById("unit-tag"),
  unitTitle: document.getElementById("unit-title"),
  stepIndicator: document.getElementById("step-indicator"),
  phaseTheory: document.getElementById("phase-theory"),
  phaseExercise: document.getElementById("phase-exercise"),
  phaseConversation: document.getElementById("phase-conversation"),
  theoryRule: document.getElementById("theory-rule"),
  verbInfinitive: document.getElementById("verb-infinitive"),
  verbTableBody: document.getElementById("verb-table-body"),
  connectorsList: document.getElementById("connectors-list"),
  btnStartPractice: document.getElementById("btn-start-practice"),
  exerciseTypeBadge: document.getElementById("exercise-type-badge"),
  exerciseProgress: document.getElementById("exercise-progress"),
  exercisePrompt: document.getElementById("exercise-prompt"),
  audioControls: document.getElementById("audio-controls"),
  btnPlayNormal: document.getElementById("btn-play-normal"),
  btnPlaySlow: document.getElementById("btn-play-slow"),
  btnCantListen: document.getElementById("btn-cant-listen"),
  moldBox: document.getElementById("mold-box"),
  textInputArea: document.getElementById("text-input-area"),
  userAnswer: document.getElementById("user-answer"),
  speechInputArea: document.getElementById("speech-input-area"),
  btnRecord: document.getElementById("btn-record"),
  btnCantSpeak: document.getElementById("btn-cant-speak"),
  speechTranscript: document.getElementById("speech-transcript"),
  btnCheckAnswer: document.getElementById("btn-check-answer"),
  feedbackPanel: document.getElementById("feedback-panel"),
  feedbackTitle: document.getElementById("feedback-title"),
  diffOutput: document.getElementById("diff-output"),
  feedbackExplanation: document.getElementById("feedback-explanation"),
  nativeBox: document.getElementById("native-box"),
  nativeText: document.getElementById("native-text"),
  btnNextExercise: document.getElementById("btn-next-exercise"),
  chatHistory: document.getElementById("chat-history"),
  chatUserInput: document.getElementById("chat-user-input"),
  btnSendChat: document.getElementById("btn-send-chat"),
  chatFeedback: document.getElementById("chat-feedback"),
  btnFinishUnit: document.getElementById("btn-finish-unit"),
  notebookEntries: document.getElementById("notebook-entries"),
  reviewContainer: document.getElementById("review-container"),
  peekModal: document.getElementById("peek-modal"),
  peekBody: document.getElementById("peek-body")
};

// Inicialización
document.addEventListener("DOMContentLoaded", () => {
  registerServiceWorker();
  setupTabs();
  setupEventListeners();
  updateBadges();
  renderNotebook();
  renderReviews();
  loadCourse(el.langSelector.value);
});

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

function setupTabs() {
  el.tabs.forEach(btn => {
    btn.addEventListener("click", () => {
      el.tabs.forEach(b => b.classList.remove("active"));
      el.tabContents.forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });
}

async function loadCourse(path) {
  try {
    const res = await fetch(path);
    state.course = await res.json();
    state.currentUnitIndex = 0;
    renderUnitTheory();
  } catch (err) {
    el.unitTitle.textContent = "Error cargando el paquete de idioma.";
  }
}

// FASE 1: Renderizar Plano Teórico
function renderUnitTheory() {
  const unit = state.course.unidades[state.currentUnitIndex];
  el.unitTag.textContent = `Unidad ${state.currentUnitIndex + 1}`;
  el.unitTitle.textContent = unit.titulo;
  el.stepIndicator.textContent = "Fase 1: Plano";

  el.phaseTheory.classList.remove("hidden");
  el.phaseExercise.classList.add("hidden");
  el.phaseConversation.classList.add("hidden");

  el.theoryRule.textContent = unit.teoria.regla_clave;
  el.verbInfinitive.textContent = unit.teoria.tabla_verbo.infinitivo.toUpperCase();

  el.verbTableBody.innerHTML = unit.teoria.tabla_verbo.conjugaciones.map(c => `
    <tr>
      <td>${c.persona}</td>
      <td><span class="root-part">${unit.teoria.tabla_verbo.raiz}</span><span class="ending-part">${c.terminacion}</span></td>
      <td>${c.ejemplo}</td>
    </tr>
  `).join("");

  el.connectorsList.innerHTML = unit.teoria.conectores.map(con => `
    <div class="connector-card">
      <strong>${con.palabra}</strong>
      <span>${con.funcion}</span>
      <p>"${con.uso}"</p>
    </div>
  `).join("");
}

function saveUnitToNotebook(unit) {
  const exists = state.notebook.some(item => item.id === unit.id && item.idioma === state.course.idioma_nombre);
  if (!exists) {
    state.notebook.push({
      id: unit.id,
      idioma: state.course.idioma_nombre,
      titulo: unit.titulo,
      teoria: unit.teoria
    });
    localStorage.setItem("lc_notebook", JSON.stringify(state.notebook));
    updateBadges();
    renderNotebook();
  }
}

// FASE 2: Renderizar Ejercicios
function startExercises() {
  const unit = state.course.unidades[state.currentUnitIndex];
  saveUnitToNotebook(unit);
  state.currentExerciseIndex = 0;

  el.phaseTheory.classList.add("hidden");
  el.phaseExercise.classList.remove("hidden");
  renderCurrentExercise();
}

function renderCurrentExercise() {
  stopSpeechRecognition();
  const unit = state.course.unidades[state.currentUnitIndex];
  const ex = unit.ejercicios[state.currentExerciseIndex];

  el.stepIndicator.textContent = `Fase 2: Práctica (${state.currentExerciseIndex + 1}/${unit.ejercicios.length})`;
  el.exerciseProgress.textContent = `Ejercicio ${state.currentExerciseIndex + 1} de ${unit.ejercicios.length}`;
  el.feedbackPanel.classList.add("hidden");
  el.btnCheckAnswer.classList.remove("hidden");
  el.userAnswer.value = "";
  state.spokenText = "";
  el.speechTranscript.textContent = "Pulsa el micrófono y repite la frase en voz alta...";

  // Reset visual
  el.audioControls.classList.add("hidden");
  el.moldBox.classList.add("hidden");
  el.textInputArea.classList.add("hidden");
  el.speechInputArea.classList.add("hidden");

  // 1. DICTADO (con alternativa si "No puedo escuchar")
  if (ex.tipo === "dictado") {
    if (state.cantListenMode) {
      el.exerciseTypeBadge.textContent = "🔇 Modo Silencio (Construcción)";
      el.exercisePrompt.textContent = "Audio desactivado temporalmente. Corrige o completa la frase usando los conectores vistos:";
      el.moldBox.textContent = `Pista estructural: ${ex.solucion.replace(/[aeiouáéíóú]/gi, "_")}`;
      el.moldBox.classList.remove("hidden");
      el.textInputArea.classList.remove("hidden");
    } else {
      el.exerciseTypeBadge.textContent = "🎧 Dictado Auditivo";
      el.exercisePrompt.textContent = "Escucha atentamente y escribe exactamente lo que oyes:";
      el.audioControls.classList.remove("hidden");
      el.textInputArea.classList.remove("hidden");
      speakText(ex.audio_texto, 1.0);
    }
  }
  // 2. PRONUNCIACIÓN (con alternativa si "No puedo hablar")
  else if (ex.tipo === "pronunciacion") {
    if (state.cantSpeakMode) {
      el.exerciseTypeBadge.textContent = "🙊 Modo Sin Voz (Escritura Activa)";
      el.exercisePrompt.textContent = `Micrófono desactivado. Escribe de memoria esta frase cuidando tildes y puntuación: "${ex.audio_texto}"`;
      if (!state.cantListenMode) {
        el.audioControls.classList.remove("hidden");
      }
      el.textInputArea.classList.remove("hidden");
    } else {
      el.exerciseTypeBadge.textContent = "🎙️ Pronunciación Activa";
      el.exercisePrompt.textContent = `Escucha y repite en voz alta: "${ex.audio_texto}"`;
      if (!state.cantListenMode) {
        el.audioControls.classList.remove("hidden");
      }
      el.speechInputArea.classList.remove("hidden");
    }
  }
  // 3. MOLDE ESTRUCTURAL
  else if (ex.tipo === "molde") {
    el.exerciseTypeBadge.textContent = "🧩 Construcción por Molde";
    el.exercisePrompt.textContent = ex.prompt;
    el.moldBox.textContent = `Molde: ${ex.molde}`;
    el.moldBox.classList.remove("hidden");
    el.textInputArea.classList.remove("hidden");
  }
}

// Síntesis de Voz (TTS nativo)
function speakText(text, rate = 1.0) {
  if (state.cantListenMode || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = state.course.idioma_codigo;
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}

// Gestión robusta del Reconocimiento de Voz (STT)
function toggleSpeechRecognition() {
  if (state.isRecording) {
    stopSpeechRecognition();
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    el.speechTranscript.innerHTML = `<span style="color:var(--error)">⚠️ Este navegador no soporta reconocimiento de voz web (común en Opera/Firefox). Usa Chrome/Edge o pulsa <strong>"No puedo hablar ahora"</strong>.</span>`;
    return;
  }

  try {
    // Limpia cualquier instancia previa colgada
    if (state.activeRecognition) {
      state.activeRecognition.abort();
    }

    const recognition = new SpeechRecognition();
    state.activeRecognition = recognition;
    recognition.lang = state.course.idioma_codigo;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
      state.isRecording = true;
      el.btnRecord.classList.add("recording");
      el.btnRecord.textContent = "🛑 Escuchando... (Pulsa para detener)";
      el.speechTranscript.textContent = "Habla ahora...";
    };

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      state.spokenText = transcript;
      el.speechTranscript.textContent = `Captado: "${transcript}"`;
    };

    recognition.onerror = (event) => {
      state.isRecording = false;
      el.btnRecord.classList.remove("recording");
      el.btnRecord.textContent = "🎤 Reintentar Micrófono";

      const errorMessages = {
        "not-allowed": "Permiso de micrófono denegado. Revisa el candado en la barra de direcciones o usa 'No puedo hablar ahora'.",
        "no-speech": "No se detectó voz. Acércate al micro e inténtalo de nuevo.",
        "network": "Error de red del servicio de voz del navegador (Opera GX suele bloquear la API de voz de Google). Prueba en Chrome o usa 'No puedo hablar ahora'."
      };
      el.speechTranscript.innerHTML = `<span style="color:var(--warning)">⚠️ ${errorMessages[event.error] || "Error de micrófono (" + event.error + ")."}</span>`;
    };

    recognition.onend = () => {
      state.isRecording = false;
      el.btnRecord.classList.remove("recording");
      el.btnRecord.textContent = "🎤 Pulsar y Hablar";
    };

    recognition.start();
  } catch (e) {
    state.isRecording = false;
    el.speechTranscript.textContent = "No se pudo iniciar el micrófono. Usa el botón de escritura alternativa.";
  }
}

function stopSpeechRecognition() {
  if (state.activeRecognition) {
    try {
      state.activeRecognition.abort();
    } catch (e) {}
    state.activeRecognition = null;
  }
  state.isRecording = false;
  el.btnRecord.classList.remove("recording");
  el.btnRecord.textContent = "🎤 Pulsar y Hablar";
}

function normalize(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:]/g, "")
    .trim();
}

// FASE 3: Diagnóstico de Errores Inteligente
function checkAnswer() {
  stopSpeechRecognition();
  const unit = state.course.unidades[state.currentUnitIndex];
  const ex = unit.ejercicios[state.currentExerciseIndex];

  const isVoiceActive = ex.tipo === "pronunciacion" && !state.cantSpeakMode;
  const rawInput = isVoiceActive ? state.spokenText : el.userAnswer.value;

  if (!rawInput.trim()) {
    alert(isVoiceActive ? "Graba tu voz primero o pulsa 'No puedo hablar ahora'." : "Escribe tu respuesta antes de comprobar.");
    return;
  }

  const userNorm = normalize(rawInput);
  const solNorm = normalize(ex.solucion);
  const isCorrect = userNorm === solNorm;

  el.btnCheckAnswer.classList.add("hidden");
  el.feedbackPanel.classList.remove("hidden", "correct", "incorrect");

  if (isCorrect) {
    el.feedbackPanel.classList.add("correct");
    el.feedbackTitle.textContent = "✅ ¡Exacto!";
    el.diffOutput.innerHTML = `<span class="word-ok">${ex.solucion}</span>`;
    el.feedbackExplanation.textContent = ex.explicacion_error || "Estructura y ortografía correctas.";
  } else {
    el.feedbackPanel.classList.add("incorrect");
    el.feedbackTitle.textContent = "❌ Hay diferencias — Revisa el diagnóstico:";
    el.diffOutput.innerHTML = generateWordDiff(rawInput, ex.solucion);
    el.feedbackExplanation.textContent = ex.explicacion_error || "Compara tu respuesta con la solución esperada.";
    addToReviewQueue(ex);
  }

  if (ex.version_nativa) {
    el.nativeBox.classList.remove("hidden");
    el.nativeText.textContent = ex.version_nativa;
  } else {
    el.nativeBox.classList.add("hidden");
  }
}

function generateWordDiff(userStr, solStr) {
  const userWords = userStr.trim().split(/\s+/);
  const solWords = solStr.trim().split(/\s+/);

  const userHtml = userWords.map((w, i) => {
    const match = solWords[i] && normalize(w) === normalize(solWords[i]);
    return `<span class="${match ? "word-ok" : "word-err"}">${w}</span>`;
  }).join(" ");

  return `
    <div><strong>Tu respuesta:</strong> ${userHtml}</div>
    <div style="margin-top:6px;"><strong>Correcto:</strong> <span class="word-ok">${solStr}</span></div>
  `;
}

function addToReviewQueue(ex) {
  const exists = state.reviewQueue.some(item => item.solucion === ex.solucion);
  if (!exists) {
    state.reviewQueue.push({
      prompt: ex.prompt || "Escribe o pronuncia esta estructura correctamente:",
      solucion: ex.solucion,
      explicacion: ex.explicacion_error || "",
      version_nativa: ex.version_nativa || ""
    });
    localStorage.setItem("lc_reviews", JSON.stringify(state.reviewQueue));
    updateBadges();
    renderReviews();
  }
}

function nextExercise() {
  const unit = state.course.unidades[state.currentUnitIndex];
  if (state.currentExerciseIndex + 1 < unit.ejercicios.length) {
    state.currentExerciseIndex++;
    renderCurrentExercise();
  } else {
    startConversationPhase();
  }
}

// FASE 4: Simulación de Conversación
function startConversationPhase() {
  const unit = state.course.unidades[state.currentUnitIndex];
  el.stepIndicator.textContent = "Fase 3: Conversación";
  el.phaseExercise.classList.add("hidden");
  el.phaseConversation.classList.remove("hidden");
  el.chatFeedback.classList.add("hidden");
  el.btnFinishUnit.classList.add("hidden");

  el.chatHistory.innerHTML = `<div class="chat-msg bot">${unit.conversacion.pregunta_inicial}</div>`;
  speakText(unit.conversacion.pregunta_inicial, 1.0);
}

function handleChatSubmit() {
  const unit = state.course.unidades[state.currentUnitIndex];
  const msg = el.chatUserInput.value.trim();
  if (!msg) return;

  el.chatHistory.innerHTML += `<div class="chat-msg user">${msg}</div>`;
  el.chatUserInput.value = "";

  const usedConnector = unit.teoria.conectores.some(c => normalize(msg).includes(normalize(c.palabra)));

  setTimeout(() => {
    el.chatHistory.innerHTML += `<div class="chat-msg bot">${unit.conversacion.respuesta_bot}</div>`;
    el.chatFeedback.classList.remove("hidden");
    el.chatFeedback.innerHTML = `
      <strong>Análisis de naturalidad:</strong><br/>
      ${usedConnector ? "✅ Has usado un conector de la unidad para dar cohesión." : "💡 Consejo: Intenta unir tus ideas usando conectores como <em>" + unit.teoria.conectores.map(c => c.palabra).join(", ") + "</em>."}<br/><br/>
      <strong>Ejemplo de respuesta nativa:</strong> "${unit.conversacion.ejemplo_nativo}"
    `;
    el.btnFinishUnit.classList.remove("hidden");
  }, 400);
}

function renderNotebook() {
  if (state.notebook.length === 0) {
    el.notebookEntries.innerHTML = `<p class="empty-state">Aún no has guardado ninguna unidad. Completa el plano teórico de la Lección Activa.</p>`;
    return;
  }

  el.notebookEntries.innerHTML = state.notebook.map(entry => `
    <div class="card" style="background: var(--bg);">
      <span class="tag">${entry.idioma}</span>
      <h3>${entry.titulo}</h3>
      <p class="highlight-box" style="margin-bottom:1rem;">${entry.teoria.regla_clave}</p>
      <p><strong>Verbo clave:</strong> ${entry.teoria.tabla_verbo.infinitivo} (${entry.teoria.tabla_verbo.conjugaciones.map(c => c.persona + ": " + entry.teoria.tabla_verbo.raiz + c.terminacion).join(" | ")})</p>
      <p style="margin-top:0.5rem;"><strong>Conectores:</strong> ${entry.teoria.conectores.map(c => c.palabra).join(", ")}</p>
    </div>
  `).join("");
}

function renderReviews() {
  if (state.reviewQueue.length === 0) {
    el.reviewContainer.innerHTML = `<p class="empty-state">No tienes errores pendientes de repaso. ¡Buen trabajo!</p>`;
    return;
  }

  el.reviewContainer.innerHTML = state.reviewQueue.map((item, idx) => `
    <div class="card" style="background: var(--bg);">
      <p><strong>Reto:</strong> ${item.prompt}</p>
      <details style="margin-top:0.75rem;">
        <summary style="cursor:pointer; color: var(--accent);">Ver solución y explicación</summary>
        <p style="margin-top:0.5rem; color: var(--success); font-weight:700;">${item.solucion}</p>
        <p style="font-size:0.9rem; color: var(--text-muted);">${item.explicacion}</p>
      </details>
      <button class="btn-outline" style="margin-top:0.75rem;" onclick="removeReview(${idx})">✓ Ya la domino (Quitar)</button>
    </div>
  `).join("");
}

window.removeReview = function(index) {
  state.reviewQueue.splice(index, 1);
  localStorage.setItem("lc_reviews", JSON.stringify(state.reviewQueue));
  updateBadges();
  renderReviews();
};

function updateBadges() {
  el.notebookCount.textContent = state.notebook.length;
  el.reviewCount.textContent = state.reviewQueue.length;
}

function setupEventListeners() {
  el.btnStartPractice.addEventListener("click", startExercises);
  el.btnPlayNormal.addEventListener("click", () => {
    const ex = state.course.unidades[state.currentUnitIndex].ejercicios[state.currentExerciseIndex];
    speakText(ex.audio_texto, 1.0);
  });
  el.btnPlaySlow.addEventListener("click", () => {
    const ex = state.course.unidades[state.currentUnitIndex].ejercicios[state.currentExerciseIndex];
    speakText(ex.audio_texto, 0.72);
  });

  // Botones situacionales: No puedo escuchar / No puedo hablar
  el.btnCantListen.addEventListener("click", () => {
    state.cantListenMode = true;
    window.speechSynthesis.cancel();
    renderCurrentExercise();
  });

  el.btnCantSpeak.addEventListener("click", () => {
    state.cantSpeakMode = true;
    stopSpeechRecognition();
    renderCurrentExercise();
  });

  el.btnRecord.addEventListener("click", toggleSpeechRecognition);
  el.btnCheckAnswer.addEventListener("click", checkAnswer);
  el.btnNextExercise.addEventListener("click", nextExercise);
  el.btnSendChat.addEventListener("click", handleChatSubmit);
  el.btnFinishUnit.addEventListener("click", () => {
    state.cantListenMode = false;
    state.cantSpeakMode = false;
    alert("¡Unidad completada! Ya tienes toda la teoría en tu Cuaderno Vivo.");
    renderUnitTheory();
  });

  document.getElementById("btn-toggle-notebook-peek").addEventListener("click", () => {
    el.peekBody.innerHTML = el.notebookEntries.innerHTML;
    el.peekModal.classList.remove("hidden");
  });
  document.getElementById("btn-close-peek").addEventListener("click", () => {
    el.peekModal.classList.add("hidden");
  });

  document.getElementById("btn-clear-data").addEventListener("click", () => {
    if (confirm("¿Borrar todo el progreso guardado en el cuaderno y repasos?")) {
      localStorage.clear();
      state.notebook = [];
      state.reviewQueue = [];
      updateBadges();
      renderNotebook();
      renderReviews();
    }
  });
}