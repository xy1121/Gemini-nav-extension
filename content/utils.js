// Gemini 导航助手 - 工具函数

(() => {
  const DEFAULT_PREVIEW_LEN = 50;

  // 折叠多余空白
  function collapseWhitespace(text) {
    return text.replace(/\s+/g, " ").trim();
  }

  // 移除代码块
  function stripCode(text) {
    const noFence = text.replace(/```[\s\S]*?```/g, " ");
    return noFence.replace(/`[^`]*`/g, " ");
  }

  // 构建预览文本
  function buildPreview(text, maxLen = DEFAULT_PREVIEW_LEN) {
    const cleaned = collapseWhitespace(stripCode(text || ""));
    if (!cleaned) return "（无文本）";
    if (cleaned.length <= maxLen) return cleaned;
    return `${cleaned.slice(0, maxLen)}…`;
  }

  // 节流函数
  function throttle(fn, wait = 200) {
    let timer = null;
    let lastArgs = null;
    return (...args) => {
      lastArgs = args;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        fn(...lastArgs);
      }, wait);
    };
  }

  // RAF 防抖
  function rafDebounce(fn) {
    let rafId = null;
    return (...args) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => fn(...args));
    };
  }

  // 暴露给全局
  window.GeminiNavUtils = {
    buildPreview,
    throttle,
    rafDebounce
  };
})();
