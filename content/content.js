// Gemini 对话导航助手 - Content Script
// 精准提取用户输入的原始问题

(() => {
  'use strict';

  // ============ 配置常量 ============
  const PANEL_ID = "gemini-nav-panel";
  const LIST_ID = "gemini-nav-list";
  const STORAGE_KEY = "gemini_nav_state";
  const HIGHLIGHT_CLASS = "gemini-nav-highlight";
  const DEBUG = true;

  // ============ 状态管理 ============
  const state = {
    collapsed: false,
    lastSelectedId: null,
    items: []
  };

  // ============ 工具函数 ============
  function log(...args) {
    if (DEBUG) {
      console.log("[Gemini Nav]", ...args);
    }
  }

  // 查找主对话容器（排除侧边栏）
  function findChatContainer() {
    const main = document.querySelector("main");
    const nav = document.querySelector("nav");

    if (main) {
      log("找到主容器: main");
    }
    if (nav) {
      log("找到侧边栏: nav（将被排除）");
    }

    return { main, nav };
  }

  // ============ 核心提取逻辑 ============

  /**
   * 精准提取用户消息 - 按容器分组，避免拆分
   */
  function extractUserMessages() {
    log("===============================");
    log("开始提取用户消息");
    log("===============================");

    const containers = findChatContainer();
    if (!containers || !containers.main) {
      log("❌ 未找到主容器");
      return [];
    }

    const { main, nav } = containers;
    const messages = [];
    const processedContainers = new Set();

    // 查找所有用户输入的文本元素
    const allQueryElements = main.querySelectorAll('p.query-text-line.ng-star-inserted');
    log(`找到 ${allQueryElements.length} 个文本元素`);

    allQueryElements.forEach((queryEl, index) => {
      // 1. 排除侧边栏
      if (nav && nav.contains(queryEl)) {
        log(`跳过：第 ${index + 1} 个元素在侧边栏`);
        return;
      }

      // 2. 查找用户消息的容器（多个 p.query-text-line 可能共享同一个容器）
      let messageContainer = queryEl.parentElement;

      // 向上查找，寻找用户消息的真正容器
      // 通常是包含多个 query-text-line 的父级 div
      let tempContainer = messageContainer;
      for (let i = 0; i < 5; i++) {
        if (!tempContainer || tempContainer === main) break;

        // 如果这一层包含多个 query-text-line，说明是消息容器
        const queryLinesInContainer = tempContainer.querySelectorAll('p.query-text-line.ng-star-inserted');
        if (queryLinesInContainer.length > 0) {
          messageContainer = tempContainer;
        }

        tempContainer = tempContainer.parentElement;
      }

      // 3. 检查是否已经处理过这个容器（避免重复）
      if (processedContainers.has(messageContainer)) {
        return;
      }
      processedContainers.add(messageContainer);

      // 4. 提取该容器内所有 query-text-line 的文本，合并成完整消息
      const queryLines = messageContainer.querySelectorAll('p.query-text-line.ng-star-inserted');
      const textParts = [];

      queryLines.forEach(line => {
        const text = (line.textContent || line.innerText || '').trim();
        if (text.length > 0) {
          textParts.push(text);
        }
      });

      if (textParts.length === 0) {
        log(`跳过：容器无有效文本`);
        return;
      }

      // 5. 合并文本（用空格或换行连接）
      const userText = textParts.join(' ');

      // 6. 过滤无效内容
      if (!isValidUserInput(userText)) {
        log(`过滤：${userText.substring(0, 30)}...`);
        return;
      }

      // 7. 添加到列表
      const msgIndex = messages.length + 1;
      const id = `msg_${String(msgIndex).padStart(4, "0")}`;

      messageContainer.dataset.geminiNavId = id;

      const preview = buildPreview(userText);

      messages.push({
        id,
        index: msgIndex,
        element: messageContainer,
        text: userText,
        preview
      });

      log(`✅ 消息 ${msgIndex}: ${preview}`);
    });

    log(`===============================`);
    log(`总共提取 ${messages.length} 条用户消息`);
    log(`===============================`);

    return messages;
  }


  /**
   * 验证是否是有效的用户输入
   */
  function isValidUserInput(text) {
    if (!text || text.length === 0) {
      return false;
    }

    // 太短的不要
    if (text.length < 2) {
      return false;
    }

    // 排除 UI 关键词
    const uiKeywords = [
      'conversation with gemini',
      'show thinking',
      'hide thinking',
      'copy code',
      'run code',
      'search',
      'ctrl+',
      'shift+',
      'click here',
      'button',
      'menu'
    ];

    const lowerText = text.toLowerCase();
    for (const keyword of uiKeywords) {
      if (lowerText.includes(keyword)) {
        return false;
      }
    }

    // 排除纯数字序号
    if (/^[\d\s.]+$/.test(text)) {
      return false;
    }

    return true;
  }

  /**
   * 构建预览文本
   */
  function buildPreview(text) {
    const { buildPreview: utilBuildPreview } = window.GeminiNavUtils || {};

    if (utilBuildPreview) {
      return utilBuildPreview(text);
    }

    // 备用方案
    const maxLen = 50;
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLen) return cleaned;
    return `${cleaned.slice(0, maxLen)}…`;
  }

  // ============ UI 渲染 ============

  function injectPanel() {
    if (document.getElementById(PANEL_ID)) {
      return;
    }

    log("创建导航面板");

    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.className = "gemini-nav-panel";

    panel.innerHTML = `
      <div class="nav-header">
        <div class="nav-title">对话导航</div>
        <button class="toggle-btn" type="button" aria-label="折叠/展开">−</button>
      </div>
      <div class="nav-content" id="${LIST_ID}"></div>
    `;

    document.body.appendChild(panel);

    const toggleBtn = panel.querySelector(".toggle-btn");
    toggleBtn.addEventListener("click", () => {
      state.collapsed = !state.collapsed;
      panel.classList.toggle("collapsed", state.collapsed);
      toggleBtn.textContent = state.collapsed ? "☰" : "−";
      saveState();
    });
  }

  function render(items) {
    const list = document.getElementById(LIST_ID);
    if (!list) return;

    list.innerHTML = "";

    if (items.length === 0) {
      list.innerHTML = '<div class="nav-empty">暂无对话消息<br><small>在右侧输入框发送消息后会自动显示</small></div>';
      return;
    }

    const fragment = document.createDocumentFragment();

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "nav-item";
      row.dataset.id = item.id;

      row.innerHTML = `
        <span class="msg-number">${item.index}</span>
        <span class="msg-preview" title="${item.text}">${item.preview}</span>
      `;

      if (item.id === state.lastSelectedId) {
        row.classList.add("active");
      }

      row.addEventListener("click", () => {
        state.lastSelectedId = item.id;
        saveState();
        scrollToMessage(item);
        render(items);
      });

      fragment.appendChild(row);
    });

    list.appendChild(fragment);
    log(`渲染完成：${items.length} 条消息`);
  }

  function scrollToMessage(item) {
    if (!item || !item.element) return;

    log(`跳转到: ${item.preview}`);

    item.element.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    item.element.classList.add(HIGHLIGHT_CLASS);
    setTimeout(() => {
      item.element.classList.remove(HIGHLIGHT_CLASS);
    }, 2000);
  }

  // ============ 监听器 ============

  function observe(mainEl) {
    const { throttle, rafDebounce } = window.GeminiNavUtils || {};

    const updateFn = () => {
      log("检测到 DOM 变化");
      state.items = extractUserMessages();
      render(state.items);
    };

    const update = (throttle && rafDebounce)
      ? rafDebounce(throttle(updateFn, 500))
      : updateFn;

    const observer = new MutationObserver(() => update());
    observer.observe(mainEl, {
      childList: true,
      subtree: true
    });

    log("MutationObserver 已设置");
  }

  function watchRouteChange() {
    let lastHref = location.href;

    const check = () => {
      if (location.href !== lastHref) {
        log("URL 变化，刷新导航");
        lastHref = location.href;

        const containers = findChatContainer();
        if (containers && containers.main) {
          state.items = extractUserMessages();
          render(state.items);
        }
      }
    };

    setInterval(check, 1000);
    log("路由监听已启动");
  }

  // ============ 状态管理 ============

  function loadState() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        const saved = result[STORAGE_KEY] || {};
        state.collapsed = !!saved.collapsed;
        state.lastSelectedId = saved.lastSelectedId || null;
        log("状态已恢复:", state.collapsed ? "收起" : "展开");
        resolve();
      });
    });
  }

  function saveState() {
    chrome.storage.local.set({
      [STORAGE_KEY]: {
        collapsed: state.collapsed,
        lastSelectedId: state.lastSelectedId
      }
    });
  }

  // ============ 初始化 ============

  async function init() {
    log("========================================");
    log("Gemini 对话导航助手启动");
    log("========================================");

    injectPanel();
    await loadState();

    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      panel.classList.toggle("collapsed", state.collapsed);
      const toggleBtn = panel.querySelector(".toggle-btn");
      if (toggleBtn) {
        toggleBtn.textContent = state.collapsed ? "☰" : "−";
      }
    }

    const containers = findChatContainer();
    if (!containers || !containers.main) {
      log("未找到主容器，延迟重试");
      return;
    }

    state.items = extractUserMessages();
    render(state.items);
    observe(containers.main);
    watchRouteChange();

    log("初始化完成");
    log("========================================");
  }

  function retryInit(maxRetries = 10) {
    let attempts = 0;

    const timer = setInterval(() => {
      attempts += 1;

      const containers = findChatContainer();
      if (containers && containers.main && containers.main !== document.body) {
        clearInterval(timer);
        log(`初始化成功（第 ${attempts} 次尝试）`);
        init();
        return;
      }

      if (attempts >= maxRetries) {
        clearInterval(timer);
        log(`达到最大重试次数（${maxRetries}），使用当前环境初始化`);
        init();
      }
    }, 1000);
  }

  // ============ 启动 ============
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.GeminiNavUtils) {
        retryInit();
      } else {
        setTimeout(() => retryInit(), 500);
      }
    });
  } else {
    if (window.GeminiNavUtils) {
      retryInit();
    } else {
      setTimeout(() => retryInit(), 500);
    }
  }

})();
