import {
  deleteUploadedSessionCompat,
  fetchSessionsCompat,
  fetchTrajectoryCompat,
  getRuntimeMode,
  uploadFileCompat,
} from "./browser-runtime.js?v=8";

const I18N = {
  en: {
    brandSub: "Agent Trajectory Viewer",
    searchSteps: "Search prompts, tools, outputs, errors… (Press /)",
    openFile: "Open File",
    inspector: "Inspector",
    sessions: "Sessions",
    filterSessions: "Filter by title, project, model…",
    all: "All",
    emptyTitle: "Select or Drop an Agent Trajectory",
    emptyDesc: "Supports Codex (.jsonl / .jsonl.zst), Claude Code (.jsonl), and Antigravity transcripts.",
    timelineTitle: "Timeline",
    kindUser: "User",
    kindThinking: "Thinking",
    kindTool: "Tool",
    kindSubagent: "Subagent",
    kindAssistant: "Assistant",
    kindError: "Error",
    tabStream: "Stream",
    tabFlow: "Tools & Agents",
    tabAnalytics: "Analytics",
    filterAll: "All",
    filterDialogue: "Dialogue",
    filterTools: "Tools",
    filterThinking: "Thinking",
    filterSubagents: "Subagents",
    filterErrors: "Errors",
    expandAll: "Expand",
    collapseAll: "Collapse",
    stepInspector: "Inspector",
    formatted: "Formatted",
    rawJson: "Raw JSONL",
    inspectorEmpty: "Select any step or timeline segment to inspect inputs, outputs, diffs, and raw JSONL.",
    dropHint: "Drop Codex (.jsonl / .jsonl.zst), Claude (.jsonl), or JSON trajectory",
    turns: "Turns",
    steps: "Steps",
    tools: "Tools",
    errors: "Errors",
    tokens: "Tokens",
    duration: "Duration",
    cost: "Cost",
    noMatches: "No steps match current filter/search.",
    copy: "Copy",
    copied: "Copied",
    input: "Input",
    output: "Output",
    diff: "Diff / Patch",
    agentTopology: "Multi-Agent Actors",
    toolExecutions: "Tool Execution Log",
    tokenWaterfall: "Token Usage per Turn",
    toolBreakdown: "Tool Frequency & Errors",
    turnLatency: "Turn Latency & Context",
    tlTurnFocus: "Turn",
    tlFullTrace: "All",
    tlLanes: "Lanes",
    tlStrip: "Strip",
    sidebarDropHint: "Drop your own .jsonl / .jsonl.zst / .json file anywhere to inspect locally.",
    whereAreLogs: "Where are my agent logs?",
    parsingLocal: "Parsing trajectory…",
    parsingPrivacy: "Parsed locally in your browser — files never leave your machine.",
    diffExpandHint: "Expand inline · Full view in Inspector",
    shortcutsTitle: "Keyboard Shortcuts",
    scSearch: "Focus step search",
    scNextPrev: "Next / previous step",
    scToggleStep: "Expand / collapse selected step",
    scNextError: "Jump to next error",
    scTurnNav: "Previous / next turn",
    scSidebar: "Toggle sidebar",
    scInspector: "Toggle inspector",
    scHelp: "Show / hide shortcuts",
    deleteUpload: "Remove cached upload",
  },
  zh: {
    brandSub: "Agent 轨迹可视化工具",
    searchSteps: "搜索提示词、工具调用、输出、报错… (按 / 聚焦)",
    openFile: "打开文件",
    inspector: "详情面板",
    sessions: "会话列表",
    filterSessions: "按标题、项目、模型过滤…",
    all: "全部",
    emptyTitle: "选择或拖拽 Agent Trajectory 文件",
    emptyDesc: "原生支持 Codex (.jsonl / .jsonl.zst)、Claude Code (.jsonl) 与 Antigravity 轨迹日志。",
    timelineTitle: "执行时间线",
    kindUser: "用户",
    kindThinking: "思考",
    kindTool: "工具",
    kindSubagent: "子Agent",
    kindAssistant: "回复",
    kindError: "错误",
    tabStream: "轨迹流",
    tabFlow: "工具与多Agent",
    tabAnalytics: "Token 与耗时分析",
    filterAll: "全部",
    filterDialogue: "对话",
    filterTools: "仅工具",
    filterThinking: "仅思考",
    filterSubagents: "多Agent",
    filterErrors: "仅报错",
    expandAll: "全部展开",
    collapseAll: "全部折叠",
    stepInspector: "步骤检查器",
    formatted: "结构化视图",
    rawJson: "原始 JSONL",
    inspectorEmpty: "点击任意步骤、工具卡片或时间线色块，查看完整参数、输出、Diff 及原始 JSONL。",
    dropHint: "松开以加载 Codex (.jsonl / .jsonl.zst)、Claude (.jsonl) 或 JSON 轨迹",
    turns: "轮次",
    steps: "步骤数",
    tools: "工具调用",
    errors: "错误数",
    tokens: "总 Token",
    duration: "总耗时",
    cost: "费用",
    noMatches: "当前过滤或搜索条件下没有匹配的步骤。",
    copy: "复制",
    copied: "已复制",
    input: "输入参数",
    output: "返回结果",
    diff: "变更 Diff",
    agentTopology: "多 Agent 交互节点",
    toolExecutions: "工具调用全览",
    tokenWaterfall: "各轮次 Token 分布",
    toolBreakdown: "工具调用频次与错误率",
    turnLatency: "轮次耗时与上下文占用",
    tlTurnFocus: "聚焦单轮",
    tlFullTrace: "全局视图",
    tlLanes: "多泳道",
    tlStrip: "紧凑单行",
    sidebarDropHint: "将本地 .jsonl / .jsonl.zst / .json 日志拖到页面任意位置即可离线查看。",
    whereAreLogs: "Agent 日志文件在哪里？",
    parsingLocal: "正在解析轨迹…",
    parsingPrivacy: "文件仅在本地浏览器解析，不会上传到任何服务器。",
    diffExpandHint: "点击展开 · 右侧检查器可看完整 Diff",
    shortcutsTitle: "键盘快捷键",
    scSearch: "聚焦步骤搜索框",
    scNextPrev: "上一步 / 下一步",
    scToggleStep: "展开 / 折叠当前步骤",
    scNextError: "跳转到下一个报错",
    scTurnNav: "上一轮 / 下一轮",
    scSidebar: "展开 / 收起左侧栏",
    scInspector: "展开 / 收起详情面板",
    scHelp: "显示 / 隐藏快捷键说明",
    deleteUpload: "删除本地缓存",
  },
};

function detectDefaultLang() {
  const navLang = (navigator.language || "").toLowerCase();
  return navLang.startsWith("zh") ? "zh" : "en";
}

function detectDefaultTheme() {
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

const state = {
  lang: localStorage.getItem("tracelens_lang") || detectDefaultLang(),
  theme: localStorage.getItem("tracelens_theme") || detectDefaultTheme(),
  sessions: [],
  sessionFilter: "",
  agentFilter: "all",
  activeSessionId: null,
  trajectory: null,
  view: "stream",
  kindFilter: "all",
  searchQuery: "",
  searchMatches: [],
  searchMatchSet: new Set(),
  searchCursor: -1,
  selectedStepId: null,
  inspectorTab: "formatted",
  expandedTurns: new Set(),
  expandedSteps: new Set(),
  stepById: new Map(),
  searchTextByStepId: new Map(),
  tlMode: "all",
  tlLayout: "lanes",
  tlZoom: 1,
  activeTurnIndex: 0,
  errCursor: -1,
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function t(key) {
  return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
}

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(n) {
  if (n === null || n === undefined) return "—";
  return Number(n).toLocaleString();
}

function fmtCompact(n) {
  if (!n) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return String(n);
}

function fmtDuration(ms) {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const remS = Math.round(s % 60);
  if (m < 60) return `${m}m ${remS}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (h < 24) return `${h}h ${remM}m`;
  const d = Math.floor(h / 24);
  const remH = h % 24;
  return `${d}d ${remH}h`;
}

function fmtBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

function formatAny(val) {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  return JSON.stringify(val, null, 2);
}

const HTML_IGNORE_TAGS = new Set([
  "a", "b", "i", "u", "p", "br", "hr", "em", "strong", "code", "pre", "blockquote",
  "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th", "h1", "h2", "h3",
  "h4", "h5", "h6", "div", "span", "img", "svg", "path", "circle", "rect", "script",
  "style", "input", "button", "label", "details", "summary", "html", "head", "body",
]);

const COLLAPSED_CONTEXT_TAGS = new Set([
  "environment_context", "permissions instructions", "instructions", "user_instructions",
  "skills_instructions", "collaboration_mode", "permission_profile", "file_system",
  "filesystem", "workspace_roots", "app-context", "codex_apps_open_page_instructions",
  "codex_apps_client_time_context", "system-reminder", "additional_metadata",
  "user_settings_change", "user_information", "terminal_sandbox", "artifacts",
  "guidelines", "slash_commands", "messaging", "subagents", "skills",
  "featured_plugins", "identity", "conversation_transcript", "tools", "entries",
]);

const PRIMARY_PAYLOAD_TAGS = new Set([
  "user_request", "system_message", "turn_aborted", "local-command-stdout",
  "task-notification", "command-name", "command-message", "command-args",
]);

function renderInlineMarkdown(text) {
  // Escape HTML first, then render inline `code` safely
  const safe = esc(text);
  return safe.replace(/`([^`\n]+)`/g, "<code>$1</code>");
}

function _renderMarkdownChunk(text) {
  if (!text) return "";
  const parts = String(text).split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const inner = part.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "");
        return `<pre class="prose-code">${esc(inner)}</pre>`;
      }
      return renderInlineMarkdown(part);
    })
    .join("");
}

function _splitTagHeader(rawInside) {
  const s = rawInside.trim();
  const eqIdx = s.indexOf("=");
  if (eqIdx === -1) {
    return { tagName: s, attrs: "" };
  }
  const spaceBeforeEq = s.lastIndexOf(" ", eqIdx);
  if (spaceBeforeEq === -1) {
    return { tagName: s, attrs: "" };
  }
  // Find first whitespace separating tagName from attributes
  const firstSpace = s.search(/\s/);
  return {
    tagName: s.slice(0, firstSpace),
    attrs: s.slice(firstSpace).trim(),
  };
}

function _parseTagNodes(text, depth = 0) {
  if (!text || depth > 7) return [{ type: "text", text }];
  const nodes = [];
  const openRe = /<([A-Za-z][A-Za-z0-9_:-]*(?:\s+[^<>]*?)?)>/g;
  let pos = 0;

  while (pos < text.length) {
    openRe.lastIndex = pos;
    const m = openRe.exec(text);
    if (!m) {
      nodes.push({ type: "text", text: text.slice(pos) });
      break;
    }

    // Require opening tag to start at beginning of line (or right after another tag/newline)
    const beforeChar = m.index > 0 ? text[m.index - 1] : "\n";
    const lineStart = text.lastIndexOf("\n", m.index - 1) + 1;
    const prefix = text.slice(lineStart, m.index);
    const atLineStart = prefix.trim() === "";
    const afterCloseTag = beforeChar === ">";
    const { tagName, attrs } = _splitTagHeader(m[1]);

    const lowTag = tagName.toLowerCase();
    const isIgnoredHtml = HTML_IGNORE_TAGS.has(lowTag) && (lowTag !== "path" || /\bd\s*=/.test(attrs));
    if ((!atLineStart && !afterCloseTag) || isIgnoredHtml) {
      nodes.push({ type: "text", text: text.slice(pos, m.index + m[0].length) });
      pos = m.index + m[0].length;
      continue;
    }

    const closeStr = `</${tagName}>`;
    const bodyStart = m.index + m[0].length;
    let scan = bodyStart;
    let nest = 1;
    let closeIdx = -1;
    const sameOpenRe = new RegExp(`<${tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s[^<>]*?)?>`, "g");
    while (scan < text.length && nest > 0) {
      sameOpenRe.lastIndex = scan;
      const nextOpen = sameOpenRe.exec(text);
      const nextCloseIdx = text.indexOf(closeStr, scan);
      if (nextCloseIdx === -1) break;
      if (nextOpen && nextOpen.index < nextCloseIdx) {
        nest++;
        scan = nextOpen.index + nextOpen[0].length;
      } else {
        nest--;
        if (nest === 0) {
          closeIdx = nextCloseIdx;
          break;
        }
        scan = nextCloseIdx + closeStr.length;
      }
    }

    if (closeIdx === -1) {
      nodes.push({ type: "text", text: text.slice(pos, bodyStart) });
      pos = bodyStart;
      continue;
    }

    if (m.index > pos) {
      nodes.push({ type: "text", text: text.slice(pos, m.index) });
    }

    const inner = text.slice(bodyStart, closeIdx).replace(/^\n+|\n+$/g, "");
    const low = tagName.toLowerCase();
    const isScalar =
      !inner.includes("\n") &&
      !inner.includes("<") &&
      inner.length <= 240 &&
      !PRIMARY_PAYLOAD_TAGS.has(low) &&
      !COLLAPSED_CONTEXT_TAGS.has(low);

    if (isScalar) {
      nodes.push({
        type: "leaf",
        tag: attrs ? `${tagName} (${attrs})` : tagName,
        value: inner.trim(),
      });
    } else {
      nodes.push({
        type: "block",
        tag: tagName,
        attrs,
        rawLength: inner.length,
        children: _parseTagNodes(inner, depth + 1),
      });
    }
    pos = closeIdx + closeStr.length;
  }

  return nodes;
}

function _renderTagNodes(nodes) {
  let out = "";
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    if (node.type === "leaf") {
      const leaves = [];
      while (i < nodes.length) {
        if (nodes[i].type === "leaf") {
          leaves.push(nodes[i]);
          i++;
        } else if (nodes[i].type === "text" && !nodes[i].text.trim()) {
          i++;
        } else {
          break;
        }
      }
      out += `<div class="xml-kv-grid">${leaves
        .map((lf) => `<div class="xml-kv-k">${esc(lf.tag)}</div><div class="xml-kv-v">${esc(lf.value || "—")}</div>`)
        .join("")}</div>`;
      continue;
    }

    if (node.type === "text") {
      const trimmed = node.text.replace(/^\n+|\n+$/g, "");
      if (trimmed.trim()) {
        out += `<div class="prose-text">${_renderMarkdownChunk(trimmed)}</div>`;
      }
      i++;
      continue;
    }

    const low = node.tag.toLowerCase();
    const isPrimary = PRIMARY_PAYLOAD_TAGS.has(low);
    const isSystem = low === "system_message" || low === "turn_aborted";
    const isAutoCollapse =
      COLLAPSED_CONTEXT_TAGS.has(low) || (!isPrimary && node.rawLength > 260);
    const cls = isSystem ? "xml-system" : isPrimary ? "xml-primary" : "xml-muted";

    const childLeaves = node.children.filter((c) => c.type === "leaf");
    let hint = "";
    if (childLeaves.length > 0) {
      hint = childLeaves
        .slice(0, 3)
        .map((c) => `${c.tag}: ${c.value}`)
        .join(" · ");
    } else {
      const firstTxt = node.children.find((c) => c.type === "text" && c.text.trim());
      if (firstTxt) hint = firstTxt.text.trim().split("\n")[0].slice(0, 72);
    }
    const sizeLabel = node.rawLength > 1024 ? `${(node.rawLength / 1024).toFixed(1)} KB` : `${node.rawLength} B`;
    const tagLabel = node.attrs ? `<${node.tag} ${node.attrs}>` : `<${node.tag}>`;

    out += `<details class="xml-block ${cls}" ${isAutoCollapse ? "" : "open"}><summary class="xml-summary"><span class="xml-tag-name">${esc(tagLabel)}</span><span class="xml-tag-hint">${esc(hint)}</span><span class="xml-tag-size">${esc(sizeLabel)}</span></summary><div class="xml-body">${_renderTagNodes(node.children)}</div></details>`;
    i++;
  }
  return out;
}

function renderRichContent(text) {
  if (!text) return "";
  const parts = String(text).split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const inner = part.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "");
        return `<pre class="prose-code">${esc(inner)}</pre>`;
      }
      if (!part.includes("<") || !part.includes(">")) {
        return `<div class="prose-text">${renderInlineMarkdown(part)}</div>`;
      }
      const nodes = _parseTagNodes(part, 0);
      return _renderTagNodes(nodes);
    })
    .join("");
}

function renderDiff(diffText) {
  if (!diffText) return "";
  const lines = String(diffText).split("\n");
  const html = lines
    .map((line) => {
      let cls = "diff-line";
      if (line.startsWith("+") && !line.startsWith("+++")) cls += " diff-add";
      else if (line.startsWith("-") && !line.startsWith("---")) cls += " diff-del";
      else if (line.startsWith("@@") || line.startsWith("***")) cls += " diff-hunk";
      return `<div class="${cls}">${esc(line)}</div>`;
    })
    .join("");
  return `<div class="diff-box">${html}</div>`;
}

function renderInlineDiffSummary(diffText) {
  if (!diffText) return "";
  let adds = 0;
  let dels = 0;
  for (const line of String(diffText).split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) adds += 1;
    else if (line.startsWith("-") && !line.startsWith("---")) dels += 1;
  }
  return `
    <details class="inline-diff-details">
      <summary class="inline-diff-summary">
        <span class="inline-diff-label">${t("diff")}</span>
        <span class="diff-stat-add">+${adds}</span>
        <span class="diff-stat-del">−${dels}</span>
        <span class="inline-diff-hint">${t("diffExpandHint")}</span>
      </summary>
      ${renderDiff(diffText)}
    </details>
  `;
}

function applyThemeAndLang() {
  document.documentElement.setAttribute("data-theme", state.theme);
  $("#lang-toggle-btn").textContent = state.lang === "en" ? "中文" : "EN";
  $$("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (k) el.textContent = t(k);
  });
  $$("[data-i18n-placeholder]").forEach((el) => {
    const k = el.getAttribute("data-i18n-placeholder");
    if (k) el.setAttribute("placeholder", t(k));
  });
}

function readUrlHash() {
  const raw = (window.location.hash || "").replace(/^#/, "");
  if (!raw) return { session: null, step: null };
  const params = new URLSearchParams(raw);
  return {
    session: params.get("session"),
    step: params.get("step"),
  };
}

function syncUrlHash(sessionId, stepId) {
  const params = new URLSearchParams();
  if (sessionId) params.set("session", sessionId);
  if (stepId) params.set("step", stepId);
  const encoded = params.toString();
  const nextHash = encoded ? `#${encoded}` : "";
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, "", nextHash || window.location.pathname + window.location.search);
  }
}

async function fetchSessions() {
  const data = await fetchSessionsCompat();
  state.sessions = data.sessions || [];
  const guide = $("#sidebar-drop-guide");
  if (guide) {
    const hasLocalSessions = data.mode === "server" && state.sessions.some((s) => !s.isDemo);
    guide.classList.toggle("hidden", hasLocalSessions);
  }
  renderSessionList();

  if (!state.activeSessionId && state.sessions.length > 0) {
    const hash = readUrlHash();
    const fromHash = hash.session ? state.sessions.find((s) => s.id === hash.session) : null;
    // Prefer URL hash match, else first real local/uploaded session, or demo if none
    const first = fromHash || state.sessions.find((s) => !s.isDemo) || state.sessions[0];
    await loadTrajectory(first.id, hash.step);
  } else if (state.sessions.length === 0) {
    $("#empty-state").classList.remove("hidden");
    $("#trajectory-container").classList.add("hidden");
  }
}

function agentLogoHtml(agent) {
  if (agent === "codex") {
    return `<svg class="agent-ico agent-ico-codex" width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21.2 9.9a5.4 5.4 0 00-.46-4.43 5.46 5.46 0 00-5.88-2.62A5.4 5.4 0 0010.8 1a5.46 5.46 0 00-5.21 3.78 5.4 5.4 0 00-3.61 2.62 5.46 5.46 0 00.67 6.4 5.4 5.4 0 00.46 4.43 5.46 5.46 0 005.88 2.62A5.4 5.4 0 0013.2 23a5.46 5.46 0 005.21-3.78 5.4 5.4 0 003.61-2.62 5.46 5.46 0 00-.82-6.7z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 6.8v10.4M7.5 9.4l9 5.2M16.5 9.4l-9 5.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (agent === "claude") {
    return `<svg class="agent-ico agent-ico-claude" width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5v19M4.8 6.2l14.4 11.6M19.2 6.2L4.8 17.8M2.5 12h19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  }
  if (agent === "antigravity") {
    return `<svg class="agent-ico agent-ico-antigravity" width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z" fill="currentColor"/></svg>`;
  }
  return `<svg class="agent-ico agent-ico-generic" width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" stroke-width="1.9"/><path d="M8 10l3 2.5L8 15M13 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function renderSessionList() {
  const listEl = $("#session-list");
  const q = state.sessionFilter.trim().toLowerCase();
  const filtered = state.sessions.filter((s) => {
    if (state.agentFilter !== "all" && s.agent !== state.agentFilter) return false;
    if (!q) return true;
    const hay = [s.title, s.project, s.model, s.cwd, s.gitBranch, s.fileName, s.agent]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  $("#session-count-badge").textContent = String(filtered.length);

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="inspector-placeholder">No matching sessions</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((s) => {
      const active = s.id === state.activeSessionId ? "active" : "";
      const agentCls = `agent-${esc(s.agent)}`;
      return `
        <button class="session-item ${active}" data-sid="${esc(s.id)}" role="option" aria-selected="${active ? "true" : "false"}">
          <div class="session-item-top">
            <span class="agent-badge agent-${esc(s.agent)}">${agentLogoHtml(s.agent)}<span>${esc(s.agent === "antigravity" ? "AGY" : s.agent)}</span></span>
            ${s.isDemo ? `<span class="demo-pill">DEMO</span>` : ""}
            ${s.isUploaded ? `<span class="demo-pill">UPLOAD</span>` : ""}
            <span style="margin-left:auto;font-size:10.5px;color:var(--text-dim);font-family:var(--font-mono)">${esc(fmtBytes(s.fileSize))}</span>
            ${s.isUploaded && getRuntimeMode() === "browser" ? `<span class="session-del-btn" data-del-sid="${esc(s.id)}" role="button" tabindex="0" title="${esc(t("deleteUpload"))}">×</span>` : ""}
          </div>
          <div class="session-title">${esc(s.title)}</div>
          <div class="session-meta">
            ${s.project ? `<span class="meta-tag">${esc(s.project)}</span>` : ""}
            ${s.model ? `<span class="meta-tag">${esc(s.model)}</span>` : ""}
            ${s.startedAt ? `<span>${esc(fmtTime(s.startedAt))}</span>` : ""}
          </div>
        </button>
      `;
    })
    .join("");
}

async function loadTrajectory(id, targetStepId = null) {
  state.activeSessionId = id;
  renderSessionList();
  let traj;
  try {
    traj = await fetchTrajectoryCompat(id);
  } catch (err) {
    $("#view-stream").innerHTML = `<div class="section-card">Failed to load trajectory: ${esc(err.message || String(err))}</div>`;
    return;
  }
  state.trajectory = traj;
  state.stepById.clear();
  state.searchTextByStepId.clear();
  state.searchMatchSet.clear();
  state.expandedTurns.clear();
  state.expandedSteps.clear();
  state.selectedStepId = null;
  state.activeTurnIndex = 0;
  state.errCursor = -1;
  state.tlZoom = 1;
  state.tlMode = traj.summary.stepCount > 60 && traj.turns.length > 1 ? "focus" : "all";
  state.tlLayout = traj.summary.stepCount > 24 ? "lanes" : "strip";

  traj.turns.forEach((turn, idx) => {
    // Expand first 5 turns by default (or all if <= 12)
    if (traj.turns.length <= 12 || idx < 5) {
      state.expandedTurns.add(turn.id);
    }
    turn.steps.forEach((step) => {
      state.stepById.set(step.id, step);
      if (step.kind === "user" || step.kind === "assistant" || step.isError || step.kind === "subagent") {
        state.expandedSteps.add(step.id);
      }
    });
  });

  $("#empty-state").classList.add("hidden");
  $("#trajectory-container").classList.remove("hidden");

  renderHero();
  renderTimeline();
  computeSearchMatches();
  renderActiveView();
  renderInspector();
  syncUrlHash(state.activeSessionId, state.selectedStepId);

  if (targetStepId && state.stepById.has(targetStepId)) {
    jumpToStep(targetStepId, true);
  }
}

function renderHero() {
  const traj = state.trajectory;
  if (!traj) return;
  const s = traj.summary;
  const tok = s.totalTokens || {};
  const ctxPct =
    s.contextWindow && tok.input
      ? Math.min(100, Math.round(((tok.input + tok.cached + tok.cacheCreation) / s.contextWindow) * 100))
      : null;

  $("#session-hero").innerHTML = `
    <div class="hero-title-row">
      <span class="agent-badge agent-${esc(traj.agent)}">${agentLogoHtml(traj.agent)}<span>${esc(traj.agent)}</span></span>
      <h1 class="hero-title">${esc(traj.title)}</h1>
    </div>
    <div class="hero-subline">
      ${traj.model ? `<span>${esc(traj.model)}</span>` : ""}
      ${traj.cwd ? `<span>${esc(traj.cwd)}</span>` : ""}
      ${traj.gitBranch ? `<span>branch:${esc(traj.gitBranch)}</span>` : ""}
      ${traj.startedAt ? `<span>${esc(fmtTime(traj.startedAt))}</span>` : ""}
      <span>${esc(fmtBytes(traj.fileSize))}</span>
    </div>
    <div class="hero-telemetry">
      <div class="tel-item"><span class="tel-k">${t("turns")}</span><span class="tel-v">${fmtNum(s.turnCount)}</span><span class="tel-sub">(${fmtNum(s.stepCount)} steps)</span></div>
      <div class="tel-item"><span class="tel-k">${t("tools")}</span><span class="tel-v">${fmtNum(s.toolCallCount)}</span>${s.subagentMessageCount ? `<span class="tel-sub">· ${fmtNum(s.subagentMessageCount)} sub</span>` : ""}</div>
      <div class="tel-item"><span class="tel-k">${t("errors")}</span><span class="tel-v" style="color:${s.errorCount ? "var(--c-error)" : "inherit"}">${fmtNum(s.errorCount)}</span></div>
      <div class="tel-item"><span class="tel-k">${t("duration")}</span><span class="tel-v">${esc(fmtDuration(traj.durationMs))}</span>${ctxPct !== null ? `<span class="tel-sub">· ctx ${ctxPct}%</span>` : ""}</div>
      <div class="tel-item"><span class="tel-k">${t("tokens")}</span><span class="tel-v">${esc(fmtCompact(tok.total))}</span><span class="tel-sub">(${esc(fmtCompact(tok.cached))} cached)</span></div>
      ${s.costUSD !== null && s.costUSD !== undefined ? `<div class="tel-item"><span class="tel-k">${t("cost")}</span><span class="tel-v">$${Number(s.costUSD).toFixed(2)}</span></div>` : ""}
    </div>
  `;
}

function _stepLaneKey(step) {
  if (step.kind === "user" || step.kind === "assistant") return "dialogue";
  if (step.kind === "thinking") return "thinking";
  if (step.kind === "tool") return "tool";
  return "subagent";
}

function _renderTurnMinimap(traj) {
  const minimap = $("#timeline-minimap");
  if (!traj.turns.length) {
    minimap.innerHTML = "";
    return;
  }
  const html = traj.turns
    .map((turn) => {
      const weight = Math.max(1, Math.min(20, turn.steps.length));
      const isAct = state.tlMode === "focus" && turn.index === state.activeTurnIndex;
      const errCount = turn.steps.filter((s) => s.isError).length;
      const subCount = turn.steps.filter((s) => s.kind === "subagent" || s.isSidechain).length;
      // Bucket steps into <= 16 micro color bars so density stays legible
      const bucketCount = Math.min(16, turn.steps.length);
      const buckets = [];
      for (let b = 0; b < bucketCount; b++) {
        const start = Math.floor((b * turn.steps.length) / bucketCount);
        const end = Math.max(start + 1, Math.floor(((b + 1) * turn.steps.length) / bucketCount));
        const slice = turn.steps.slice(start, end);
        const hasErr = slice.some((s) => s.isError);
        const rep = hasErr ? null : slice.find((s) => s.kind === "subagent" || s.kind === "tool") || slice[0];
        const cls = hasErr ? "tl-error" : `tl-${rep.kind}`;
        buckets.push(`<span class="${cls}"></span>`);
      }
      const tip = `Turn ${turn.index + 1} (${turn.steps.length} steps${errCount ? `, ${errCount} errors` : ""}): ${turn.title || ""}`;
      return `
        <button class="tl-turn-block ${isAct ? "active" : ""}" style="flex:${weight} 1 26px" data-turn-index="${turn.index}" title="${esc(tip)}">
          <div class="tl-turn-top">
            <span>T${turn.index + 1}</span>
            <span class="tl-turn-badges">
              ${errCount ? `<i class="tl-mini-dot dot-error" title="${errCount} errors"></i>` : ""}
              ${subCount ? `<i class="tl-mini-dot dot-subagent" title="${subCount} subagent"></i>` : ""}
            </span>
          </div>
          <div class="tl-turn-density">${buckets.join("")}</div>
        </button>
      `;
    })
    .join("");
  minimap.innerHTML = html;
}

function syncTimelinePanBar() {
  const strip = $("#timeline-strip");
  const scrubber = $("#timeline-scrubber");
  const track = $("#timeline-scrubber-track");
  const thumb = $("#timeline-scrubber-thumb");
  if (!strip || !scrubber || !track || !thumb) return;
  const maxScroll = Math.max(0, Math.round(strip.scrollWidth - strip.clientWidth));
  const canScroll = maxScroll > 2;
  strip.classList.toggle("can-scroll", canScroll);
  scrubber.classList.toggle("hidden", !canScroll);
  if (!canScroll) return;

  const trackW = track.clientWidth || strip.clientWidth || 300;
  const ratio = Math.min(1, strip.clientWidth / Math.max(1, strip.scrollWidth));
  const thumbW = Math.max(28, Math.round(trackW * ratio));
  const maxThumbX = Math.max(1, trackW - thumbW);
  const leftX = Math.round((strip.scrollLeft / maxScroll) * maxThumbX);
  thumb.style.width = `${thumbW}px`;
  thumb.style.left = `${leftX}px`;
}

function renderTimeline() {
  const traj = state.trajectory;
  if (!traj) return;

  // Sync control states
  $("#tl-mode-focus").classList.toggle("active", state.tlMode === "focus");
  $("#tl-mode-all").classList.toggle("active", state.tlMode === "all");
  $("#tl-layout-lanes").classList.toggle("active", state.tlLayout === "lanes");
  $("#tl-layout-strip").classList.toggle("active", state.tlLayout === "strip");
  $("#tl-zoom-val").textContent = `${state.tlZoom}x`;
  $("#tl-zoom-group").classList.remove("hidden");

  _renderTurnMinimap(traj);

  const activeTurn = traj.turns[state.activeTurnIndex] || traj.turns[0];
  const turnNav = $("#timeline-turn-nav");
  if (state.tlMode === "focus" && activeTurn) {
    turnNav.classList.remove("hidden");
    $("#tl-turn-nav-label").textContent = `Turn ${activeTurn.index + 1} / ${traj.turns.length} · ${activeTurn.steps.length} steps — ${activeTurn.title || ""}`;
    $("#tl-prev-turn-btn").disabled = activeTurn.index <= 0;
    $("#tl-next-turn-btn").disabled = activeTurn.index >= traj.turns.length - 1;
    $("#timeline-scope-label").textContent = `T${activeTurn.index + 1} (${activeTurn.steps.length} steps)`;
  } else {
    turnNav.classList.add("hidden");
    $("#timeline-scope-label").textContent = `${traj.summary.turnCount} turns · ${traj.summary.stepCount} steps`;
  }

  const turnsToShow = state.tlMode === "focus" && activeTurn ? [activeTurn] : traj.turns;
  const flatSteps = [];
  turnsToShow.forEach((turn) => {
    turn.steps.forEach((step, sIdx) => {
      flatSteps.push({ turn, step, isTurnStart: sIdx === 0 && turn.index > 0 && state.tlMode === "all" });
    });
  });

  const strip = $("#timeline-strip");
  const availW = Math.max(300, strip.clientWidth || 680);
  const labelReserve = state.tlLayout === "lanes" ? 76 : 12;
  const minSegW =
    state.tlZoom === 1
      ? 4
      : Math.max(
          Math.round(10 * state.tlZoom),
          Math.ceil((availW * state.tlZoom - labelReserve) / Math.max(1, flatSteps.length))
        );
  const showShortLabel = (state.tlMode === "focus" && flatSteps.length <= 28) || minSegW >= 28;

  if (state.tlLayout === "lanes") {
    strip.classList.add("lanes-mode");
    const lanes = [
      { key: "dialogue", label: "Dialogue" },
      { key: "thinking", label: "Thinking" },
      { key: "tool", label: "Tools" },
      { key: "subagent", label: "Subagent" },
    ];
    const rowsHtml = lanes
      .map((lane) => {
        const cells = flatSteps
          .map(({ turn, step, isTurnStart }) => {
            const match = _stepLaneKey(step) === lane.key;
            if (!match) {
              return `<div class="tl-lane-cell ${isTurnStart ? "turn-start" : ""}" style="min-width:${minSegW}px"><div class="tl-seg is-empty"></div></div>`;
            }
            const cls = step.isError ? "tl-error" : `tl-${step.kind}`;
            const sel = step.id === state.selectedStepId ? "selected" : "";
            const tip = `Turn ${turn.index + 1} · Step ${step.index + 1} — ${step.title}: ${step.summary || ""}`;
            const shortTxt = showShortLabel ? esc((step.tool?.name || step.kind).slice(0, 7)) : "";
            return `<div class="tl-lane-cell ${isTurnStart ? "turn-start" : ""}" style="min-width:${minSegW}px"><div class="tl-seg ${cls} ${sel}" data-step-id="${esc(step.id)}" title="${esc(tip)}">${shortTxt}</div></div>`;
          })
          .join("");
        return `
          <div class="tl-lane-row">
            <div class="tl-lane-label">${lane.label}</div>
            <div class="tl-lane-track">${cells}</div>
          </div>
        `;
      })
      .join("");
    strip.innerHTML = `<div class="tl-lanes-wrap">${rowsHtml}</div>`;
    requestAnimationFrame(syncTimelinePanBar);
    return;
  }

  strip.classList.remove("lanes-mode");
  const segs = [];
  flatSteps.forEach(({ turn, step, isTurnStart }) => {
    if (isTurnStart) segs.push(`<div class="tl-turn-sep" title="Turn ${turn.index + 1}"></div>`);
    const cls = step.isError ? "tl-error" : `tl-${step.kind}`;
    const sel = step.id === state.selectedStepId ? "selected" : "";
    const tip = `Turn ${turn.index + 1} · Step ${step.index + 1} — ${step.title}: ${step.summary || ""}`;
    const shortTxt = showShortLabel ? esc((step.tool?.name || step.kind).slice(0, 7)) : "";
    segs.push(`<div class="tl-seg ${cls} ${sel}" style="min-width:${minSegW}px" data-step-id="${esc(step.id)}" title="${esc(tip)}">${shortTxt}</div>`);
  });
  strip.innerHTML = segs.join("");
  requestAnimationFrame(syncTimelinePanBar);
}

function stepMatchesKind(step) {
  const f = state.kindFilter;
  if (f === "all") return true;
  if (f === "dialogue") return step.kind === "user" || step.kind === "assistant";
  if (f === "tool") return step.kind === "tool";
  if (f === "thinking") return step.kind === "thinking";
  if (f === "subagent") return step.kind === "subagent" || step.isSidechain;
  if (f === "error") return Boolean(step.isError || step.kind === "aborted");
  return true;
}

function stepTextForSearch(step) {
  const cached = state.searchTextByStepId.get(step.id);
  if (cached !== undefined) return cached;
  const parts = [step.title, step.summary, step.content, step.actor, step.recipient];
  if (step.tool) {
    parts.push(step.tool.name, formatAny(step.tool.input), formatAny(step.tool.output));
  }
  const text = parts.filter(Boolean).join("\n").toLowerCase();
  state.searchTextByStepId.set(step.id, text);
  return text;
}

function computeSearchMatches() {
  const q = state.searchQuery.trim().toLowerCase();
  state.searchMatches = [];
  state.searchMatchSet = new Set();
  state.searchCursor = -1;
  if (!q || !state.trajectory) {
    $("#search-match-count").classList.add("hidden");
    $("#search-prev-btn").classList.add("hidden");
    $("#search-next-btn").classList.add("hidden");
    return;
  }
  for (const turn of state.trajectory.turns) {
    for (const step of turn.steps) {
      if (stepTextForSearch(step).includes(q)) {
        state.searchMatches.push(step.id);
        state.searchMatchSet.add(step.id);
      }
    }
  }
  $("#search-match-count").classList.remove("hidden");
  $("#search-prev-btn").classList.remove("hidden");
  $("#search-next-btn").classList.remove("hidden");
  if (state.searchMatches.length > 0) {
    state.searchCursor = 0;
  }
  updateSearchCountUI();
}

function updateSearchCountUI() {
  const total = state.searchMatches.length;
  const cur = total > 0 && state.searchCursor >= 0 ? state.searchCursor + 1 : 0;
  $("#search-match-count").textContent = `${cur}/${total}`;
}

function jumpToStep(stepId, openInspector = true) {
  const step = state.stepById.get(stepId);
  if (!step || !state.trajectory) return;
  const turn = state.trajectory.turns[step.turnIndex];
  if (turn) state.expandedTurns.add(turn.id);
  state.activeTurnIndex = step.turnIndex;
  state.expandedSteps.add(stepId);
  state.selectedStepId = stepId;

  if (state.view !== "stream") {
    switchView("stream");
  } else {
    renderStreamView();
  }
  renderTimeline();
  if (openInspector) renderInspector();
  syncUrlHash(state.activeSessionId, state.selectedStepId);

  requestAnimationFrame(() => {
    const el = document.querySelector(`.step-card[data-step-id="${CSS.escape(stepId)}"]`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function renderStepCard(step) {
  const isCollapsed = !state.expandedSteps.has(step.id);
  const isSelected = state.selectedStepId === step.id;
  const isHit = state.searchMatchSet.has(step.id);
  const isCurHit = isHit && state.searchMatches[state.searchCursor] === step.id;
  const kindCls = step.isError ? "step-kind-error" : `step-kind-${step.kind}`;
  const badgeCls = step.isError ? "badge-error" : `badge-${step.kind}`;
  const badgeLabel = step.isError && step.kind !== "tool" ? "ERROR" : step.kind;

  let statusHtml = "";
  if (step.tool) {
    if (step.tool.status === "error" || step.isError) {
      statusHtml = `<span class="status-pill status-err">ERR</span>`;
    } else if (step.tool.status === "pending") {
      statusHtml = `<span class="status-pill status-pend">PENDING</span>`;
    } else {
      statusHtml = `<span class="status-pill status-ok">OK</span>`;
    }
  }

  let bodyHtml = "";
  if (!isCollapsed) {
    if (step.tool) {
      const inpText = formatAny(step.tool.input);
      const outText = formatAny(step.tool.output);
      const diffHtml = step.tool.diff ? renderInlineDiffSummary(step.tool.diff) : "";
      bodyHtml = `
      ${diffHtml}
      <div class="tool-io-grid">
        <div class="io-box">
          <div class="io-box-head"><span>${t("input")}</span></div>
          <pre class="io-pre">${esc(inpText || "(empty)")}</pre>
        </div>
        <div class="io-box">
          <div class="io-box-head"><span>${t("output")}</span></div>
          <pre class="io-pre">${esc(outText || "(no output recorded)")}</pre>
        </div>
      </div>
    `;
    } else {
      bodyHtml = `<div class="prose-block">${renderRichContent(step.content || step.summary || "")}</div>`;
    }
  }

  return `
    <div class="step-card ${kindCls} ${isCollapsed ? "collapsed" : ""} ${isSelected ? "selected" : ""} ${isHit ? "search-hit" : ""} ${isCurHit ? "search-current" : ""}" data-step-id="${esc(step.id)}">
      <div class="step-head">
        <div class="step-head-left">
          <span class="step-badge ${badgeCls}">${esc(badgeLabel)}</span>
          <span class="step-title">${esc(step.title)}</span>
          <span class="step-summary">${esc(step.summary || "")}</span>
        </div>
        <div class="step-head-right">
          ${statusHtml}
          ${step.durationMs !== undefined && step.durationMs !== null ? `<span>${esc(fmtDuration(step.durationMs))}</span>` : ""}
          <span title="Global step #${step.index + 1}">${`#${step.index + 1}`}</span>
          ${step.line ? `<span title="Raw JSONL file line ${step.line}">line ${step.line}</span>` : ""}
        </div>
      </div>
      <div class="step-body">${bodyHtml}</div>
    </div>
  `;
}

function getVisibleTurnSteps(turn) {
  const q = state.searchQuery.trim().toLowerCase();
  return turn.steps.filter((step) => {
    if (!stepMatchesKind(step)) return false;
    if (q && !stepTextForSearch(step).includes(q)) return false;
    return true;
  });
}

function renderStreamView() {
  const traj = state.trajectory;
  const container = $("#view-stream");
  if (!traj) return;

  const blocks = [];

  for (const turn of traj.turns) {
    const visibleSteps = getVisibleTurnSteps(turn);

    if (visibleSteps.length === 0) continue;

    const isCollapsed = !state.expandedTurns.has(turn.id);
    const tok = turn.tokens || {};
    const tokText = tok.total ? `${fmtCompact(tok.total)} tok` : "";
    const durText = turn.durationMs !== undefined && turn.durationMs !== null ? fmtDuration(turn.durationMs) : "";
    const stepsHtml = isCollapsed ? "" : visibleSteps.map(renderStepCard).join("");

    blocks.push(`
      <article class="turn-card ${isCollapsed ? "collapsed" : ""}" data-turn-id="${esc(turn.id)}">
        <div class="turn-header">
          <div class="turn-left">
            <span class="turn-num">Turn ${turn.index + 1}</span>
            <span class="turn-title">${esc(turn.title || "")}</span>
          </div>
          <div class="turn-right">
            ${turn.model ? `<span>${esc(turn.model)}</span>` : ""}
            ${tokText ? `<span>${esc(tokText)}</span>` : ""}
            ${durText ? `<span>${esc(durText)}</span>` : ""}
            <span>${visibleSteps.length} steps</span>
          </div>
        </div>
        <div class="turn-steps" data-rendered="${isCollapsed ? "false" : "true"}">
          ${stepsHtml}
        </div>
      </article>
    `);
  }

  container.innerHTML = blocks.length ? blocks.join("") : `<div class="section-card">${t("noMatches")}</div>`;
}

function renderFlowView() {
  const traj = state.trajectory;
  const container = $("#view-flow");
  if (!traj) return;

  const agents = traj.agents || [];
  const toolSteps = [];
  const subagentSteps = [];
  for (const turn of traj.turns) {
    for (const step of turn.steps) {
      if (step.kind === "tool") toolSteps.push({ turn, step });
      if (step.kind === "subagent" || step.isSidechain) subagentSteps.push({ turn, step });
    }
  }

  const agentsHtml = agents.length
    ? `<div class="agent-graph">${agents
        .map(
          (a) => `
          <div class="agent-node">
            <div class="agent-node-name">${esc(a.id)}</div>
            <div class="agent-node-stats">Sent: ${a.sent} · Received: ${a.received}</div>
          </div>`
        )
        .join("")}</div>`
    : `<div style="color:var(--text-dim)">No explicit inter-agent messages recorded in this session.</div>`;

  const subMsgHtml = subagentSteps.length
    ? `<table class="data-table" style="margin-top:10px">
        <thead><tr><th>Turn</th><th>Actor → Recipient</th><th>Summary</th><th>Time</th></tr></thead>
        <tbody>
          ${subagentSteps
            .map(
              ({ turn, step }) => `
              <tr data-jump-step="${esc(step.id)}">
                <td style="font-family:var(--font-mono)">T${turn.index + 1}</td>
                <td style="font-family:var(--font-mono);color:var(--c-subagent)">${esc(step.actor)}${step.recipient ? ` → ${esc(step.recipient)}` : ""}</td>
                <td>${esc(step.summary || "")}</td>
                <td style="font-family:var(--font-mono);color:var(--text-dim)">${esc(fmtTime(step.timestamp))}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
    : "";

  const toolsHtml = toolSteps.length
    ? `<table class="data-table">
        <thead><tr><th>#</th><th>Turn</th><th>Tool</th><th>Arguments / Summary</th><th>Status</th><th>Duration</th></tr></thead>
        <tbody>
          ${toolSteps
            .map(
              ({ turn, step }, i) => `
              <tr data-jump-step="${esc(step.id)}">
                <td style="font-family:var(--font-mono)">${i + 1}</td>
                <td style="font-family:var(--font-mono)">T${turn.index + 1}</td>
                <td style="font-family:var(--font-mono);font-weight:700">${esc(step.tool?.name || step.title)}</td>
                <td style="font-family:var(--font-mono);color:var(--text-muted);max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(step.summary || "")}</td>
                <td>${
                  step.isError
                    ? `<span class="status-pill status-err">ERR</span>`
                    : `<span class="status-pill status-ok">OK</span>`
                }</td>
                <td style="font-family:var(--font-mono)">${esc(fmtDuration(step.durationMs))}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
    : `<div style="color:var(--text-dim)">No tool calls in this trajectory.</div>`;

  container.innerHTML = `
    <div class="section-card">
      <h3>${t("agentTopology")}</h3>
      ${agentsHtml}
      ${subMsgHtml}
    </div>
    <div class="section-card">
      <h3>${t("toolExecutions")} (${toolSteps.length})</h3>
      ${toolsHtml}
    </div>
  `;
}

function renderAnalyticsView() {
  const traj = state.trajectory;
  const container = $("#view-analytics");
  if (!traj) return;

  const turns = traj.turns;
  const maxTurnTok = Math.max(1, ...turns.map((tn) => (tn.tokens && tn.tokens.total) || 0));

  const tokenBars = turns
    .map((tn) => {
      const tk = tn.tokens || {};
      const tot = tk.total || 0;
      const pctIn = Math.round(((tk.input || 0) / maxTurnTok) * 100);
      const pctCache = Math.round((((tk.cached || 0) + (tk.cacheCreation || 0)) / maxTurnTok) * 100);
      const pctOut = Math.round(((tk.output || 0) / maxTurnTok) * 100);
      return `
        <div class="bar-row">
          <div class="bar-label">T${tn.index + 1} · ${esc((tn.title || "").slice(0, 18))}</div>
          <div class="bar-track" title="In: ${fmtNum(tk.input)} | Cached: ${fmtNum(tk.cached)} | Out: ${fmtNum(tk.output)}">
            <div style="width:${pctIn}%;background:var(--c-user)"></div>
            <div style="width:${pctCache}%;background:var(--c-thinking)"></div>
            <div style="width:${pctOut}%;background:var(--c-assistant)"></div>
          </div>
          <div class="bar-num">${esc(fmtCompact(tot))}</div>
        </div>
      `;
    })
    .join("");

  const tb = traj.summary.toolBreakdown || [];
  const maxToolCount = Math.max(1, ...tb.map((x) => x.count));
  const toolBars = tb.length
    ? tb
        .map((item) => {
          const okCount = Math.max(0, item.count - item.errors);
          const okW = Math.round((okCount / maxToolCount) * 100);
          const errW = Math.round((item.errors / maxToolCount) * 100);
          return `
            <div class="bar-row">
              <div class="bar-label">${esc(item.name)}</div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${okW}%"></div>
                <div class="bar-fill-err" style="width:${errW}%"></div>
              </div>
              <div class="bar-num">${item.count}${item.errors ? ` (${item.errors} err)` : ""}</div>
            </div>
          `;
        })
        .join("")
    : `<div style="color:var(--text-dim)">No tool data.</div>`;

  const turnTable = turns
    .map((tn) => {
      const ctx = tn.contextUtilization ? `${Math.round(tn.contextUtilization * 100)}%` : "—";
      const tk = tn.tokens || {};
      return `
        <tr>
          <td style="font-family:var(--font-mono)">Turn ${tn.index + 1}</td>
          <td>${esc(tn.title || "")}</td>
          <td style="font-family:var(--font-mono)">${esc(fmtDuration(tn.durationMs))}</td>
          <td style="font-family:var(--font-mono)">${tn.ttftMs ? esc(fmtDuration(tn.ttftMs)) : "—"}</td>
          <td style="font-family:var(--font-mono)">${esc(ctx)}</td>
          <td style="font-family:var(--font-mono)">${esc(fmtCompact(tk.total || 0))}</td>
        </tr>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="analytics-grid">
      <div class="section-card">
        <h3>${t("tokenWaterfall")}</h3>
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px">
          <span class="leg-item"><i class="dot dot-user"></i>Input</span> &nbsp;
          <span class="leg-item"><i class="dot dot-thinking"></i>Cached</span> &nbsp;
          <span class="leg-item"><i class="dot dot-assistant"></i>Output</span>
        </div>
        ${tokenBars || `<div style="color:var(--text-dim)">No token metrics recorded.</div>`}
      </div>
      <div class="section-card">
        <h3>${t("toolBreakdown")}</h3>
        ${toolBars}
      </div>
    </div>
    <div class="section-card">
      <h3>${t("turnLatency")}</h3>
      <table class="data-table">
        <thead><tr><th>Turn</th><th>Prompt</th><th>Duration</th><th>TTFT</th><th>Context %</th><th>Tokens</th></tr></thead>
        <tbody>${turnTable}</tbody>
      </table>
    </div>
  `;
}

function renderActiveView() {
  $$(".view-panel").forEach((el) => el.classList.add("hidden"));
  const filterControls = $(".filter-controls");
  if (filterControls) {
    filterControls.classList.toggle("hidden", state.view !== "stream");
  }
  if (state.view === "stream") {
    $("#view-stream").classList.remove("hidden");
    renderStreamView();
  } else if (state.view === "flow") {
    $("#view-flow").classList.remove("hidden");
    renderFlowView();
  } else {
    $("#view-analytics").classList.remove("hidden");
    renderAnalyticsView();
  }
}

function switchView(nextView) {
  state.view = nextView;
  $$(".view-tab").forEach((btn) => {
    const active = btn.dataset.view === nextView;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  renderActiveView();
}

function renderInspector() {
  const body = $("#inspector-body");
  const badge = $("#inspector-meta-badge");
  const step = state.selectedStepId ? state.stepById.get(state.selectedStepId) : null;
  if (!step) {
    badge.textContent = "";
    body.innerHTML = `<div class="inspector-placeholder">${t("inspectorEmpty")}</div>`;
    return;
  }

  const lineRange = (step.lines || [step.line]).join("→");
  badge.textContent = `Turn ${step.turnIndex + 1} · Step ${step.index + 1} · Line ${lineRange}`;
  badge.title = "Turn index · Global step number · Raw JSONL source line(s)";

  if (state.inspectorTab === "raw") {
    const rawJson = JSON.stringify(step.raw || [], null, 2);
    body.innerHTML = `
      <div class="io-box">
        <div class="io-box-head">
          <span>Raw Events</span>
          <button class="btn btn-xs copy-btn" data-copy-target="insp-raw-pre">${t("copy")}</button>
        </div>
        <pre id="insp-raw-pre" class="io-pre" style="max-height:none">${esc(rawJson)}</pre>
      </div>
    `;
    return;
  }

  const kv = `
    <div class="insp-kv">
      <div class="insp-k">Step</div><div class="insp-v">Turn ${step.turnIndex + 1}, Step #${step.index + 1}</div>
      <div class="insp-k">Kind</div><div class="insp-v">${esc(step.kind)}${step.isError ? " (ERROR)" : ""}</div>
      <div class="insp-k">Actor</div><div class="insp-v">${esc(step.actor || "—")}${step.recipient ? ` → ${esc(step.recipient)}` : ""}</div>
      <div class="insp-k">JSONL Line</div><div class="insp-v">Line ${esc((step.lines || [step.line]).join(" → "))}</div>
      <div class="insp-k">Time</div><div class="insp-v">${esc(fmtTime(step.timestamp) || "—")}</div>
      <div class="insp-k">Duration</div><div class="insp-v">${esc(fmtDuration(step.durationMs))}</div>
    </div>
  `;

  if (step.tool) {
    const inpStr = formatAny(step.tool.input);
    const outStr = formatAny(step.tool.output);
    body.innerHTML = `
      ${kv}
      ${step.tool.diff ? `<div style="margin-bottom:10px"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:4px">${t("diff")}</div>${renderDiff(step.tool.diff)}</div>` : ""}
      <div class="io-box" style="margin-bottom:10px">
        <div class="io-box-head">
          <span>${t("input")} (${esc(step.tool.name)})</span>
          <button class="btn btn-xs copy-btn" data-copy-target="insp-in-pre">${t("copy")}</button>
        </div>
        <pre id="insp-in-pre" class="io-pre" style="max-height:300px">${esc(inpStr || "(empty)")}</pre>
      </div>
      <div class="io-box">
        <div class="io-box-head">
          <span>${t("output")}</span>
          <button class="btn btn-xs copy-btn" data-copy-target="insp-out-pre">${t("copy")}</button>
        </div>
        <pre id="insp-out-pre" class="io-pre" style="max-height:420px">${esc(outStr || "(no output)")}</pre>
      </div>
    `;
  } else {
    body.innerHTML = `
      ${kv}
      <div class="io-box">
        <div class="io-box-head">
          <span>${esc(step.title)}</span>
          <button class="btn btn-xs copy-btn" data-copy-target="insp-txt-raw">${t("copy")}</button>
        </div>
        <div class="prose-block" style="padding:8px">${renderRichContent(step.content || step.summary || "")}</div>
        <pre id="insp-txt-raw" class="hidden">${esc(step.content || step.summary || "")}</pre>
      </div>
    `;
  }
}

async function uploadFile(file) {
  const uploadTextEl = $(".upload-label span");
  const parseOverlay = $("#parse-overlay");
  const parseStatusEl = $("#parse-status-text");
  const setStatus = (msg) => {
    if (uploadTextEl) uploadTextEl.textContent = msg;
    if (parseStatusEl) parseStatusEl.textContent = msg;
  };
  if (parseStatusEl) parseStatusEl.textContent = t("parsingLocal");
  if (parseOverlay) parseOverlay.classList.remove("hidden");
  try {
    const data = await uploadFileCompat(file, setStatus);
    await fetchSessions();
    await loadTrajectory(data.id);
  } catch (err) {
    alert(`Upload failed: ${err.message || String(err)}`);
  } finally {
    if (parseOverlay) parseOverlay.classList.add("hidden");
    if (uploadTextEl) uploadTextEl.textContent = t("openFile");
  }
}

function showInspectorPanel() {
  $("#inspector").classList.remove("collapsed");
  if (window.innerWidth <= 1080) {
    $("#sidebar").classList.add("collapsed");
  }
}

function wireEvents() {
  applyThemeAndLang();
  if (window.innerWidth <= 1180) {
    $("#inspector").classList.add("collapsed");
  }
  if (window.innerWidth <= 780) {
    $("#sidebar").classList.add("collapsed");
  }

  $("#toggle-sidebar-btn").addEventListener("click", () => {
    const willOpen = $("#sidebar").classList.contains("collapsed");
    $("#sidebar").classList.toggle("collapsed");
    if (willOpen && window.innerWidth <= 1080) {
      $("#inspector").classList.add("collapsed");
    }
  });

  $("#toggle-inspector-btn").addEventListener("click", () => {
    const willOpen = $("#inspector").classList.contains("collapsed");
    $("#inspector").classList.toggle("collapsed");
    if (willOpen && window.innerWidth <= 1080) {
      $("#sidebar").classList.add("collapsed");
    }
  });
  $("#close-inspector-btn").addEventListener("click", () => {
    $("#inspector").classList.add("collapsed");
  });

  $("#theme-toggle-btn").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("tracelens_theme", state.theme);
    applyThemeAndLang();
  });

  $("#lang-toggle-btn").addEventListener("click", () => {
    state.lang = state.lang === "en" ? "zh" : "en";
    localStorage.setItem("tracelens_lang", state.lang);
    applyThemeAndLang();
    renderHero();
    renderActiveView();
    renderInspector();
  });

  $("#refresh-sessions-btn").addEventListener("click", () => fetchSessions());

  $("#session-filter-input").addEventListener("input", (e) => {
    state.sessionFilter = e.target.value;
    renderSessionList();
  });

  $("#agent-filter-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".agent-pill");
    if (!btn) return;
    state.agentFilter = btn.dataset.agent;
    $$(".agent-pill").forEach((p) => p.classList.toggle("active", p === btn));
    renderSessionList();
  });

  $("#session-list").addEventListener("click", async (e) => {
    const delBtn = e.target.closest("[data-del-sid]");
    if (delBtn) {
      e.stopPropagation();
      const delId = delBtn.dataset.delSid;
      await deleteUploadedSessionCompat(delId);
      const wasActive = state.activeSessionId === delId;
      if (wasActive) state.activeSessionId = null;
      await fetchSessions();
      return;
    }
    const btn = e.target.closest(".session-item");
    if (!btn) return;
    loadTrajectory(btn.dataset.sid);
  });

  $$(".view-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  $("#kind-filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip) return;
    state.kindFilter = chip.dataset.kind;
    $$(".filter-chip").forEach((c) => c.classList.toggle("active", c === chip));
    if (state.view !== "stream") switchView("stream");
    else renderStreamView();
  });

  $("#expand-all-btn").addEventListener("click", () => {
    if (!state.trajectory) return;
    state.trajectory.turns.forEach((turn) => {
      state.expandedTurns.add(turn.id);
      turn.steps.forEach((s) => state.expandedSteps.add(s.id));
    });
    renderStreamView();
  });

  $("#collapse-all-btn").addEventListener("click", () => {
    state.expandedSteps.clear();
    renderStreamView();
  });

  $("#tl-mode-focus").addEventListener("click", () => {
    state.tlMode = "focus";
    renderTimeline();
  });
  $("#tl-mode-all").addEventListener("click", () => {
    state.tlMode = "all";
    renderTimeline();
  });
  $("#tl-layout-lanes").addEventListener("click", () => {
    state.tlLayout = "lanes";
    renderTimeline();
  });
  $("#tl-layout-strip").addEventListener("click", () => {
    state.tlLayout = "strip";
    renderTimeline();
  });
  $("#tl-zoom-in").addEventListener("click", () => {
    state.tlZoom = Math.min(8, state.tlZoom * 2);
    renderTimeline();
  });
  $("#tl-zoom-out").addEventListener("click", () => {
    state.tlZoom = Math.max(1, state.tlZoom / 2);
    renderTimeline();
  });
  $("#tl-prev-turn-btn").addEventListener("click", () => {
    if (!state.trajectory || state.activeTurnIndex <= 0) return;
    state.activeTurnIndex--;
    state.tlMode = "focus";
    renderTimeline();
  });
  $("#tl-next-turn-btn").addEventListener("click", () => {
    if (!state.trajectory || state.activeTurnIndex >= state.trajectory.turns.length - 1) return;
    state.activeTurnIndex++;
    state.tlMode = "focus";
    renderTimeline();
  });
  $("#timeline-minimap").addEventListener("click", (e) => {
    const blk = e.target.closest(".tl-turn-block");
    if (!blk || !state.trajectory) return;
    const idx = Number(blk.dataset.turnIndex);
    state.activeTurnIndex = idx;
    state.tlMode = "focus";
    renderTimeline();
  });

  // Tactile custom overview scrubber + wheel + drag-to-pan on #timeline-strip
  const stripEl = $("#timeline-strip");
  const scrubberTrack = $("#timeline-scrubber-track");
  const scrubberThumb = $("#timeline-scrubber-thumb");
  let dragStartX = 0;
  let dragStartScroll = 0;
  let isDraggingStrip = false;
  let didDragStrip = false;
  let isDraggingThumb = false;
  let thumbStartX = 0;
  let thumbStartScroll = 0;

  stripEl.addEventListener("scroll", syncTimelinePanBar);

  stripEl.addEventListener(
    "wheel",
    (e) => {
      if (stripEl.scrollWidth <= stripEl.clientWidth) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta !== 0) {
        e.preventDefault();
        stripEl.scrollLeft += delta;
      }
    },
    { passive: false }
  );

  stripEl.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || stripEl.scrollWidth <= stripEl.clientWidth) return;
    isDraggingStrip = true;
    didDragStrip = false;
    dragStartX = e.clientX;
    dragStartScroll = stripEl.scrollLeft;
    stripEl.classList.add("is-dragging");
  });

  scrubberThumb.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    isDraggingThumb = true;
    thumbStartX = e.clientX;
    thumbStartScroll = stripEl.scrollLeft;
    scrubberThumb.classList.add("dragging");
  });

  scrubberTrack.addEventListener("mousedown", (e) => {
    if (e.target === scrubberThumb) return;
    const rect = scrubberTrack.getBoundingClientRect();
    const maxScroll = Math.max(0, stripEl.scrollWidth - stripEl.clientWidth);
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    stripEl.scrollLeft = ratio * maxScroll;
  });

  window.addEventListener("mousemove", (e) => {
    if (isDraggingStrip) {
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 4) didDragStrip = true;
      stripEl.scrollLeft = dragStartScroll - dx;
    }
    if (isDraggingThumb) {
      const maxScroll = Math.max(0, stripEl.scrollWidth - stripEl.clientWidth);
      const trackW = scrubberTrack.clientWidth || 1;
      const thumbW = scrubberThumb.clientWidth || 28;
      const maxThumbX = Math.max(1, trackW - thumbW);
      const dx = e.clientX - thumbStartX;
      stripEl.scrollLeft = thumbStartScroll + (dx / maxThumbX) * maxScroll;
    }
  });

  window.addEventListener("mouseup", () => {
    if (isDraggingStrip) {
      isDraggingStrip = false;
      stripEl.classList.remove("is-dragging");
    }
    if (isDraggingThumb) {
      isDraggingThumb = false;
      scrubberThumb.classList.remove("dragging");
    }
  });

  window.addEventListener("resize", syncTimelinePanBar);

  stripEl.addEventListener("click", (e) => {
    if (didDragStrip) {
      didDragStrip = false;
      return;
    }
    const seg = e.target.closest(".tl-seg:not(.is-empty)");
    if (!seg || !seg.dataset.stepId) return;
    showInspectorPanel();
    jumpToStep(seg.dataset.stepId, true);
  });

  $("#view-stream").addEventListener("click", (e) => {
    const turnHead = e.target.closest(".turn-header");
    if (turnHead) {
      const card = turnHead.closest(".turn-card");
      const tid = card.dataset.turnId;
      if (state.expandedTurns.has(tid)) {
        state.expandedTurns.delete(tid);
        card.classList.add("collapsed");
      } else {
        state.expandedTurns.add(tid);
        const stepsEl = card.querySelector(".turn-steps");
        if (stepsEl && stepsEl.dataset.rendered !== "true" && state.trajectory) {
          const turn = state.trajectory.turns.find((tn) => tn.id === tid);
          if (turn) {
            stepsEl.innerHTML = getVisibleTurnSteps(turn).map(renderStepCard).join("");
            stepsEl.dataset.rendered = "true";
          }
        }
        card.classList.remove("collapsed");
      }
      return;
    }

    const stepHead = e.target.closest(".step-head");
    if (stepHead) {
      const card = stepHead.closest(".step-card");
      const sid = card.dataset.stepId;
      if (state.expandedSteps.has(sid)) state.expandedSteps.delete(sid);
      else state.expandedSteps.add(sid);
      state.selectedStepId = sid;
      showInspectorPanel();
      const step = state.stepById.get(sid);
      if (step) {
        document.querySelectorAll(".step-card.selected").forEach((el) => el.classList.remove("selected"));
        card.outerHTML = renderStepCard(step);
      } else {
        renderStreamView();
      }
      renderTimeline();
      renderInspector();
      syncUrlHash(state.activeSessionId, state.selectedStepId);
    }
  });

  $("#view-flow").addEventListener("click", (e) => {
    const row = e.target.closest("tr[data-jump-step]");
    if (!row) return;
    showInspectorPanel();
    jumpToStep(row.dataset.jumpStep, true);
  });

  $$(".insp-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.inspectorTab = tab.dataset.inspTab;
      $$(".insp-tab").forEach((x) => x.classList.toggle("active", x === tab));
      renderInspector();
    });
  });

  $("#inspector-body").addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy-btn");
    if (!btn) return;
    const target = document.getElementById(btn.dataset.copyTarget);
    if (!target) return;
    await navigator.clipboard.writeText(target.textContent || "");
    const old = btn.textContent;
    btn.textContent = t("copied");
    setTimeout(() => (btn.textContent = old), 1200);
  });

  let searchDebounceTimer = null;
  const runSearch = () => {
    searchDebounceTimer = null;
    computeSearchMatches();
    if (state.searchQuery.trim() && state.view !== "stream") {
      switchView("stream");
    } else {
      renderStreamView();
    }
  };

  $("#step-search-input").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(runSearch, 150);
  });

  $("#step-search-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
        runSearch();
      }
      if (state.searchMatches.length === 0) return;
      e.preventDefault();
      if (e.shiftKey) {
        state.searchCursor = (state.searchCursor - 1 + state.searchMatches.length) % state.searchMatches.length;
      } else {
        state.searchCursor = Math.max(0, state.searchCursor);
      }
      updateSearchCountUI();
      showInspectorPanel();
      jumpToStep(state.searchMatches[state.searchCursor], true);
      if (!e.shiftKey && state.searchMatches.length > 1) {
        state.searchCursor = (state.searchCursor + 1) % state.searchMatches.length;
      }
    }
  });

  $("#search-next-btn").addEventListener("click", () => {
    if (!state.searchMatches.length) return;
    state.searchCursor = (state.searchCursor + 1) % state.searchMatches.length;
    updateSearchCountUI();
    jumpToStep(state.searchMatches[state.searchCursor], true);
  });

  $("#search-prev-btn").addEventListener("click", () => {
    if (!state.searchMatches.length) return;
    state.searchCursor = (state.searchCursor - 1 + state.searchMatches.length) % state.searchMatches.length;
    updateSearchCountUI();
    jumpToStep(state.searchMatches[state.searchCursor], true);
  });

  $("#file-upload-input").addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (f) uploadFile(f);
    e.target.value = "";
  });

  // Drag & Drop anywhere
  let dragCounter = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragCounter++;
    $("#drop-overlay").classList.remove("hidden");
  });
  window.addEventListener("dragleave", () => {
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) $("#drop-overlay").classList.add("hidden");
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragCounter = 0;
    $("#drop-overlay").classList.add("hidden");
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadFile(file);
  });

  // Shortcuts modal
  const shortcutsModal = $("#shortcuts-modal");
  const toggleShortcutsModal = (force) => {
    if (!shortcutsModal) return;
    if (typeof force === "boolean") shortcutsModal.classList.toggle("hidden", !force);
    else shortcutsModal.classList.toggle("hidden");
  };
  $("#shortcuts-btn")?.addEventListener("click", () => toggleShortcutsModal());
  $("#close-shortcuts-btn")?.addEventListener("click", () => toggleShortcutsModal(false));
  shortcutsModal?.addEventListener("click", (e) => {
    if (e.target === shortcutsModal) toggleShortcutsModal(false);
  });

  // URL hash navigation
  window.addEventListener("hashchange", async () => {
    const hash = readUrlHash();
    if (!hash.session) return;
    if (hash.session !== state.activeSessionId && state.sessions.some((s) => s.id === hash.session)) {
      await loadTrajectory(hash.session, hash.step);
    } else if (hash.step && hash.step !== state.selectedStepId && state.stepById.has(hash.step)) {
      jumpToStep(hash.step, true);
    }
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const inInput = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "");

    if (e.key === "Escape") {
      if (shortcutsModal && !shortcutsModal.classList.contains("hidden")) {
        toggleShortcutsModal(false);
        return;
      }
      if (inInput) {
        document.activeElement.blur();
      }
      return;
    }

    if (e.key === "/" && !inInput) {
      e.preventDefault();
      $("#step-search-input").focus();
      return;
    }
    if (inInput) return;

    if (e.key === "?") {
      e.preventDefault();
      toggleShortcutsModal();
      return;
    }
    if (e.key === "b" || e.key === "B") {
      e.preventDefault();
      $("#toggle-sidebar-btn").click();
      return;
    }
    if (e.key === "i" || e.key === "I") {
      e.preventDefault();
      $("#toggle-inspector-btn").click();
      return;
    }
    if (!state.trajectory) return;

    if (e.key === "j" || e.key === "k") {
      const allIds = [];
      state.trajectory.turns.forEach((tn) => tn.steps.forEach((s) => allIds.push(s.id)));
      if (!allIds.length) return;
      const curIdx = allIds.indexOf(state.selectedStepId);
      const nextIdx =
        e.key === "j"
          ? Math.min(allIds.length - 1, curIdx + 1)
          : Math.max(0, curIdx <= 0 ? 0 : curIdx - 1);
      jumpToStep(allIds[nextIdx], true);
      return;
    }
    if (e.key === "Enter" && state.selectedStepId) {
      const sid = state.selectedStepId;
      const step = state.stepById.get(sid);
      if (!step) return;
      e.preventDefault();
      if (state.expandedSteps.has(sid)) state.expandedSteps.delete(sid);
      else state.expandedSteps.add(sid);
      const card = document.querySelector(`.step-card[data-step-id="${CSS.escape(sid)}"]`);
      if (card) card.outerHTML = renderStepCard(step);
      else renderStreamView();
      return;
    }
    if (e.key === "e" || e.key === "E") {
      const errIds = [];
      state.trajectory.turns.forEach((tn) =>
        tn.steps.forEach((s) => {
          if (s.isError) errIds.push(s.id);
        })
      );
      if (!errIds.length) return;
      e.preventDefault();
      state.errCursor = (state.errCursor + 1) % errIds.length;
      showInspectorPanel();
      jumpToStep(errIds[state.errCursor], true);
      return;
    }
    if (e.key === "[" || e.key === "]") {
      const turns = state.trajectory.turns || [];
      if (!turns.length) return;
      e.preventDefault();
      const delta = e.key === "]" ? 1 : -1;
      const nextTurnIdx = Math.max(0, Math.min(turns.length - 1, state.activeTurnIndex + delta));
      const targetTurn = turns[nextTurnIdx];
      if (targetTurn && targetTurn.steps.length > 0) {
        jumpToStep(targetTurn.steps[0].id, false);
      }
    }
  });
}

wireEvents();
fetchSessions();
