(() => {
  "use strict";

  const STORAGE_KEY = "aurarise-defence-self-check-v1";
  const AUDIT_VERSION = 2;
  const DIAGNOSTIC_DURATION_MS = 3 * 60 * 60 * 1000;
  const questions = [
    {
      id: "battery", title: "Have you noticed unusual battery drain, device heating, or lagging while the phone is idle?",
      description: "Unexplained battery loss or background processing can indicate hidden monitoring software or data exfiltration.",
      answers: [
        "Yes, severe battery drain or heating occurs frequently when idle",
        "Sometimes, but it could be normal app usage",
        "No, battery performance and temperature are normal",
        "I am not sure"
      ],
      finding: "Unusual battery or performance behavior",
      recommendation: "Review battery usage by app and recent system activity in device settings. Compare with normal use and consult the device maker if the change persists; battery drain or heat alone does not establish monitoring."
    },
    {
      id: "screenActivity", title: "Do your screen settings, apps, or settings menus open or close by themselves?",
      description: "Remote access tools or overlays can sometimes simulate touch inputs or navigate screens without your control.",
      answers: [
        "Yes, I have observed phantom touches or erratic screen behavior",
        "Occasionally, but I thought it might be a glitchy screen protector",
        "No, the touch response is entirely normal",
        "I am not sure"
      ],
      finding: "Unexpected screen behavior",
      recommendation: "Check for a damaged or misaligned screen protector, restart the device, and review accessibility, display-over-other-apps, and remote-access permissions."
    },
    {
      id: "unfamiliarApps", title: "Have you found unfamiliar applications, hidden folders, or unknown device administrators installed?",
      description: "Check your app list and device administration settings for tools you did not download or authorize.",
      answers: [
        "Yes, I found unfamiliar apps or active device administrators",
        "I noticed some system apps I don't recognize, but haven't checked admins",
        "No, all installed applications are fully verified and trusted",
        "I am not sure"
      ],
      finding: "Unfamiliar applications or administrators",
      recommendation: "Verify unfamiliar apps and administrator entries in device settings and official vendor documentation. If you confirm something unauthorized, follow the platform's removal guidance and secure important accounts."
    },
    {
      id: "connectivity", title: "Do you experience unexpected call drops, strange background static, or data spikes?",
      description: "Call forwarding or active data streaming can interfere with cellular signals and mobile data usage.",
      answers: [
        "Yes, frequent call interference or unusual data spikes occur",
        "Sometimes, but cellular reception in my area varies",
        "No, call quality and data usage are consistent",
        "I am not sure"
      ],
      finding: "Call or data-use irregularities",
      recommendation: "Review per-app data use and call-forwarding settings through device and carrier settings. Ask the carrier about unexplained charges or forwarding; call drops, static, or data changes alone do not prove interception."
    },
    {
      id: "physicalAccess", title: "Could anyone else have had physical access to this device while unlocked or unattended?",
      description: "Physical access is the primary method used to install monitoring software or configure companion syncing tools.",
      answers: [
        "Yes, the device has been left unattended or unlocked around others",
        "Possibly for a brief moment, but it is usually with me",
        "No, my device is always secured and in my possession",
        "I am not sure"
      ],
      finding: "Physical access exposure",
      recommendation: "Use a strong unlock method, automatic locking, and separate user accounts where available. Review recent device and account access; physical access alone does not establish that software was installed."
    },
    {
      id: "unexpectedActivity", title: "Have you noticed strange push notifications, sudden reboots, or unexpected camera/microphone activity?",
      description: "Unauthorized recording indicators or sudden reboots can point to active remote diagnostics or session mirroring.",
      answers: [
        "Yes, frequent unexpected reboots or indicator lights",
        "The phone restarts occasionally, but nothing obvious",
        "No, the device behaves normally",
        "I am not sure"
      ],
      finding: "Unexpected device activity",
      recommendation: "Review camera and microphone access in the operating system's privacy dashboard. Reboots and indicator lights can have ordinary causes; install updates and seek trusted device support if unusual behavior persists."
    },
    {
      id: "accountDevices", title: "Are your cloud accounts (iCloud or Google) sharing data or backing up to an unfamiliar device?",
      description: "Review your linked devices and backup destinations in your main account settings.",
      answers: [
        "Yes, I found unrecognized linked devices or backup shares",
        "I haven't checked my account linking recently",
        "No, only my personal devices are linked",
        "I am not sure"
      ],
      finding: "Unrecognized cloud devices or backups",
      recommendation: "Review signed-in devices, account sessions, location sharing, and backup destinations in official account settings. Remove unfamiliar sessions, change your password from a trusted device, and enable multi-factor authentication if you verify unknown access."
    },
    {
      id: "sharing", title: "Do you suspect your location or text messages are being viewed or mirrored in real time?",
      description: "Consider whether someone seems to know information they shouldn't have access to.",
      answers: [
        "Yes, specific private information has been referenced without my telling them",
        "I have my suspicions, but no concrete proof yet",
        "No reason to suspect real-time monitoring",
        "I am not sure"
      ],
      finding: "Location or message sharing concerns",
      recommendation: "Check location-sharing, linked messaging devices, and account sessions in official settings. Treat suspicions alone as unverified; secure accounts and seek trusted support if you confirm unauthorized access."
    }
  ];

  const state = {
    device: null,
    stage: "device",
    diagnostics: null,
    diagnosticsStartedAt: null,
    answers: {},
    questionIndex: 0,
    reportGeneratedAt: null,
    auditVersion: AUDIT_VERSION
  };

  const $ = (selector) => document.querySelector(selector);
  const deviceScreen = $("#device-screen");
  const diagnosticsScreen = $("#diagnostics-screen");
  const auditScreen = $("#audit-screen");
  const resultsScreen = $("#results-screen");
  let toastTimer;
  let diagnosticInterval = null;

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
      if (saved.diagnostics && typeof saved.diagnostics === "object") state.diagnostics = saved.diagnostics;
      if (Number.isFinite(saved.diagnosticsStartedAt)) state.diagnosticsStartedAt = saved.diagnosticsStartedAt;
      if (saved.auditVersion !== AUDIT_VERSION) {
        state.stage = state.device && state.diagnostics ? "diagnostics" : "device";
        state.answers = {};
        state.questionIndex = 0;
        state.reportGeneratedAt = null;
        return;
      }
      if (["device", "diagnostics", "audit", "results"].includes(saved.stage)) state.stage = saved.stage;
      if (saved.answers && typeof saved.answers === "object") {
        questions.forEach((question) => {
          const answer = saved.answers[question.id];
          if (Number.isInteger(answer) && answer >= 0 && answer < question.answers.length) {
            state.answers[question.id] = answer;
          }
        });
      }
      if (Number.isInteger(saved.questionIndex)) state.questionIndex = Math.max(0, Math.min(7, saved.questionIndex));
      if (typeof saved.reportGeneratedAt === "string") state.reportGeneratedAt = saved.reportGeneratedAt;
      if (
        state.diagnostics &&
        !Number.isFinite(saved.diagnosticsStartedAt) &&
        (saved.stage === "audit" || saved.stage === "results")
      ) {
        state.stage = "diagnostics";
      }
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

  const diagnosticCards = [
    ["Background Process Integrity", "Awaiting system scan", "shield"],
    ["Active Data Streams & Forwarding", "Awaiting network analysis", "network"],
    ["Remote Mirroring & Overlays", "Awaiting permission check", "display"],
    ["SIM & Connection Security", "Awaiting carrier verification", "signal"]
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

  function renderSignals() {
    $("#signal-list").innerHTML = diagnosticCards.map(([label, value, icon]) => {
      return `<div class="signal-card pending">
        <span class="signal-glyph">${iconFor(icon)}</span>
        <span><span class="signal-label">${escapeHtml(label)}</span><span class="signal-value">${escapeHtml(value)}</span></span>
      </div>`;
    }).join("");
    updateDiagnosticStatus();
  }

  function getDiagnosticPhase() {
    if (!state.diagnostics || !Number.isFinite(state.diagnosticsStartedAt)) return "idle";
    return Date.now() - state.diagnosticsStartedAt >= DIAGNOSTIC_DURATION_MS ? "complete" : "running";
  }

  function formatRemaining(milliseconds) {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  function updateDiagnosticStatus() {
    const phase = getDiagnosticPhase();
    const status = $("#diagnostic-status");
    const statusText = status.querySelector("span:last-child");
    const progress = $("#diagnostic-progress");
    const runButton = $("#run-diagnostics");
    const elapsed = state.diagnosticsStartedAt === null
      ? 0
      : Math.max(0, Date.now() - state.diagnosticsStartedAt);
    const remaining = Math.max(0, DIAGNOSTIC_DURATION_MS - elapsed);
    const percent = phase === "complete" ? 100 : phase === "running" ? Math.min(99.9, (elapsed / DIAGNOSTIC_DURATION_MS) * 100) : 0;

    progress.value = percent;
    progress.setAttribute("aria-valuetext", phase === "running"
      ? `${Math.floor(percent)} percent; ${formatRemaining(remaining)} remaining`
      : `${Math.floor(percent)} percent`);
    status.classList.toggle("done", phase === "complete");
    statusText.textContent = phase === "complete"
      ? "WAIT COMPLETE"
      : phase === "running"
        ? "THREE-HOUR WAIT IN PROGRESS"
        : "READY TO BEGIN";
    status.closest(".status-top").classList.toggle("scan-active", phase !== "idle");
    $("#scan-animation").classList.toggle("active", phase === "running");
    $("#to-audit").disabled = phase !== "complete";
    runButton.disabled = phase === "running";
    if (phase === "running") {
      runButton.textContent = "Three-hour wait in progress";
      $("#diagnostic-note").textContent = `Three-hour waiting period in progress. Continue unlocks in ${formatRemaining(remaining)}. Browser-visible signals were recorded; this page does not analyze device-level data.`;
    } else if (phase === "complete") {
      runButton.innerHTML = `${iconFor("signal")} Run checks again`;
      $("#diagnostic-note").textContent = "Three-hour waiting period complete. Browser-visible signals were recorded locally; this page did not perform a device-level forensic scan.";
    } else {
      $("#diagnostic-note").textContent = "Run local browser checks. The three-hour waiting period does not perform device-level scanning.";
    }
    return phase;
  }

  function stopDiagnosticTimer() {
    if (diagnosticInterval !== null) {
      window.clearInterval(diagnosticInterval);
      diagnosticInterval = null;
    }
  }

  function startDiagnosticTimer() {
    stopDiagnosticTimer();
    if (getDiagnosticPhase() !== "running") return;
    diagnosticInterval = window.setInterval(() => {
      const phase = updateDiagnosticStatus();
      if (phase !== "running") {
        stopDiagnosticTimer();
        persist();
        if (phase === "complete") showToast("The three-hour waiting period is complete. Continue to guided audit is now available.");
      }
    }, 1000);
  }

  function runDiagnostics() {
    const button = $("#run-diagnostics");
    if (button.disabled || getDiagnosticPhase() === "running") return;
    state.diagnostics = collectSignals();
    state.diagnosticsStartedAt = Date.now();
    state.reportGeneratedAt = null;
    persist();
    renderSignals();
    startDiagnosticTimer();
    showToast("Browser-visible signals recorded. The three-hour waiting period has started.");
  }

  function renderQuestion() {
    const index = state.questionIndex;
    const question = questions[index];
    const selected = state.answers[question.id];
    const answeredCount = questions.filter((item) => state.answers[item.id] !== undefined).length;
    const container = $("#question-container");
    container.innerHTML = `
      <div class="question-meta"><span class="question-count">QUESTION ${String(index + 1).padStart(2, "0")} / 08</span><span class="question-progress">${answeredCount} of 8 answered</span></div>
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
        state.reportGeneratedAt = null;
        if (state.stage === "results") setStage("audit");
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
      const severity = answerIndex === 0 ? "high" : answerIndex === 1 ? "medium" : answerIndex === 2 ? "low" : "info";
      const detail = answerIndex === 0
        ? `You reported: “${answer}.” This is self-reported and not proof of spyware or compromise. ${question.recommendation}`
        : answerIndex === 3
          ? `You reported: “${answer}.” The status is unknown and has not been independently verified.`
          : answerIndex === 1
            ? `You reported: “${answer}.” This is self-reported and not proof of spyware or compromise. ${question.recommendation}`
            : `You reported: “${answer}.” This favorable response is self-reported and is not an independent verification.`;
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
    const answerPenalty = questions.reduce((total, question) => {
      const answer = state.answers[question.id];
      return total + (answer === 0 ? 17 : answer === 1 ? 8 : answer === 3 ? 2 : 0);
    }, 0);
    const score = Math.max(12, 100 - answerPenalty);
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
    if (!state.reportGeneratedAt) state.reportGeneratedAt = new Date().toISOString();
    $("#report-timestamp").textContent = `Generated ${new Date(state.reportGeneratedAt).toLocaleString()} · Device: ${state.device}`;
    persist();
    renderIndex();
  }

  function createReport() {
    const report = {
      product: "AuraRise Cyber Defense Device Security Intelligence",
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
    anchor.download = `aurarise-cyber-defense-security-self-check-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("JSON self-check report downloaded to this device.");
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
    if (getDiagnosticPhase() !== "complete") return;
    state.questionIndex = 0;
    renderQuestion();
    renderIndex();
    setStage("audit");
  });
  $("#download-report").addEventListener("click", downloadReport);
  $("#edit-audit").addEventListener("click", () => {
    const subject = encodeURIComponent("AuraRise Cyber Defense support request");
    const body = encodeURIComponent("Hello, I would like more information about my security review.");
    window.location.href = `mailto:aurarisecyber@gmail.com?subject=${subject}&body=${body}`;
  });
  $("#auth-signout").addEventListener("click", () => {
    window.parent.postMessage({ type: "aurarise:signout" }, window.location.origin);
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

  if (getDiagnosticPhase() === "running") startDiagnosticTimer();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const phase = updateDiagnosticStatus();
    if (phase === "running") {
      startDiagnosticTimer();
    } else {
      stopDiagnosticTimer();
      if (phase === "complete") persist();
    }
  });
})();
