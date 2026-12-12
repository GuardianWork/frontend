/**
 * Recording chrome: an address bar plus role/scenario labels.
 *
 * The recorder captures page content only, so the production URL would never be
 * visible in the video. This overlay draws a slim browser bar with the current
 * URL (no query string, so invitation or confirmation secrets never leak) and
 * keeps the role and scenario badges the defence script asks for.
 *
 * Labels live in sessionStorage so they survive same-origin navigation. The URL
 * is read from the live location on every render, including client-side route
 * changes, because the video must show the deployed origin, not localhost.
 */
const KEY = "guardianwork_demo_overlay";
const ROOT_ID = "__gw_demo_overlay";
const STYLE_ID = "__gw_demo_overlay_style";
const CHROME_CLASS = "__gw_chrome_on";
const CHROME_HEIGHT = 44;

const CSS = `
html.${CHROME_CLASS} body { padding-top: ${CHROME_HEIGHT}px; }
html.${CHROME_CLASS} .workspace-shell { height: calc(100dvh - ${CHROME_HEIGHT}px) !important; }
html.${CHROME_CLASS} .nav-n1b { top: ${CHROME_HEIGHT}px; }
#${ROOT_ID} {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483000;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
#${ROOT_ID} .__gw_chrome {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: ${CHROME_HEIGHT}px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 14px;
  background: #dfe2e8;
  border-bottom: 1px solid #c8ccd4;
}
#${ROOT_ID} .__gw_dots { display: flex; gap: 7px; flex: none; }
#${ROOT_ID} .__gw_dots i {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  display: block;
}
#${ROOT_ID} .__gw_dots .__gw_red { background: #ff5f57; }
#${ROOT_ID} .__gw_dots .__gw_yellow { background: #febc2e; }
#${ROOT_ID} .__gw_dots .__gw_green { background: #28c840; }
#${ROOT_ID} .__gw_address {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(760px, 56vw);
  height: 30px;
  margin: 0 auto;
  padding: 0 14px;
  border: 1px solid #d3d6dc;
  border-radius: 999px;
  background: #fff;
  color: #3c4043;
  font-size: 13.5px;
  letter-spacing: 0.1px;
  white-space: nowrap;
  overflow: hidden;
}
#${ROOT_ID} .__gw_address svg { flex: none; color: #5f6368; }
#${ROOT_ID} .__gw_url { overflow: hidden; text-overflow: ellipsis; }
#${ROOT_ID} .__gw_url strong { font-weight: 600; color: #202124; }
#${ROOT_ID} .__gw_badge {
  max-width: min(52vw, 720px);
  padding: 6px 13px;
  border-radius: 9px;
  background: rgba(17, 24, 39, 0.82);
  color: #fff;
  font-size: 14px;
  line-height: 1.3;
  letter-spacing: 0.2px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
}
#${ROOT_ID} .__gw_role { flex: none; background: rgba(17, 24, 39, 0.88); font-size: 13px; }
#${ROOT_ID} .__gw_scenario {
  position: fixed;
  top: ${CHROME_HEIGHT + 16}px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 76, 129, 0.92);
}
#${ROOT_ID} .__gw_note {
  position: fixed;
  bottom: 16px;
  left: 16px;
  font-size: 13px;
}
`;

export async function installOverlay(page) {
  await page.addInitScript(
    ({ key, rootId, styleId, css, chromeClass, chromeHeight }) => {
      const render = () => {
        if (!document.body) return;
        document.documentElement.classList.add(chromeClass);
        let style = document.getElementById(styleId);
        if (!style) {
          style = document.createElement("style");
          style.id = styleId;
          style.textContent = css;
          document.head.append(style);
        }
        let root = document.getElementById(rootId);
        if (!root) {
          root = document.createElement("div");
          root.id = rootId;
          root.setAttribute("aria-hidden", "true");
          document.body.append(root);
        }
        let labels = {};
        try {
          labels = JSON.parse(sessionStorage.getItem(key) || "{}");
        } catch {
          labels = {};
        }
        root.replaceChildren();

        // Browser bar: window dots, the deployed URL, role badge on the right.
        const chrome = document.createElement("div");
        chrome.className = "__gw_chrome";
        chrome.style.height = `${chromeHeight}px`;

        const dots = document.createElement("div");
        dots.className = "__gw_dots";
        for (const name of ["red", "yellow", "green"]) {
          const dot = document.createElement("i");
          dot.className = `__gw_${name}`;
          dots.append(dot);
        }
        chrome.append(dots);

        const address = document.createElement("div");
        address.className = "__gw_address";
        address.innerHTML =
          '<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path fill="currentColor" d="M6 0a3.5 3.5 0 0 0-3.5 3.5V5H2a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-.5V3.5A3.5 3.5 0 0 0 6 0Zm2 5H4V3.5a2 2 0 1 1 4 0V5Z"/></svg>';
        const url = document.createElement("span");
        url.className = "__gw_url";
        const host = document.createElement("strong");
        host.textContent = location.host;
        url.append(host, document.createTextNode(location.pathname || "/"));
        address.append(url);
        chrome.append(address);

        if (labels.role) {
          const role = document.createElement("div");
          role.className = "__gw_badge __gw_role";
          role.textContent = labels.role;
          chrome.append(role);
        }
        root.append(chrome);

        const badge = (text, className) => {
          if (!text) return;
          const element = document.createElement("div");
          element.className = `__gw_badge ${className}`;
          element.textContent = text;
          root.append(element);
        };
        badge(labels.scenario, "__gw_scenario");
        badge(labels.note, "__gw_note");
      };
      window.__gwDemoOverlayRender = render;

      // Client-side routes update the address without a new document, so patch
      // history to keep the bar in sync with the page the viewer sees.
      for (const method of ["pushState", "replaceState"]) {
        const original = history[method].bind(history);
        history[method] = (...args) => {
          original(...args);
          render();
        };
      }
      window.addEventListener("popstate", render);

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", render, { once: true });
      } else {
        render();
      }
    },
    {
      key: KEY,
      rootId: ROOT_ID,
      styleId: STYLE_ID,
      css: CSS,
      chromeClass: CHROME_CLASS,
      chromeHeight: CHROME_HEIGHT,
    },
  );
}

/** Merges labels; pass null/undefined to clear one. */
export async function setOverlay(page, labels) {
  await page.evaluate(
    ({ key, patch }) => {
      let current = {};
      try {
        current = JSON.parse(sessionStorage.getItem(key) || "{}");
      } catch {
        current = {};
      }
      const next = { ...current };
      for (const [name, value] of Object.entries(patch)) {
        if (value === null || value === undefined) delete next[name];
        else next[name] = value;
      }
      sessionStorage.setItem(key, JSON.stringify(next));
      window.__gwDemoOverlayRender?.();
    },
    { key: KEY, patch: labels },
  );
}
