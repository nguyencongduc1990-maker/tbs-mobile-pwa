
/**
 * TBS MOBILE V2.8.3
 * Centralized Application Management - READ ONLY
 *
 * Data source: Google Sheets via protected Backend API.
 * No localStorage.
 * No Firebase initialization.
 * No database write operations.
 */

"use strict";

const API_URL_V283 =
  "https://tbs-mobile-api.nguyencongduc1990.workers.dev";

const state = {
  apps: [],
  category: null,
  status: "IDLE",
  requestVersion: 0,
  controller: null,
  initialized: false
};

const $ = id => document.getElementById(id);


/**
 * Validate application URL.
 * Only HTTPS URLs without embedded credentials.
 */
function isValidAppUrlV283(value) {
  if (typeof value !== "string") {
    return false;
  }

  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );

  } catch {
    return false;
  }
}


/**
 * Validate and normalize Backend application data.
 */
function normalizeAppV283(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  if (
    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    !item.id.trim() ||
    !item.name.trim() ||
    !isValidAppUrlV283(item.url)
  ) {
    return null;
  }

  const sortOrder = Number(item.sortOrder);

  return {
    id: item.id.trim(),
    name: item.name.trim(),
    url: new URL(item.url.trim()).href,

    category:
      typeof item.category === "string"
        ? item.category.trim() || "Khác"
        : "Khác",

    icon:
      typeof item.icon === "string"
        ? item.icon.trim() || "🌐"
        : "🌐",

    sortOrder:
      Number.isFinite(sortOrder)
        ? sortOrder
        : 0
  };
}


/**
 * Render application status.
 */
function showAppsMessageV283(message) {
  const grid = $("grid");

  grid.replaceChildren();

  const element = document.createElement("p");

  element.className = "empty";
  element.style.gridColumn = "1 / -1";
  element.textContent = message;
  element.setAttribute("role", "status");

  grid.append(element);
}


/**
 * Update application state.
 */
function setAppsStateV283(status) {
  state.status = status;
  renderAppsV283();
}


/**
 * Render category filters.
 */
function renderFiltersV283() {
  const filters = $("filters");

  const categories = [
    ...new Set(
      state.apps.map(app => app.category)
    )
  ].sort((a, b) => a.localeCompare(b, "vi"));

  if (
    state.category !== null &&
    !categories.includes(state.category)
  ) {
    state.category = null;
  }

  const options = [
    { value: null, label: "Tất cả" },

    ...categories.map(category => ({
      value: category,
      label: category
    }))
  ];

  filters.replaceChildren();

  for (const option of options) {
    const button = document.createElement("button");

    const active =
      option.value === state.category;

    button.type = "button";

    button.className =
      "pill" + (active ? " active" : "");

    button.textContent = option.label;

    button.setAttribute(
      "aria-pressed",
      String(active)
    );

    button.addEventListener("click", () => {
      state.category = option.value;

      renderFiltersV283();
      renderAppsV283();
    });

    filters.append(button);
  }
}


/**
 * Create a safe application tile.
 */
function createAppTileV283(app) {
  if (!isValidAppUrlV283(app.url)) {
    return null;
  }

  const card = document.createElement("div");
  card.className = "tile";

  const link = document.createElement("a");

  link.className = "open";
  link.href = app.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const emoji = document.createElement("div");
  emoji.className = "emoji";
  emoji.textContent = app.icon;

  const name = document.createElement("strong");
  name.textContent = app.name;

  const category = document.createElement("small");
  category.textContent = app.category;

  link.append(emoji, name, category);
  card.append(link);

  return card;
}


/**
 * Render application list.
 */
function renderAppsV283() {
  const grid = $("grid");
  const count = $("count");

  grid.replaceChildren();
  count.textContent = "";

  if (state.status === "IDLE") {
    return;
  }

  if (state.status === "LOADING") {
    showAppsMessageV283(
      "Đang tải danh sách ứng dụng..."
    );

    return;
  }

  if (state.status === "ERROR") {
    showAppsMessageV283(
      "Không thể tải danh sách ứng dụng. " +
      "Vui lòng tải lại trang để thử lại."
    );

    return;
  }

  if (state.status !== "READY") {
    return;
  }

  const query = $("search")
    .value
    .trim()
    .toLocaleLowerCase("vi");

  const shown = state.apps.filter(app => {
    const matchesCategory =
      state.category === null ||
      app.category === state.category;

    const matchesSearch =
      app.name
        .toLocaleLowerCase("vi")
        .includes(query);

    return matchesCategory && matchesSearch;
  });

  count.textContent =
    `${shown.length} ứng dụng`;

  if (state.apps.length === 0) {
    showAppsMessageV283(
      "Chưa có ứng dụng nào được thiết lập."
    );

    return;
  }

  if (shown.length === 0) {
    showAppsMessageV283(
      "Không tìm thấy ứng dụng phù hợp."
    );

    return;
  }

  const fragment =
    document.createDocumentFragment();

  for (const app of shown) {
    const tile = createAppTileV283(app);

    if (tile) {
      fragment.append(tile);
    }
  }

  grid.append(fragment);
}


/**
 * Cancel pending requests and clear session data.
 */
export function clearAppsV283() {
  state.requestVersion++;

  if (state.controller) {
    state.controller.abort();
    state.controller = null;
  }

  state.apps = [];
  state.category = null;
  state.status = "IDLE";

  $("search").value = "";
  $("filters").replaceChildren();
  $("grid").replaceChildren();
  $("count").textContent = "";

  const editor = $("editor");

  if (editor?.open) {
    editor.close();
  }
}


/**
 * Load application list after Backend approval.
 *
 * getToken: obtains Firebase ID Token.
 * isSessionValid: verifies the approved session.
 * onAccessDenied: locks the application.
 */
export async function loadAppsV283({
  getToken,
  isSessionValid,
  onAccessDenied
}) {
  if (!isSessionValid()) {
    return;
  }

  clearAppsV283();

  const requestVersion =
    state.requestVersion;

  const controller = new AbortController();

  state.controller = controller;

  const isCurrentRequest = () =>
    requestVersion === state.requestVersion &&
    !controller.signal.aborted &&
    isSessionValid();

  setAppsStateV283("LOADING");

  try {
    const token = await getToken();

    if (!isCurrentRequest()) {
      return;
    }

    const response = await fetch(
      `${API_URL_V283}/apps/list`,
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${token}`
        },

        cache: "no-store",
        signal: controller.signal
      }
    );

    if (!isCurrentRequest()) {
      return;
    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      clearAppsV283();

      onAccessDenied(response.status);

      return;
    }

    if (!response.ok) {
      throw new Error(
        `APPS_HTTP_${response.status}`
      );
    }

    const result = await response.json();

    if (!isCurrentRequest()) {
      return;
    }

    if (
      result.authenticated === false ||
      result.authorized === false
    ) {
      clearAppsV283();

      onAccessDenied(403);

      return;
    }

    if (
      result.success !== true ||
      result.authenticated !== true ||
      result.authorized !== true ||
      result.database !== "PROTECTED" ||
      result.action !== "LIST_APPS" ||
      !Array.isArray(result.apps)
    ) {
      throw new Error("INVALID_APPS_RESPONSE");
    }

    const uniqueApps = new Map();

    let skipped = 0;

    for (const item of result.apps) {
      const app = normalizeAppV283(item);

      if (!app || uniqueApps.has(app.id)) {
        skipped++;
        continue;
      }

      uniqueApps.set(app.id, app);
    }

    state.apps = [...uniqueApps.values()];

    state.apps.sort((a, b) =>
      a.sortOrder - b.sortOrder ||
      a.name.localeCompare(b.name, "vi")
    );

    renderFiltersV283();
    setAppsStateV283("READY");

    console.log(
      "TBS V2.8.3 LIST_APPS: PASS",
      {
        count: state.apps.length,
        skipped
      }
    );

    if (skipped > 0) {
      console.warn(
        "TBS V2.8.3 INVALID OR DUPLICATE APPS:",
        skipped
      );
    }

  } catch (error) {
    if (!isCurrentRequest()) {
      return;
    }

    state.apps = [];
    state.category = null;

    $("filters").replaceChildren();

    setAppsStateV283("ERROR");

    console.error(
      "TBS V2.8.3 LIST_APPS ERROR:",
      error.message
    );

  } finally {
    if (state.controller === controller) {
      state.controller = null;
    }
  }
}


/**
 * Initialize read-only application interface.
 */
export function initAppsV283() {
  if (state.initialized) {
    return;
  }

  const requiredIds = [
    "search",
    "filters",
    "grid",
    "count"
  ];

  for (const id of requiredIds) {
    if (!$(id)) {
      throw new Error(
        `APPS_DOM_MISSING: ${id}`
      );
    }
  }

  // Disable features not supported by V2.8.3.
  const unsupportedControls = [
    $("add"),
    $("backup"),
    $("import"),
    $("file"),

    ...document.querySelectorAll(
      '[data-view="fav"]'
    )
  ];

  for (const element of unsupportedControls) {
    if (element) {
      element.hidden = true;
      element.disabled = true;
    }
  }

  $("search").addEventListener(
    "input",
    renderAppsV283
  );

  document
    .querySelectorAll('[data-view="all"]')
    .forEach(button => {
      button.addEventListener("click", () => {
        state.category = null;

        $("search").value = "";

        renderFiltersV283();
        renderAppsV283();
      });
    });

  clearAppsV283();

  state.initialized = true;

  console.log(
    "TBS V2.8.3 APPS MODULE: INITIALIZED"
  );
}
