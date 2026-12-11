const state = {
  course: null,
  activeUnit: null,
  activeNode: null,
  currentExerciseIndex: 0,
  spokenText: "",
  isRecording: false,
  activeRecognition: null,
  cantSpeakMode: false,
  cantListenMode: false,
  completedNodes: JSON.parse(localStorage.getItem("lc_completed") || "[]"),
  notebook: JSON.parse(localStorage.getItem("lc_notebook") || "[]"),
  reviewQueue: JSON.parse(localStorage.getItem("lc_reviews") || "[]")
};

const el = {
  langSelector: document.getElementById("language-selector"),
  mainTabs: document.getElementById("main-tabs"),
  tabs: document.querySelectorAll(".tab-btn"),
  tabContents: document.querySelectorAll(".tab-content"),
  roadmapContainer: document.getElementById("roadmap-container"),
  activeLessonView: document.getElementById("active-lesson-view"),
  lessonProgressFill: document.getElementById("lesson-progress-fill"),
  lessonStepLabel: document.getElementById("lesson-step-label"),
  notebookCount: document.getElementById("notebook-count"),
  reviewCount: document.getElementById("review-count"),
  phaseExercise: document.getElementById("phase-exercise"),
  phaseConversation: document.getElementById("phase-conversation"),
  exerciseTypeBadge: document.getElementById("exercise-type-badge"),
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
  btnFinishNode: document.getElementById("btn-finish-node"),
  notebookEntries: document.getElementById("notebook-entries"),
  reviewContainer: document.getElementById("review-container"),
  guideModal: document.getElementById("guide-modal"),
  guideModalTitle: document.getElementById("guide-modal-title"),
  guideModalBody: document.getElementById("guide-modal-body")
};

document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  setupTabs();
  setupEventListeners();
  updateBadges();
  renderNotebook();
  renderReviews();
  loadCourse(el.langSelector.value);
});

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
  const res = await fetch(path);
  state.course = await res.json();
  renderRoadmap();
}

// === RENDERIZADO DE LA RUTA TIPO DUOLINGO ===
function renderRoadmap() {
  el.roadmapContainer.innerHTML = "";
  let foundFirstIncomplete = false;

  state.course.secciones.forEach(sec => {
    const secDiv = document.createElement("div");
    secDiv.innerHTML = `<div class="section-divider">${sec.titulo}</div>`;

    sec.unidades.forEach(unit => {
      const banner = document.createElement("div");
      banner.className = "unit-banner";
      banner.style.background = unit.color || "#3b82f6";
      banner.innerHTML = `
        <div>
          <h2>${unit.titulo}</h2>
          <p>${unit.descripcion}</p>
        </div>
        <button class="btn-guide">📖 Guía</button>
      `;
      banner.querySelector(".btn-guide").addEventListener("click", () => openUnitGuide(unit));
      secDiv.appendChild(banner);

      const pathDiv = document.createElement("div");
      pathDiv.className = "nodes-path";

      unit.nodos.forEach(node => {
        const isCompleted = state.completedNodes.includes(node.id);
        let status = "locked";
        if (isCompleted) {
          status = "completed";
        } else if (!foundFirstIncomplete) {
          status = "current";
          foundFirstIncomplete = true;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "node-wrapper";
        wrapper.innerHTML = `
          ${status === "current" ? `<div class="node-tooltip">EMPEZAR</div>` : ""}
          <button class="node-btn ${status}" ${status === "locked" ? "disabled" : ""}>
            ${status === "completed" ? "✓" : status === "locked" ? "🔒" : node.icono}
          </button>
          <span class="node-label">${node.titulo}</span>
        `;

        if (status !== "locked") {
          wrapper.querySelector(".node-btn").addEventListener("click", () => startNode(unit, node));
        }
        pathDiv.appendChild(wrapper);
      });

      secDiv.appendChild(pathDiv);
    });

    el.roadmapContainer.appendChild(secDiv);
  });
}

// === ABRIR GUÍA / PLANO TEÓRICO DE LA UNIDAD ===
function openUnitGuide(unit) {
  saveUnitToNotebook(unit);
  el.guideModalTitle.textContent = `📐 ${unit.titulo}`;
  el.guideModalBody.innerHTML = `
    <p class="highlight-box">${unit.teoria.regla_clave}</p>
    <h4>Verbo Clave: ${unit.teoria.tabla_verbo.infinitivo.toUpperCase()}</h4>
    <table class="conj-table">
      <thead><tr><th>Persona</th><th>Forma</th><th>Ejemplo</th></tr></thead>
      <tbody>
        ${unit.teoria.tabla_verbo.conjugaciones.map(c => `
          <tr>
            <td>${c.persona}</td>
            <td><span class="root-part">${unit.teoria.tabla_verbo.raiz}</span><span class="ending-part">${c.terminacion}</span></td>
            <td>${c.ejemplo}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <h4>🔗 Conectores</h4>
    ${unit.teoria.conectores.map(con => `
      <div style="margin-bottom:0.6rem; padding:0.6rem; background:var(--bg); border-radius:8px;">
        <strong style="color:var(--accent);">${con.palabra}</strong> <small style="color:var(--warning);">(${con.funcion})</small>
        <p style="font-size:0.88rem; color:var(--text-muted);">"${con.uso}"</p>
      </div>
    `).join("")}
  `;
  el.guideModal.classList.remove("hidden");
}

function saveUnitToNotebook(unit) {
  const exists = state.notebook.some(item => item.id === unit.id && item.idioma === state.course.idioma_nombre);
  if (!exists) {
    state.notebook.push({ id: unit.id, idioma: state.course.idioma_nombre, titulo: unit.titulo, teoria: unit.teoria });
    localStorage.setItem("lc_notebook", JSON.stringify(state.notebook));
    updateBadges();
    renderNotebook();
  }
}

// === INICIAR UN NODO ===
function startNode(unit, node) {
  saveUnitToNotebook(unit);
  state.activeUnit = unit;
  state.activeNode = node;
  state.currentExerciseIndex = 0;

  document.getElementById("path-view").classList.remove("active");
  el.mainTabs.classList.add("hidden");
  el.activeLessonView.classList.remove("hidden");

  if (node.tipo === "conversacion") {
    updateProgressBar(1, 1);
    startConversationPhase();
  } else {
    el.phaseConversation.classList.add("hidden");
    el.phaseExercise.classList.remove("hidden");
    renderCurrentExercise();
  }
}

function exitLesson() {
  stopSpeechRecognition();
  window.speechSynthesis.cancel();
  el.activeLessonView.classList.add("hidden");
  el.mainTabs.classList.remove("hidden");
  document.getElementById("path-view").classList.add("active");
  renderRoadmap();
}

function updateProgressBar(current, total) {
  const pct = Math.round((current / total) * 100);
  el.lessonProgressFill.style.width = `${pct}%`;
  el.lessonStepLabel.textContent = `${current}/${total}`;
}

function renderCurrentExercise() {
  stopSpeechRecognition();
  const list = state.activeNode.ejercicios;
  const ex = list[state.currentExerciseIndex];

  updateProgressBar(state.currentExerciseIndex + 1, list.length);
  el.feedbackPanel.classList.add("hidden");
  el.btnCheckAnswer.classList.remove("hidden");
  el.userAnswer.value = "";
  state.spokenText = "";
  el.speechTranscript.textContent = "Pulsa el micrófono y repite la frase en voz alta...";

  el.audioControls.classList.add("hidden");
  el.moldBox.classList.add("hidden");
  el.textInputArea.classList.add("hidden");
  el.speechInputArea.classList.add("hidden");

  if (ex.tipo === "dictado") {
    if (state.cantListenMode) {
      el.exerciseTypeBadge.textContent = "🔇 Modo Silencio";
      el.exercisePrompt.textContent = "Audio desactivado. Completa la frase:";
      el.moldBox.textContent = `Pista: ${ex.solucion.replace(/[aeiouáéíóú]/gi, "_")}`;
      el.moldBox.classList.remove("hidden");
      el.textInputArea.classList.remove("hidden");
    } else {
      el.exerciseTypeBadge.textContent = "🎧 Dictado Auditivo";
      el.exercisePrompt.textContent = "Escucha atentamente y escribe lo que oyes:";
      el.audioControls.classList.remove("hidden");
      el.textInputArea.classList.remove("hidden");
      speakText(ex.audio_texto, 1.0);
    }
  } else if (ex.tipo === "pronunciacion") {
    if (state.cantSpeakMode) {
      el.exerciseTypeBadge.textContent = "🙊 Modo Sin Voz";
      el.exercisePrompt.textContent = `Escribe esta frase de memoria: "${ex.audio_texto}"`;
      if (!state.cantListenMode) el.audioControls.classList.remove("hidden");
      el.textInputArea.classList.remove("hidden");
    } else {
      el.exerciseTypeBadge.textContent = "🎙️ Pronunciación Activa";
      el.exercisePrompt.textContent = `Repite en voz alta: "${ex.audio_texto}"`;
      if (!state.cantListenMode) el.audioControls.classList.remove("hidden");
      el.speechInputArea.classList.remove("hidden");
    }
  } else if (ex.tipo === "molde") {
    el.exerciseTypeBadge.textContent = "🧩 Construcción por Molde";
    el.exercisePrompt.textContent = ex.prompt;
    el.moldBox.textContent = `Molde: ${ex.molde}`;
    el.moldBox.classList.remove("hidden");
    el.textInputArea.classList.remove("hidden");
  }
}

function speakText(text, rate = 1.0) {
  if (state.cantListenMode || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.course.idioma_codigo;
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

function toggleSpeechRecognition() {
  if (state.isRecording) { stopSpeechRecognition(); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    el.speechTranscript.innerHTML = `<span style="color:var(--error)">⚠️ Navegador sin soporte de voz. Pulsa "No puedo hablar ahora".</span>`;
    return;
  }
  try {
    if (state.activeRecognition) state.activeRecognition.abort();
    const rec = new SR();
    state.activeRecognition = rec;
    rec.lang = state.course.idioma_codigo;
    rec.interimResults = true;
    rec.onstart = () => {
      state.isRecording = true;
      el.btnRecord.classList.add("recording");
      el.btnRecord.textContent = "🛑 Escuchando...";
      el.speechTranscript.textContent = "Habla ahora...";
    };
    rec.onresult = (e) => {
      let t = "";
      for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
      state.spokenText = t;
      el.speechTranscript.textContent = `Captado: "${t}"`;
    };
    rec.onerror = (e) => {
      state.isRecording = false;
      el.btnRecord.classList.remove("recording");
      el.btnRecord.textContent = "🎤 Reintentar Micrófono";
      el.speechTranscript.textContent = `Error (${e.error}). Usa 'No puedo hablar ahora' si persiste.`;
    };
    rec.onend = () => {
      state.isRecording = false;
      el.btnRecord.classList.remove("recording");
      el.btnRecord.textContent = "🎤 Pulsar y Hablar";
    };
    rec.start();
  } catch (e) {
    state.isRecording = false;
  }
}

function stopSpeechRecognition() {
  if (state.activeRecognition) { try { state.activeRecognition.abort(); } catch (e) {} state.activeRecognition = null; }
  state.isRecording = false;
  el.btnRecord.classList.remove("recording");
  el.btnRecord.textContent = "🎤 Pulsar y Hablar";
}

function normalize(str) {
  return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!.,;:]/g, "").trim();
}

function checkAnswer() {
  stopSpeechRecognition();
  const ex = state.activeNode.ejercicios[state.currentExerciseIndex];
  const isVoice = ex.tipo === "pronunciacion" && !state.cantSpeakMode;
  const rawInput = isVoice ? state.spokenText : el.userAnswer.value;

  if (!rawInput.trim()) return alert("Responde antes de comprobar.");

  const isCorrect = normalize(rawInput) === normalize(ex.solucion);
  el.btnCheckAnswer.classList.add("hidden");
  el.feedbackPanel.classList.remove("hidden", "correct", "incorrect");

  if (isCorrect) {
    el.feedbackPanel.classList.add("correct");
    el.feedbackTitle.textContent = "✅ ¡Exacto!";
    el.diffOutput.innerHTML = `<span class="word-ok">${ex.solucion}</span>`;
    el.feedbackExplanation.textContent = ex.explicacion_error || "Correcto.";
  } else {
    el.feedbackPanel.classList.add("incorrect");
    el.feedbackTitle.textContent = "❌ Revisa el diagnóstico:";
    el.diffOutput.innerHTML = generateWordDiff(rawInput, ex.solucion);
    el.feedbackExplanation.textContent = ex.explicacion_error || "";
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
  const uw = userStr.trim().split(/\s+/);
  const sw = solStr.trim().split(/\s+/);
  const html = uw.map((w, i) => `<span class="${sw[i] && normalize(w) === normalize(sw[i]) ? "word-ok" : "word-err"}">${w}</span>`).join(" ");
  return `<div><strong>Tú:</strong> ${html}</div><div style="margin-top:4px;"><strong>Correcto:</strong> <span class="word-ok">${solStr}</span></div>`;
}

function addToReviewQueue(ex) {
  if (!state.reviewQueue.some(item => item.solucion === ex.solucion)) {
    state.reviewQueue.push({ prompt: ex.prompt || "Construye esta frase:", solucion: ex.solucion, explicacion: ex.explicacion_error || "" });
    localStorage.setItem("lc_reviews", JSON.stringify(state.reviewQueue));
    updateBadges();
    renderReviews();
  }
}

function nextExercise() {
  if (state.currentExerciseIndex + 1 < state.activeNode.ejercicios.length) {
    state.currentExerciseIndex++;
    renderCurrentExercise();
  } else {
    completeCurrentNode();
  }
}

function startConversationPhase() {
  el.phaseExercise.classList.add("hidden");
  el.phaseConversation.classList.remove("hidden");
  el.chatFeedback.classList.add("hidden");
  el.btnFinishNode.classList.add("hidden");

  const conv = state.activeNode.conversacion;
  el.chatHistory.innerHTML = `<div class="chat-msg bot">${conv.pregunta_inicial}</div>`;
  speakText(conv.pregunta_inicial, 1.0);
}

function handleChatSubmit() {
  const msg = el.chatUserInput.value.trim();
  if (!msg) return;
  el.chatHistory.innerHTML += `<div class="chat-msg user">${msg}</div>`;
  el.chatUserInput.value = "";

  const conv = state.activeNode.conversacion;
  const usedConnector = state.activeUnit.teoria.conectores.some(c => normalize(msg).includes(normalize(c.palabra)));

  setTimeout(() => {
    el.chatHistory.innerHTML += `<div class="chat-msg bot">${conv.respuesta_bot}</div>`;
    el.chatFeedback.classList.remove("hidden");
    el.chatFeedback.innerHTML = `
      ${usedConnector ? "✅ Has usado un conector de la unidad." : "💡 Intenta incluir conectores como: " + state.activeUnit.teoria.conectores.map(c => c.palabra).join(", ")}<br/><br/>
      <strong>Ejemplo nativo:</strong> "${conv.ejemplo_nativo}"
    `;
    el.btnFinishNode.classList.remove("hidden");
  }, 350);
}

function completeCurrentNode() {
  if (!state.completedNodes.includes(state.activeNode.id)) {
    state.completedNodes.push(state.activeNode.id);
    localStorage.setItem("lc_completed", JSON.stringify(state.completedNodes));
  }
  exitLesson();
}

function renderNotebook() {
  if (!state.notebook.length) {
    el.notebookEntries.innerHTML = `<p class="empty-state">Abre la 📖 Guía de cualquier unidad o empieza una lección para llenar tu cuaderno.</p>`;
    return;
  }
  el.notebookEntries.innerHTML = state.notebook.map(entry => `
    <div class="card" style="background: var(--bg);">
      <span class="tag">${entry.idioma}</span>
      <h3>${entry.titulo}</h3>
      <p class="highlight-box">${entry.teoria.regla_clave}</p>
      <p><strong>Verbo:</strong> ${entry.teoria.tabla_verbo.infinitivo} (${entry.teoria.tabla_verbo.conjugaciones.map(c => c.persona + ": " + entry.teoria.tabla_verbo.raiz + c.terminacion).join(" | ")})</p>
      <p style="margin-top:0.4rem;"><strong>Conectores:</strong> ${entry.teoria.conectores.map(c => c.palabra).join(", ")}</p>
    </div>
  `).join("");
}

function renderReviews() {
  if (!state.reviewQueue.length) {
    el.reviewContainer.innerHTML = `<p class="empty-state">No tienes errores pendientes. ¡Buen trabajo!</p>`;
    return;
  }
  el.reviewContainer.innerHTML = state.reviewQueue.map((item, idx) => `
    <div class="card" style="background: var(--bg);">
      <p><strong>Reto:</strong> ${item.prompt}</p>
      <details style="margin-top:0.6rem;">
        <summary style="cursor:pointer; color: var(--accent);">Ver solución</summary>
        <p style="margin-top:0.4rem; color: var(--success); font-weight:700;">${item.solucion}</p>
        <p style="font-size:0.88rem; color: var(--text-muted);">${item.explicacion}</p>
      </details>
      <button class="btn-outline" style="margin-top:0.6rem;" onclick="removeReview(${idx})">✓ Dominada</button>
    </div>
  `).join("");
}

window.removeReview = (idx) => {
  state.reviewQueue.splice(idx, 1);
  localStorage.setItem("lc_reviews", JSON.stringify(state.reviewQueue));
  updateBadges();
  renderReviews();
};

function updateBadges() {
  el.notebookCount.textContent = state.notebook.length;
  el.reviewCount.textContent = state.reviewQueue.length;
}

function setupEventListeners() {
  document.getElementById("btn-exit-lesson").addEventListener("click", exitLesson);
  el.btnPlayNormal.addEventListener("click", () => speakText(state.activeNode.ejercicios[state.currentExerciseIndex].audio_texto, 1.0));
  el.btnPlaySlow.addEventListener("click", () => speakText(state.activeNode.ejercicios[state.currentExerciseIndex].audio_texto, 0.72));
  el.btnCantListen.addEventListener("click", () => { state.cantListenMode = true; window.speechSynthesis.cancel(); renderCurrentExercise(); });
  el.btnCantSpeak.addEventListener("click", () => { state.cantSpeakMode = true; stopSpeechRecognition(); renderCurrentExercise(); });
  el.btnRecord.addEventListener("click", toggleSpeechRecognition);
  el.btnCheckAnswer.addEventListener("click", checkAnswer);
  el.btnNextExercise.addEventListener("click", nextExercise);
  el.btnSendChat.addEventListener("click", handleChatSubmit);
  el.btnFinishNode.addEventListener("click", completeCurrentNode);

  document.getElementById("btn-toggle-notebook-peek").addEventListener("click", () => openUnitGuide(state.activeUnit));
  document.getElementById("btn-close-guide").addEventListener("click", () => el.guideModal.classList.add("hidden"));

  document.getElementById("btn-clear-data").addEventListener("click", () => {
    if (confirm("¿Reiniciar todo el progreso, nodos y cuaderno?")) {
      localStorage.clear();
      state.completedNodes = [];
      state.notebook = [];
      state.reviewQueue = [];
      updateBadges();
      renderNotebook();
      renderReviews();
      renderRoadmap();
    }
  });
}