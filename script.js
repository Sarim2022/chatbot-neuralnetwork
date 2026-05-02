/**
 * Browser-side chatbot (standalone; mirrors intents.json for training parity).
 * Entry: handleUserInput(message) → bot reply string.
 */

(function () {
  "use strict";

  /**
   * Copy of intents.json as a JS object (keep in sync if you edit the JSON).
   * Extra intents: "time" and "date" use live values instead of static text.
   */
  const INTENTS = {
    intents: [
      {
        tag: "greeting",
        patterns: ["Hi", "Hello", "Hey"],
        responses: ["Hello!", "Hi there!"],
      },
      {
        tag: "goodbye",
        patterns: ["Bye", "See you"],
        responses: ["Goodbye!", "See you later!"],
      },
      {
        tag: "name",
        patterns: ["what is your name", "who are you"],
        responses: ["I am your AI assistant"],
      },
      {
        tag: "help",
        patterns: ["help me", "what can you do"],
        responses: ["I can chat with you and answer basic questions"],
      },
      {
        tag: "time",
        patterns: [
          "what time",
          "what is the time",
          "current time",
          "tell me the time",
          "time is it",
          "clock",
        ],
        responses: [],
      },
      {
        tag: "date",
        patterns: [
          "what date",
          "what is the date",
          "today's date",
          "whats the date",
          "what's the date",
          "which day is it",
          "what day is it",
        ],
        responses: [],
      },
    ],
  };

  /** Remembered user name for "what is my name" (session memory). */
  let storedUserName = null;

  function normalizeInput(message) {
    return message.trim().toLowerCase();
  }

  function randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function formatDynamicTime() {
    const now = new Date();
    return `The current time is ${now.toLocaleTimeString(undefined, {
      hour12: true,
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    })}.`;
  }

  function formatDynamicDate() {
    const now = new Date();
    return `Today's date is ${now.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })}.`;
  }

  /**
   * Parse "my name is …" / "call me …" and store first capture.
   * @returns {string|null} immediate reply if a name was stored
   */
  function tryLearnUserName(raw) {
    const patterns = [
      /my\s+name\s+is\s+(.+)/i,
      /call\s+me\s+(.+)/i,
      /i\s+am\s+called\s+(.+)/i,
    ];
    for (const re of patterns) {
      const m = raw.match(re);
      if (m && m[1]) {
        let name = m[1].trim();
        name = name.replace(/[.!?]+$/u, "").split(/\s+/).slice(0, 4).join(" ");
        if (name.length > 0) {
          storedUserName = name;
          return `Nice to meet you, ${storedUserName}! I'll remember that.`;
        }
      }
    }
    return null;
  }

  const GET_BOT_FALLBACK = "I didn't understand that. Try asking something else!";

  /**
   * Extra small-talk, math, time, and date handling (runs before JSON intent patterns).
   * Time strings use 12-hour clock only.
   */
  function getBotResponse(msg) {
    msg = String(msg).toLowerCase();

    if (msg.includes("hi") || msg.includes("hello") || msg.includes("hey")) {
      return "Hello! How can I help you?";
    }

    if (msg.includes("how are you")) {
      return "I'm doing great! Thanks for asking 😊";
    }

    if (msg.includes("+") || msg.includes("-") || msg.includes("*") || msg.includes("/")) {
      try {
        const result = eval(msg.replace(/[^0-9+\-*/().]/g, ""));
        return "The answer is " + result;
      } catch {
        return "I couldn't calculate that";
      }
    }

    if (msg.includes("time")) {
      return (
        "Current time is " +
        new Date().toLocaleTimeString(undefined, {
          hour12: true,
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    }

    if (msg.includes("date")) {
      return "Today is " + new Date().toDateString();
    }

    return GET_BOT_FALLBACK;
  }

  /**
   * Core chatbot logic: normalized matching + intents + fallback.
   * @param {string} message raw user text
   * @returns {string} bot reply (empty if input should be ignored)
   */
  function handleUserInput(message) {
    const raw = typeof message === "string" ? message : "";
    const trimmed = raw.trim();
    if (!trimmed) return "";

    const t = normalizeInput(trimmed);

    const learned = tryLearnUserName(trimmed);
    if (learned) return learned;

    if (
      /\b(what\s+is\s+my\s+name|what'?s\s+my\s+name|whats\s+my\s+name|do\s+you\s+know\s+my\s+name)\b/i.test(
        trimmed
      )
    ) {
      return storedUserName
        ? `Your name is ${storedUserName}.`
        : "You haven't told me your name yet. Try saying \"My name is …\"";
    }

    const smart = getBotResponse(trimmed);
    if (smart !== GET_BOT_FALLBACK) return smart;

    for (const block of INTENTS.intents) {
      const hit = block.patterns.some((p) => t.includes(p.toLowerCase()));
      if (!hit) continue;

      if (block.tag === "time") return formatDynamicTime();
      if (block.tag === "date") return formatDynamicDate();

      if (block.responses && block.responses.length > 0) {
        return randomChoice(block.responses);
      }
    }

    return GET_BOT_FALLBACK;
  }

  // --- UI wiring (unchanged behavior: typing row, scroll, timestamps, fade-in) ---

  const chatBody = document.getElementById("chatBody");
  const messagesEl = document.getElementById("messages");
  const placeholder = document.getElementById("placeholder");
  const input = document.getElementById("messageInput");
  const sendBtn = document.getElementById("sendBtn");
  const typingRow = document.getElementById("typingRow");

  function formatClock(d = new Date()) {
    return d.toLocaleTimeString(undefined, {
      hour12: true,
      hour: "numeric",
      minute: "2-digit",
    });
  }

  /** Shrink layout to visible viewport when the on-screen keyboard opens (mobile). */
  function syncViewportHeight() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-vh", `${Math.round(h)}px`);
  }

  function scrollChatToBottom() {
    requestAnimationFrame(() => {
      chatBody.scrollTo({
        top: chatBody.scrollHeight,
        behavior: "smooth",
      });
    });
  }

  function hidePlaceholder() {
    placeholder.classList.add("hidden");
  }

  function appendMessage(role, text) {
    hidePlaceholder();

    const row = document.createElement("div");
    row.className = `msg-row ${role}`;

    const wrap = document.createElement("div");
    wrap.className = "msg-wrap";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;

    const timeEl = document.createElement("div");
    timeEl.className = "msg-time";
    timeEl.textContent = formatClock();

    wrap.appendChild(bubble);
    wrap.appendChild(timeEl);
    row.appendChild(wrap);
    messagesEl.appendChild(row);

    scrollChatToBottom();
  }

  function showTypingIndicator() {
    typingRow.hidden = false;
    scrollChatToBottom();
  }

  function hideTypingIndicator() {
    typingRow.hidden = true;
  }

  /** UX spec: delay between 500ms and 800ms */
  function typingDelay() {
    const ms = 500 + Math.random() * 300;
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function onUserSend(userText) {
    if (!userText.trim()) return;

    appendMessage("user", userText.trim());
    input.value = "";

    showTypingIndicator();
    await typingDelay();
    hideTypingIndicator();

    const reply = handleUserInput(userText);
    if (reply) appendMessage("bot", reply);
  }

  function onSend() {
    onUserSend(input.value);
  }

  sendBtn.addEventListener("click", onSend);

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  });

  input.addEventListener("focusin", () => {
    syncViewportHeight();
    requestAnimationFrame(() => {
      scrollChatToBottom();
      requestAnimationFrame(scrollChatToBottom);
    });
  });

  syncViewportHeight();
  window.addEventListener("resize", syncViewportHeight);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncViewportHeight);
    window.visualViewport.addEventListener("scroll", syncViewportHeight);
  }

  // Allow console / tests
  window.handleUserInput = handleUserInput;
  window.getBotResponse = getBotResponse;
})();
