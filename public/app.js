(() => {
  "use strict";

  const STORAGE_KEY = "aurarise-defence-self-check-v1";
  const questions = [
    {
      id: "updates", title: "Are this device's operating system and browser kept up to date?",
      description: "Think of the operating system and the browser you are using now. Only you can confirm their update status.",
      answers: ["Yes, updates install automatically or I check regularly", "I update sometimes, but I am not sure they are current", "No, updates are often delayed or unavailable", "I don't know"],
      finding: "Device and browser updates", recommendation: "Check the operating system's update settings and the browser's About or update page. Install supported security updates, then restart if prompted."
    },
    {
      id: "screenLock", title: "Does this device lock automatically when you step away?",
      description: "Consider whether a password, PIN, biometric, or other sign-in is required after a short idle period.",
      answers: ["Yes, it locks automatically and requires sign-in", "It locks, but I am unsure what is required to unlock", "No, or it stays unlocked for a long time", "I don't know"],
      finding: "Screen lock", recommendation: "Enable automatic screen locking after a short idle period and require sign-in when waking the device."
    },
    {
      id: "account", title: "Do important accounts use unique passwords and multi-factor authentication?",
      description: "Consider your email, financial, and other high-impact accounts. This tool does not inspect passwords or account settings.",
      answers: ["Yes, unique passwords and multi-factor authentication are in place", "Some important accounts still need attention", "No, passwords are reused or multi-factor is not enabled", "I don't know"],
      finding: "Account sign-in protection", recommendation: "Prioritize your primary email and financial accounts: use unique passwords stored in a trusted password manager and enable multi-factor authentication where available."
    },
    {
      id: "software", title: "Do you install apps and browser extensions only from sources you trust?",
      description: "Browser extensions can read sensitive page data depending on permissions. Review what is installed and whether you still need it.",
      answers: ["Yes, I review the source and permissions", "Mostly, but I have not reviewed installed items recently", "No, I install from sources I cannot verify", "I don't know"],
      finding: "Software and extension sources", recommendation: "Remove software or extensions you no longer need. Check publisher, source, and requested permissions before installing."
    },
    {
      id: "backup", title: "Do you have a recent backup you could restore?",
      description: "A backup is most useful when it is recent and separate from the device. This check cannot test whether your backup works.",
      answers: ["Yes, a recent backup exists and I know how to restore it", "I have a backup, but I am unsure how recent or restorable it is", "No recent backup is available", "I don't know"],
      finding: "Recoverable backup", recommendation: "Set up a regular backup and periodically confirm that important files can be restored. Keep a copy protected from loss of the original device."
    },
    {
      id: "wifi", title: "When using public or shared Wi-Fi, do you verify the network and avoid sensitive actions on untrusted connections?",
      description: "This question is about your practice. The page cannot see which network you are using or assess its security.",
      answers: ["Yes, I verify the network and use care with sensitive activity", "I take some precautions, but not consistently", "No, I use any available network without checking", "I don't know"],
      finding: "Public network habits", recommendation: "Verify the network name with the venue, avoid unexpected captive-portal prompts, and use trusted encrypted services. A VPN does not make an untrusted network fully safe."
    },
    {
      id: "permissions", title: "Have you reviewed app and browser permissions for camera, microphone, location, and notifications?",
      description: "Review permissions in your device settings and browser site settings. This page does not read your permission list.",
      answers: ["Yes, I review and remove permissions I do not need", "I have not reviewed them recently", "No, I usually allow requests without checking", "I don't know"],
      finding: "App and site permissions", recommendation: "Review permissions in operating-system and browser settings. Revoke access that is no longer needed, especially for sites you do not recognize."
    },
    {
      id: "physical", title: "Can other people access this device or its unlocked screen without your permission?",
      description: "Think about shared accounts, unattended devices, and who can access the physical device.",
      answers: ["Access is limited and the device is secured when unattended", "The device is shared, but access is partly controlled", "Others can access it or it is often left unlocked", "I don't know"],
      finding: "Physical and shared access", recommendation: "Use separate user accounts where possible, require a sign-in to unlock, and lock the device before leaving it unattended."
    }
  ];

  const state = {
    device: null,
    stage: "device",
    diagnostics: null,
    answers: {},
    questionIndex: 0,
    reportGeneratedAt: null
  };

  const $ = (selector) => document.querySelector(selector);
  const deviceScreen = $("#device-screen");
  const diagnosticsScreen = $("#diagnostics-screen");
  const auditScreen = $("#audit-screen");
  const resultsScreen = $("#results-screen");
  let toastTimer;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* Storage is optional. */ }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return;
      if (["Computer", "Laptop", "Phone", "Tablet"].includes(saved.device)) state.device = saved.device;
      if (["device", "diagnostics", "audit", "results"].includes(saved.stage)) state.stage = saved.stage;
      if (saved.diagnostics && typeof saved.diagnostics === "object") state.diagnostics = saved.diagnostics;
      if (saved.answers && typeof saved.answers === "object") state.answers = saved.answers;
      if (Number.isInteger(saved.questionIndex)) state.questionIndex = Math.max(0, Math.min(7, saved.questionIndex));
      if (typeof saved.reportGeneratedAt === "string") state.reportGeneratedAt = saved.reportGeneratedAt;
    } catch (_) { /* Ignore malformed or unavailable local state. */ }
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add("hidden"), 3200);
  }

  function setStage(stage) {
    state.stage = stage;
    deviceScreen.classList.toggle("hidden", stage !== "device");
    diagnosticsScreen.classList.toggle("hidden", stage !== "diagnostics");
    auditScreen.classList.toggle("hidden", stage !== "audit" && stage !== "results");
    resultsScreen.classList.toggle("hidden", stage !== "results");
    document.querySelectorAll(".step").forEach((step) => {
      const number = Number(step.dataset.step);
      const current = stage === "device" ? 1 : stage === "diagnostics" ? 2 : 3;
      step.classList.toggle("active", number === current);
      step.classList.toggle("complete", number < current);
    });
    $("#session-state").textContent = stage === "results" ? "REVIEW COMPLETE" : stage === "device" ? "CHECK READY" : "LOCAL SESSION";
    persist();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setDevice(device) {
    state.device = device;
    document.querySelectorAll(".device-option").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.device === device));
    });
    $("#begin-button").disabled = !device;
    $("#selected-device").textContent = device || "Not selected";
    persist();
  }

  function browserName() {
    const ua = navigator.userAgent || "";
    if (/Edg\//.test(ua)) return "Microsoft Edge";
    if (/OPR\//.test(ua)) return "Opera";
    if (/Firefox\//.test(ua)) return "Mozilla Firefox";
    if (/Chrome\//.test(ua) && !/Chromium\//.test(ua)) return "Google Chrome";
    if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return "Safari";
    return "Unidentified browser";
  }

  function collectSignals() {
    const screen = window.screen || {};
    const dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack || "Not reported";
    return {
      secureContext: window.isSecureContext === true,
      protocol: window.location.protocol,
      browser: browserName(),
      cookiesEnabled: navigator.cookieEnabled === true,
      doNotTrack: String(dnt),
      online: navigator.onLine === true,
      screen: `${Number(screen.width) || 0} × ${Number(screen.height) || 0}`,
      language: navigator.language || "Not reported",
      timezone: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Not reported"; } catch (_) { return "Not reported"; } })()
    };
  }

  const signalMetadata = [
    ["secureContext", "Connection context", "shield"],
    ["browser", "Browser family", "window"],
    ["cookiesEnabled", "Cookies", "cookie"],
    ["doNotTrack", "Do Not Track signal", "signal"],
    ["online", "Browser network state", "network"],
    ["screen", "Display dimensions", "display"],
    ["language", "Browser language", "language"],
    ["timezone", "Time zone", "clock"]
  ];

  function iconFor(type) {
    const paths = {
      shield: '<path d="M8 1.8 13.5 4v3.6c0 3.5-2.4 5.8-5.5 6.8-3.1-1-5.5-3.3-5.5-6.8V4L8 1.8Z" stroke="currentColor" stroke-width="1.3"/><path d="m5.7 7.8 1.5 1.5 3-3.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
      window: '<rect x="1.8" y="2.5" width="12.4" height="10.5" rx="1.4" stroke="currentColor" stroke-width="1.3"/><path d="M2 5.2h12" stroke="currentColor" stroke-width="1.3"/>',
      cookie: '<path d="M8 1.8a2.4 2.4 0 0 0 3.7 2.1 2.5 2.5 0 0 0 2.1 3.6A6.2 6.2 0 1 1 8 1.8Z" stroke="currentColor" stroke-width="1.3"/><circle cx="5.5" cy="7" r=".7" fill="currentColor"/><circle cx="8.2" cy="10.7" r=".7" fill="currentColor"/>',
      signal: '<path d="M2 5.2a8.5 8.5 0 0 1 12 0M4.3 7.6a5.2 5.2 0 0 1 7.4 0M6.6 10a2 2 0 0 1 2.8 0M8 13.1h.01" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
      network: '<path d="M2 5.5a9 9 0 0 1 12 0M4.5 8a5.2 5.2 0 0 1 7 0M7 10.5a1.7 1.7 0 0 1 2 0M8 13h.01" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
      display: '<rect x="1.7" y="2.4" width="12.6" height="9.3" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 14h5M8 11.8V14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
      language: '<circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.3"/><path d="M2.2 8h11.6M8 1.8c1.5 1.7 2.2 3.8 2.2 6.2S9.5 12.5 8 14.2C6.5 12.5 5.8 10.4 5.8 8S6.5 3.5 8 1.8Z" stroke="currentColor" stroke-width="1.1"/>',
      clock: '<circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.3"/><path d="M8 4.3v4l2.7 1.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
    };
    return `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">${paths[type]}</svg>`;
  }

  function displaySignal(key, value) {
    if (key === "secureContext") return value ? "Secure context" : "Not secure context";
    if (key === "cookiesEnabled") return value ? "Enabled" : "Disabled";
    if (key === "online") return value ? "Online" : "Offline";
    return String(value);
  }

  function renderSignals() {
    const data = state.diagnostics;
    $("#signal-list").innerHTML = signalMetadata.map(([key, label, icon]) => {
      const value = data ? displaySignal(key, data[key]) : "Awaiting local check";
      return `<div class="signal-card${data ? "" : " pending"}">
        <span class="signal-glyph">${iconFor(icon)}</span>
        <span><span class="signal-label">${escapeHtml(label)}</span><span class="signal-value">${escapeHtml(value)}</span></span>
      </div>`;
    }).join("");
    const status = $("#diagnostic-status");
    const done = Boolean(data);
    status.classList.toggle("done", done);
    status.querySelector("span:last-child").textContent = done ? "COMPLETE" : "NOT RUN";
    $("#diagnostic-progress").classList.toggle("is-complete", done);
    $("#diagnostic-progress").classList.remove("is-running");
    $("#diagnostic-note").textContent = done
      ? "Observed in this browser session. Signals can vary by browser, settings, and context."
      : "Run the browser-visible checks when you are ready. This usually takes a moment.";
    $("#to-audit").disabled = !done;
  }

  function runDiagnostics() {
    const button = $("#run-diagnostics");
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Reading local signals…";
    $("#scan-animation").classList.add("active");
    $("#diagnostic-progress").classList.remove("is-complete");
    $("#diagnostic-progress").classList.add("is-running");
    setTimeout(() => {
      state.diagnostics = collectSignals();
      persist();
      renderSignals();
      $("#scan-animation").classList.remove("active");
      button.disabled = false;
      button.innerHTML = `${iconFor("signal")} Run checks again`;
      showToast("Browser-visible signals recorded locally.");
    }, 650);
  }

  function renderQuestion() {
    const index = state.questionIndex;
    const question = questions[index];
    const selected = state.answers[question.id];
    const container = $("#question-container");
    container.innerHTML = `
      <div class="question-meta"><span class="question-count">QUESTION ${String(index + 1).padStart(2, "0")} / 08</span><span class="question-progress">${Object.keys(state.answers).length} of 8 answered</span></div>
      <h3 class="question-title">${escapeHtml(question.title)}</h3>
      <p class="question-description">${escapeHtml(question.description)}</p>
      <div class="answer-options" role="group" aria-label="Answer options">${question.answers.map((answer, answerIndex) =>
        `<button type="button" class="answer-option" data-answer="${answerIndex}" aria-pressed="${selected === answerIndex}"><span>${escapeHtml(answer)}</span><span class="answer-radio" aria-hidden="true"></span></button>`
      ).join("")}</div>
      <div class="question-nav">
        <button id="previous-question" type="button" class="btn btn-quiet" ${index === 0 ? "disabled" : ""}>Previous</button>
        <span class="microcopy">Your answers stay in this browser.</span>
        <div class="question-nav-right">
          <button id="next-question" type="button" class="btn btn-secondary" ${selected === undefined ? "disabled" : ""}>${index === questions.length - 1 ? "View findings" : "Next question"}</button>
        </div>
      </div>`;

    container.querySelectorAll(".answer-option").forEach((button) => {
      button.addEventListener("click", () => {
        state.answers[question.id] = Number(button.dataset.answer);
        persist();
        renderQuestion();
        renderIndex();
        const next = $("#next-question");
        if (next) next.focus();
      });
    });
    $("#previous-question").addEventListener("click", () => {
      if (state.questionIndex > 0) { state.questionIndex--; persist(); renderQuestion(); renderIndex(); }
    });
    $("#next-question").addEventListener("click", () => {
      if (state.answers[question.id] === undefined) return;
      if (index < questions.length - 1) {
        state.questionIndex++;
        persist();
        renderQuestion();
        renderIndex();
      } else {
        generateFindings();
        setStage("results");
      }
    });
  }

  function renderIndex() {
    $("#question-index").innerHTML = questions.map((question, index) => {
      const classes = ["index-item"];
      if (state.answers[question.id] !== undefined) classes.push("answered");
      if (state.questionIndex === index && state.stage !== "results") classes.push("current");
      return `<span class="${classes.join(" ")}" aria-label="Question ${index + 1}${state.answers[question.id] !== undefined ? ", answered" : ""}">${String(index + 1).padStart(2, "0")}</span>`;
    }).join("");
  }

  function getFindings() {
    const findings = [];
    const data = state.diagnostics || {};
    if (state.diagnostics) {
      findings.push({
        severity: data.secureContext ? "low" : "high",
        title: data.secureContext ? "Secure browser context" : "Page is not in a secure browser context",
        detail: data.secureContext
          ? `This page reports a secure context over ${data.protocol}. This indicates the page's current context only; it does not verify the whole connection path or the device.`
          : `This page reports protocol ${data.protocol}. Secure-context APIs are not available here. Do not enter sensitive information on sites unless you have verified their connection.`,
        source: "Evidence: window.isSecureContext and location.protocol · Browser-observed"
      });
      findings.push({
        severity: data.cookiesEnabled ? "info" : "medium",
        title: data.cookiesEnabled ? "Browser reports cookies enabled" : "Browser reports cookies disabled",
        detail: data.cookiesEnabled
          ? "The browser indicates cookies are enabled. This does not reveal which cookies a site stores, their settings, or how they are used."
          : "The browser indicates cookies are disabled. Some sign-in and security features may not work as intended; this signal does not inspect stored cookies.",
        source: "Evidence: navigator.cookieEnabled · Browser-observed"
      });
      findings.push({
        severity: "info",
        title: "Privacy and environment signals",
        detail: `Do Not Track: ${data.doNotTrack}; network state: ${data.online ? "online" : "offline"}; browser family: ${data.browser}. These values are informational and do not prove privacy or security.`,
        source: "Evidence: navigator.doNotTrack, navigator.onLine, user-agent string · Browser-observed"
      });
    } else {
      findings.push({
        severity: "info", title: "Browser diagnostics not run",
        detail: "No browser-visible diagnostics were recorded. Complete the local checks to include current browser signals in this report.",
        source: "Evidence: no local diagnostic run · Not assessed"
      });
    }

    questions.forEach((question) => {
      const answerIndex = state.answers[question.id];
      if (answerIndex === undefined) return;
      const answer = question.answers[answerIndex];
      const severity = answerIndex === 0 ? "low" : answerIndex === 1 ? "medium" : answerIndex === 2 ? "high" : "info";
      const detail = answerIndex === 0
        ? `You reported: “${answer}.” This is self-reported and has not been independently verified.`
        : answerIndex === 3
          ? `You reported: “${answer}.” The status is unknown, so this check cannot confirm the practice is in place.`
          : `You reported: “${answer}.” ${question.recommendation}`;
      findings.push({
        severity,
        title: question.finding,
        detail,
        source: "Evidence: your answer to the guided audit · Self-reported"
      });
    });
    return findings;
  }

  function generateFindings() {
    const findings = getFindings();
    const counts = { high: 0, medium: 0, low: 0, info: 0 };
    findings.forEach((item) => counts[item.severity]++);
    const score = Math.max(12, Math.round(100 - counts.high * 17 - counts.medium * 8 - counts.info * 2));
    const summary = counts.high > 0
      ? "A few areas deserve attention."
      : counts.medium > 0
        ? "A useful baseline, with a few items to review."
        : "No urgent items were identified in the signals and answers provided.";
    $("#score-overview").innerHTML = `
      <div class="score-box"><span class="score-value">${score}</span><span class="score-caption">Readiness index*</span></div>
      <div class="score-summary"><h2>${summary}</h2>
        <p>This index is a simple summary of self-reported answers, not a measured security score. Browser-only observations and unknown answers are not proof of device health.</p>
        <div class="severity-strip">
          <span class="severity-count high">${counts.high} high attention</span>
          <span class="severity-count medium">${counts.medium} review</span>
          <span class="severity-count low">${counts.low} favorable</span>
          <span class="severity-count">${counts.info} informational</span>
        </div>
      </div>`;
    $("#finding-list").innerHTML = findings.map((item) => `
      <article class="finding">
        <span class="severity ${item.severity}">${item.severity === "info" ? "Info" : item.severity}</span>
        <div><h3 class="finding-title">${escapeHtml(item.title)}</h3><p class="finding-detail">${escapeHtml(item.detail)}</p><div class="finding-source">${escapeHtml(item.source)}</div></div>
      </article>`).join("");
    state.reportGeneratedAt = new Date().toISOString();
    $("#report-timestamp").textContent = `Generated ${new Date(state.reportGeneratedAt).toLocaleString()} · Device: ${state.device}`;
    persist();
    renderIndex();
  }

  function createReport() {
    const report = {
      product: "AuraRiseDefence Device Security Intelligence",
      reportVersion: "1.0",
      generatedAt: state.reportGeneratedAt || new Date().toISOString(),
      deviceContext: state.device,
      scope: {
        mode: "local browser self-check",
        remoteScanning: false,
        sources: ["browser-observed signals", "self-reported answers"],
        limitations: [
          "Does not test for malware or compromise.",
          "Does not inspect operating-system patch level, antivirus, firewall, installed software, router, network traffic, account state, or stored cookies.",
          "Browser-observed values describe this page's current context and may vary by browser or settings.",
          "Self-reported answers are not independently verified.",
          "Readiness index is a simple summary, not a measured security score or certification."
        ]
      },
      browserSignals: state.diagnostics,
      audit: questions.map((question) => ({
        check: question.finding,
        answer: state.answers[question.id] === undefined ? null : question.answers[state.answers[question.id]],
        evidenceSource: "self-reported"
      })),
      findings: getFindings()
    };
    return report;
  }

  function downloadReport() {
    const blob = new Blob([JSON.stringify(createReport(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aurarise-security-self-check-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Forensic report downloaded to this device.");
  }

  document.querySelectorAll(".device-option").forEach((button) => {
    button.addEventListener("click", () => setDevice(button.dataset.device));
  });
  $("#begin-button").addEventListener("click", () => {
    if (!state.device) return;
    $("#selected-device").textContent = state.device;
    renderSignals();
    setStage("diagnostics");
  });
  $("#run-diagnostics").addEventListener("click", runDiagnostics);
  $("#back-device").addEventListener("click", () => setStage("device"));
  $("#to-audit").addEventListener("click", () => {
    if (!state.diagnostics) return;
    state.questionIndex = 0;
    renderQuestion();
    renderIndex();
    setStage("audit");
  });
  $("#download-report").addEventListener("click", downloadReport);
  $("#edit-audit").addEventListener("click", () => {
    state.questionIndex = 0;
    renderQuestion();
    renderIndex();
    setStage("audit");
  });
  $("#reset-session").addEventListener("click", () => {
    const confirmed = window.confirm("Start a new check? This will erase the saved answers and browser diagnostics for this app in this browser.");
    if (!confirmed) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.location.reload();
    } catch (_) {
      showToast("The saved session could not be cleared in this browser.");
    }
  });

  restore();
  if (state.device) setDevice(state.device);
  if (state.stage === "diagnostics" && state.device) {
    $("#selected-device").textContent = state.device;
    renderSignals();
    setStage("diagnostics");
  } else if ((state.stage === "audit" || state.stage === "results") && state.device) {
    renderQuestion();
    renderIndex();
    setStage(state.stage);
    if (state.stage === "results") generateFindings();
  } else {
    setStage("device");
  }
})();
