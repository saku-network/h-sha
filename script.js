try {
  localStorage.removeItem("hosha-local-chat");
} catch (error) {
  console.error("Could not remove data from the retired local Chat app.", error);
}

VANTA.FOG({
  el: "#vanta-fog-container",
  mouseControls: true,
  touchControls: true,
  gyroControls: false,
  minHeight: 200,
  minWidth: 200,
  highlightColor: 0xf5f6f7,
  midtoneColor: 0xbec4cb,
  lowlightColor: 0x5c646d,
  baseColor: 0x101113,
  blurFactor: 0.75,
  speed: 1,
});

// jsDelivr sends .html files as plain text, so playable ports use the repo's Pages host.
const slyrPagesBaseUrl = "https://kalakaritzu.github.io/slyr/";

const gameSources = {
  slyr: {
    kind: "slyr",
    label: "Slyr Ports",
    list: "https://raw.githubusercontent.com/kalakaritzu/slyr/main/index.html",
    tree: "https://api.github.com/repos/kalakaritzu/slyr/git/trees/main?recursive=1",
  },
  local: {
    kind: "local",
    label: "My Ports",
    list: "assets/json/ports-manifest.json",
  },
  seraph: {
    kind: "catalog",
    label: "Seraph",
    repo: "seraph",
    list: "https://cdn.jsdelivr.net/gh/gmshelf/seraph/seraph.json",
  },
  truffled: {
    kind: "catalog",
    label: "Truffled",
    repo: "truffled",
    list: "https://cdn.jsdelivr.net/gh/gmshelf/truffled/truffled.json",
  },
};

const appsToggle = document.querySelector("#apps-toggle");
const appMenu = document.querySelector("#app-menu");
const gamesToggle = document.querySelector("#games-toggle");
const gameLibrary = document.querySelector("#game-library");
const gameSource = document.querySelector("#game-source");
const gameSearch = document.querySelector("#game-search");
const gameStatus = document.querySelector("#game-status");
const gameList = document.querySelector("#game-list");
const gameStage = document.querySelector("#game-stage");
const gameFrame = document.querySelector("#game-frame");
const stageTitle = document.querySelector("#stage-title");
const randomGameButton = document.querySelector("#random-game");
const roulette = document.querySelector("#roulette");
const rouletteTrack = document.querySelector("#roulette-track");
const browserToggle = document.querySelector("#browser-toggle");
const browserApp = document.querySelector("#browser-app");
const netflixToggle = document.querySelector("#netflix-toggle");
const browserTabsElement = document.querySelector("#browser-tabs");
const browserAddress = document.querySelector("#browser-address");
const browserFrame = document.querySelector("#browser-frame");
const browserHome = document.querySelector("#browser-home");
const browserStatus = document.querySelector("#browser-status");
const browserBookmarkButton = document.querySelector("#browser-bookmark");
const browserBookmarkList = document.querySelector("#browser-bookmark-list");
const browserOpenExternal = document.querySelector("#browser-open-external");
const browserBackButton = document.querySelector("#browser-back");
const browserForwardButton = document.querySelector("#browser-forward");
const browserErudaButton = document.querySelector("#browser-eruda");
const loadedCatalogs = new Map();
let activeGames = [];
let visibleGames = [];
let catalogLoadId = 0;
let rouletteTimer = 0;
let rouletteRunning = false;
let appMenuCloseTimer = 0;
let browserTabId = 0;
let browserTabs = [];
let activeBrowserTabId = 0;
let browserBookmarks = [];
let erudaVisible = false;
let erudaLoading = false;

const sortGames = (games) =>
  games.sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { sensitivity: "base" }),
  );

const resolveRepoUrl = (path, repo) => {
  if (typeof path !== "string" || !path.trim()) {
    throw new Error("The game entry has no URL.");
  }

  const baseUrl = `https://gcore.jsdelivr.net/gh/gmshelf/${repo}/`;
  const gamePath = path.trim();
  const url = new URL(gamePath.replace(/^\/+/, ""), baseUrl);
  if (url.protocol !== "https:" || !url.hostname.endsWith("jsdelivr.net")) {
    throw new Error("Game URLs must use HTTPS.");
  }
  return url.href;
};

const resolveLocalPortUrl = (path) => {
  if (typeof path !== "string" || !path.trim()) {
    throw new Error("Each local port needs a URL path.");
  }

  const baseUrl = new URL("ports/", window.location.href);
  const url = new URL(path.trim().replace(/^\/+/, ""), baseUrl);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
    throw new Error("Local port paths must stay inside the ports folder.");
  }
  return url.href;
};

const parseJsString = (value) => {
  const text = value.trim();
  if ((text[0] !== "'" && text[0] !== '"') || text.at(-1) !== text[0]) {
    throw new Error("Invalid Slyr game metadata.");
  }
  return text
    .slice(1, -1)
    .replace(/\\(['"\\])/g, "$1");
};

const parseCallArguments = (source, openingParen) => {
  const args = [];
  let current = "";
  let depth = 0;
  let quote = "";
  let escaped = false;

  for (let index = openingParen + 1; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      current += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
      current += character;
    } else if (character === "(" || character === "[" || character === "{") {
      depth += 1;
      current += character;
    } else if (character === ")" && depth === 0) {
      args.push(current.trim());
      return args;
    } else if (character === ")" || character === "]" || character === "}") {
      depth -= 1;
      current += character;
    } else if (character === "," && depth === 0) {
      args.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }

  throw new Error("Could not read the Slyr game catalog.");
};

const resolveSlyrCover = (expression, id) => {
  const value = expression.trim();
  let coverPath = "";

  if (/^(?:'|")/.test(value)) {
    coverPath = parseJsString(value);
  } else {
    const storeCapsule = value.match(/^cap\((\d+)\)$/);
    const libraryHero = value.match(/^hero\((\d+)\)$/);
    const storeAsset = value.match(/^STEAM\s*\+\s*(['"])(.*?)\1$/);
    if (storeCapsule) {
      coverPath = `https://cdn.akamai.steamstatic.com/steam/apps/${storeCapsule[1]}/capsule_616x353.jpg`;
    } else if (libraryHero) {
      coverPath = `https://cdn.akamai.steamstatic.com/steam/apps/${libraryHero[1]}/library_hero.jpg`;
    } else if (storeAsset) {
      coverPath = `https://cdn.akamai.steamstatic.com/steam/apps/${storeAsset[2]}`;
    }
  }

  if (!coverPath) coverPath = `thumbs/${id}.jpg`;
  if (/^https:\/\//i.test(coverPath)) return coverPath;
  return new URL(coverPath.replace(/^\/+/, ""), slyrPagesBaseUrl).href;
};

const normalizeSlyrGames = (html, repositoryTree) => {
  const list = html.match(/const\s+GAMES\s*=\s*\[([\s\S]*?)\]\s*;/);
  if (!repositoryTree || repositoryTree.truncated || !Array.isArray(repositoryTree.tree)) {
    throw new Error("Could not scan the complete Slyr ports folder.");
  }

  const catalog = new Map();
  if (list) {
    for (const match of list[1].matchAll(/\bG\s*\(/g)) {
      const openingParen = match.index + match[0].lastIndexOf("(");
      const args = parseCallArguments(list[1], openingParen);
      if (args.length < 4) continue;

      const id = parseJsString(args[0]);
      const name = parseJsString(args[1]);
      const path = parseJsString(args[2]);
      if (path.startsWith("ports/")) {
        catalog.set(id, { name, image: resolveSlyrCover(args[3], id) });
      }
    }
  }

  const files = new Set(
    repositoryTree.tree
      .filter((entry) => entry.type === "blob")
      .map((entry) => entry.path),
  );
  const games = [...files]
    .map((path) => path.match(/^ports\/([^/]+)\/index\.html$/))
    .filter(Boolean)
    .map(([, id]) => {
      const metadata = catalog.get(id);
      const workerPath = `ports/${id}/sw.js`;
      return {
        name:
          metadata?.name ??
          id.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase()),
        url: new URL(`ports/${id}/index.html`, slyrPagesBaseUrl).href,
        serviceWorker: files.has(workerPath)
          ? new URL(workerPath, slyrPagesBaseUrl).href
          : "",
        image: metadata?.image ?? "",
      };
    });

  if (games.length === 0) throw new Error("The Slyr list contains no ported games.");
  return sortGames(games);
};

const normalizeLocalGames = (data) => {
  if (!Array.isArray(data)) {
    throw new Error("assets/json/ports-manifest.json must contain a list of games.");
  }
  if (
    data.some(
      (entry) =>
        !entry ||
        typeof entry.name !== "string" ||
        !entry.name.trim() ||
        typeof entry.url !== "string" ||
        !entry.url.trim() ||
        (entry.image != null && typeof entry.image !== "string"),
    )
  ) {
    throw new Error("Each local port needs a name and a URL path.");
  }

  return sortGames(
    data.map((entry) => ({
      name: entry.name.trim(),
      url: resolveLocalPortUrl(entry.url),
      image:
        typeof entry.image === "string" && entry.image.trim()
          ? resolveLocalPortUrl(entry.image)
          : "",
    })),
  );
};

const showGamesList = () => {
  gameFrame.removeAttribute("src");
  gameStage.hidden = true;
  gameList.hidden = false;
  gameSearch.hidden = false;
};

const createCover = (game, className = "game-card-cover") => {
  const cover = document.createElement("div");
  cover.className =
    className === "game-card-cover" ? className : `game-card-cover ${className}`;
  cover.textContent = game.name.slice(0, 1);
  if (game.image) {
    const image = document.createElement("img");
    image.src = game.image;
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    cover.append(image);
  }
  return cover;
};

const openGame = (game) => {
  cancelRoulette();
  gameFrame.src = game.url;
  gameFrame.title = game.name;
  stageTitle.textContent = game.name;
  gameList.hidden = true;
  gameSearch.hidden = true;
  gameStage.hidden = false;
};

const renderGames = () => {
  const query = gameSearch.value.trim().toLocaleLowerCase();
  visibleGames = activeGames.filter((game) =>
    game.name.toLocaleLowerCase().includes(query),
  );
  const fragment = document.createDocumentFragment();

  for (const game of visibleGames) {
    const button = document.createElement("button");
    button.className = "game-card";
    button.type = "button";
    button.setAttribute("aria-label", `Play ${game.name}`);
    button.append(createCover(game));
    const title = document.createElement("span");
    title.className = "game-card-title";
    title.textContent = game.name;
    button.append(title);
    button.addEventListener("click", () => openGame(game));
    fragment.append(button);
  }

  gameList.replaceChildren(fragment);
  if (visibleGames.length === 0 && activeGames.length > 0) {
    gameStatus.textContent = "No games match your search.";
  } else if (activeGames.length > 0) {
    gameStatus.textContent = `${visibleGames.length} games`;
  } else if (gameSource.value === "local") {
    gameStatus.textContent = "Add ports to ports/ and list them in assets/json/ports-manifest.json.";
  }
};

const normalizeCatalogGames = (data, repo) => {
  const entries = Array.isArray(data)
    ? data
    : Array.isArray(data?.games)
      ? data.games
      : data && typeof data === "object"
        ? [data]
        : [];

  return sortGames(
    entries
      .filter(
        (entry) =>
          entry &&
          typeof entry.name === "string" &&
          entry.name.trim() &&
          typeof entry.url === "string" &&
          entry.url.trim(),
      )
      .map((entry) => ({
        name: entry.name.trim(),
        url: resolveRepoUrl(entry.url, repo),
        image:
          typeof entry.img === "string" && entry.img.trim()
            ? resolveRepoUrl(entry.img, repo)
            : "",
      })),
  );
};

const cancelRoulette = () => {
  window.clearTimeout(rouletteTimer);
  rouletteTimer = 0;
  rouletteRunning = false;
  randomGameButton.disabled = false;
  roulette.hidden = true;
  roulette.setAttribute("aria-hidden", "true");
};

const spinRandomGame = () => {
  if (rouletteRunning) return;
  if (visibleGames.length === 0) {
    gameStatus.textContent = "Load games before starting the roulette.";
    return;
  }

  rouletteRunning = true;
  randomGameButton.disabled = true;
  const winner = visibleGames[Math.floor(Math.random() * visibleGames.length)];
  const spinEntries = Array.from({ length: 38 }, () =>
    visibleGames[Math.floor(Math.random() * visibleGames.length)],
  );
  spinEntries[spinEntries.length - 1] = winner;
  rouletteTrack.replaceChildren(
    ...spinEntries.map((game) => {
      const card = document.createElement("div");
      card.className = "roulette-card";
      card.append(createCover(game, "roulette-cover"));
      const title = document.createElement("span");
      title.textContent = game.name;
      card.append(title);
      return card;
    }),
  );

  rouletteTrack.style.transition = "none";
  rouletteTrack.style.transform = "translateX(0)";
  roulette.hidden = false;
  roulette.setAttribute("aria-hidden", "false");
  rouletteTrack.offsetWidth;

  const finalCard = rouletteTrack.lastElementChild;
  const distance =
    finalCard.offsetLeft + finalCard.offsetWidth / 2 - rouletteTrack.parentElement.clientWidth / 2;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = prefersReducedMotion ? 150 : 4600;
  requestAnimationFrame(() => {
    rouletteTrack.style.transition = `transform ${duration}ms cubic-bezier(0.08, 0.72, 0.08, 1)`;
    rouletteTrack.style.transform = `translateX(-${distance}px)`;
  });

  rouletteTimer = window.setTimeout(() => {
    roulette.hidden = true;
    roulette.setAttribute("aria-hidden", "true");
    rouletteRunning = false;
    randomGameButton.disabled = false;
    openGame(winner);
  }, duration + 250);
};

const loadGames = async () => {
  cancelRoulette();
  const loadId = ++catalogLoadId;
  const source = gameSources[gameSource.value];
  if (!source) {
    gameStatus.textContent = "Choose a valid game source.";
    return;
  }

  showGamesList();
  gameList.replaceChildren();
  gameStatus.textContent = `Loading ${source.label || source.kind} games...`;

  try {
    let games = loadedCatalogs.get(gameSource.value);
    if (!games) {
      if (source.kind === "slyr") {
        const [catalogResponse, treeResponse] = await Promise.all([
          fetch(source.list),
          fetch(source.tree),
        ]);
        if (!catalogResponse.ok) {
          throw new Error(`Could not load Slyr game details (${catalogResponse.status}).`);
        }
        if (!treeResponse.ok) {
          throw new Error(`Could not scan Slyr ports (${treeResponse.status}).`);
        }
        const [catalog, repositoryTree] = await Promise.all([
          catalogResponse.text(),
          treeResponse.json(),
        ]);
        games = normalizeSlyrGames(catalog, repositoryTree);
      } else {
        const response = await fetch(source.list);
        if (!response.ok) {
          throw new Error(`Could not load ${source.label} games (${response.status}).`);
        }
        games =
          source.kind === "local"
            ? normalizeLocalGames(await response.json())
            : normalizeCatalogGames(await response.json(), source.repo);
      }
      if (loadId !== catalogLoadId) return;
      if (games.length === 0 && source.kind !== "local") {
        throw new Error(`The ${source.repo} catalog did not contain valid games.`);
      }
      loadedCatalogs.set(gameSource.value, games);
    }

    if (loadId !== catalogLoadId) return;
    activeGames = games;
    renderGames();
    if (activeGames.length === 0) {
      gameStatus.textContent = "Add ports to ports/ and list them in assets/json/ports-manifest.json.";
    }
  } catch (error) {
    if (loadId !== catalogLoadId) return;
    activeGames = [];
    gameList.replaceChildren();
    gameStatus.textContent = error.message || "Could not load the game list.";
  }
};

const openGames = () => {
  gameLibrary.hidden = false;
  loadGames();
};

const closeGames = () => {
  gameLibrary.hidden = true;
  showGamesList();
};

const closeAppMenu = (restoreFocus = false) => {
  window.clearTimeout(appMenuCloseTimer);
  appMenu.classList.remove("open");
  appsToggle.setAttribute("aria-expanded", "false");
  appMenu.setAttribute("aria-hidden", "true");
  appMenuCloseTimer = window.setTimeout(() => {
    if (appMenu.getAttribute("aria-hidden") === "true") appMenu.hidden = true;
  }, 430);
  if (restoreFocus) appsToggle.focus();
};

const createBrowserTab = () => ({
  id: ++browserTabId,
  history: [""],
  historyIndex: 0,
});

browserTabs = [createBrowserTab()];
activeBrowserTabId = browserTabs[0].id;

try {
  const savedBookmarks = JSON.parse(localStorage.getItem("br0ws3-bookmarks") || "[]");
  if (
    !Array.isArray(savedBookmarks) ||
    savedBookmarks.some(
      (bookmark) =>
        !bookmark ||
        typeof bookmark.title !== "string" ||
        typeof bookmark.url !== "string",
    )
  ) {
    throw new Error("Saved bookmarks have an invalid format.");
  }
  browserBookmarks = savedBookmarks;
} catch (error) {
  browserStatus.textContent = `Bookmarks unavailable: ${error.message}`;
}

const activeBrowserTab = () =>
  browserTabs.find((tab) => tab.id === activeBrowserTabId) || browserTabs[0];

const activeBrowserUrl = () => {
  const tab = activeBrowserTab();
  return tab.history[tab.historyIndex] || "";
};

const renderBrowserTabs = () => {
  const fragment = document.createDocumentFragment();
  for (const tab of browserTabs) {
    const url = tab.history[tab.historyIndex];
    let title = "New Tab";
    if (url) {
      try {
        title = new URL(url).hostname;
      } catch {
        title = "Web page";
      }
    }

    const item = document.createElement("div");
    item.className = `browser-tab${tab.id === activeBrowserTabId ? " active" : ""}`;
    const select = document.createElement("button");
    select.className = "browser-tab-select";
    select.type = "button";
    select.setAttribute("role", "tab");
    select.setAttribute("aria-selected", String(tab.id === activeBrowserTabId));
    select.textContent = title;
    select.addEventListener("click", () => {
      activeBrowserTabId = tab.id;
      renderBrowserState();
    });

    const close = document.createElement("button");
    close.className = "browser-tab-close";
    close.type = "button";
    close.setAttribute("aria-label", `Close ${title}`);
    close.textContent = "×";
    close.addEventListener("click", () => closeBrowserTab(tab.id));
    item.append(select, close);
    fragment.append(item);
  }
  browserTabsElement.replaceChildren(fragment);
};

const renderBrowserBookmarks = () => {
  const fragment = document.createDocumentFragment();
  for (const bookmark of browserBookmarks) {
    const link = document.createElement("button");
    link.className = "browser-saved-link";
    link.type = "button";
    link.textContent = bookmark.title;
    link.title = bookmark.url;
    link.addEventListener("click", () => navigateBrowser(bookmark.url));
    fragment.append(link);
  }
  browserBookmarkList.replaceChildren(fragment);
  browserBookmarkList.hidden = browserBookmarks.length === 0;
};

const renderBrowserState = () => {
  const tab = activeBrowserTab();
  const url = activeBrowserUrl();
  browserAddress.value = url;
  browserFrame.hidden = !url;
  browserHome.hidden = Boolean(url);
  browserOpenExternal.hidden = !url;
  browserOpenExternal.href = url || "#";
  browserBackButton.disabled = tab.historyIndex <= 0;
  browserForwardButton.disabled = tab.historyIndex >= tab.history.length - 1;
  const bookmarked = browserBookmarks.some((bookmark) => bookmark.url === url);
  browserBookmarkButton.setAttribute("aria-pressed", String(Boolean(url && bookmarked)));
  browserBookmarkButton.classList.toggle("saved", Boolean(url && bookmarked));
  renderBrowserTabs();
  renderBrowserBookmarks();
  if (url) {
    browserFrame.src = url;
    browserStatus.textContent = `Loading ${new URL(url).hostname}. Some sites block embedded pages.`;
  } else {
    browserFrame.removeAttribute("src");
    browserStatus.textContent = "Ready";
  }
};

const parseBrowserAddress = (value) => {
  const input = value.trim();
  if (!input) return "";
  if (/^https?:\/\//i.test(input)) {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Only HTTP and HTTPS addresses are supported.");
    }
    return url.href;
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(input)) {
    throw new Error("Only HTTP and HTTPS addresses are supported.");
  }
  if (/\s/.test(input) || !input.includes(".")) {
    return `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
  }
  return new URL(`https://${input}`).href;
};

const navigateBrowser = (value) => {
  let url;
  try {
    url = parseBrowserAddress(value);
  } catch (error) {
    browserStatus.textContent = error.message;
    return;
  }
  if (!url) return;

  const tab = activeBrowserTab();
  tab.history = tab.history.slice(0, tab.historyIndex + 1);
  if (tab.history[tab.history.length - 1] !== url) tab.history.push(url);
  tab.historyIndex = tab.history.length - 1;
  renderBrowserState();
};

const goBrowserBack = () => {
  const tab = activeBrowserTab();
  if (tab.historyIndex > 0) {
    tab.historyIndex -= 1;
    renderBrowserState();
  }
};

const goBrowserForward = () => {
  const tab = activeBrowserTab();
  if (tab.historyIndex < tab.history.length - 1) {
    tab.historyIndex += 1;
    renderBrowserState();
  }
};

const goBrowserHome = () => {
  const tab = activeBrowserTab();
  tab.history = tab.history.slice(0, tab.historyIndex + 1);
  if (tab.history[tab.history.length - 1] !== "") tab.history.push("");
  tab.historyIndex = tab.history.length - 1;
  renderBrowserState();
};

const reloadBrowserPage = () => {
  const url = activeBrowserUrl();
  if (url) {
    browserFrame.src = url;
    browserStatus.textContent = `Reloading ${new URL(url).hostname}.`;
  } else {
    renderBrowserState();
  }
};

const closeBrowserTab = (tabId) => {
  if (browserTabs.length === 1) {
    browserTabs = [createBrowserTab()];
    activeBrowserTabId = browserTabs[0].id;
  } else {
    browserTabs = browserTabs.filter((tab) => tab.id !== tabId);
    if (activeBrowserTabId === tabId) {
      activeBrowserTabId = browserTabs[Math.max(0, browserTabs.length - 1)].id;
    }
  }
  renderBrowserState();
};

const addBrowserTab = () => {
  const tab = createBrowserTab();
  browserTabs.push(tab);
  activeBrowserTabId = tab.id;
  renderBrowserState();
  browserAddress.focus();
};

const toggleBrowserBookmark = () => {
  const url = activeBrowserUrl();
  if (!url) {
    browserStatus.textContent = "Open a page before bookmarking it.";
    return;
  }

  const existingIndex = browserBookmarks.findIndex((bookmark) => bookmark.url === url);
  const nextBookmarks = [...browserBookmarks];
  if (existingIndex >= 0) {
    nextBookmarks.splice(existingIndex, 1);
  } else {
    nextBookmarks.push({ title: new URL(url).hostname, url });
  }

  try {
    localStorage.setItem("br0ws3-bookmarks", JSON.stringify(nextBookmarks));
  } catch (error) {
    browserStatus.textContent = `Could not save bookmark: ${error.message}`;
    return;
  }
  browserBookmarks = nextBookmarks;
  renderBrowserState();
  browserStatus.textContent = existingIndex >= 0 ? "Bookmark removed." : "Bookmark saved.";
};

const toggleEruda = () => {
  if (window.eruda) {
    erudaVisible = !erudaVisible;
    if (erudaVisible) window.eruda.show();
    else window.eruda.hide();
    browserErudaButton.setAttribute("aria-pressed", String(erudaVisible));
    return;
  }
  if (erudaLoading) return;

  erudaLoading = true;
  browserStatus.textContent = "Loading Eruda console...";
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/eruda";
  script.onload = () => {
    erudaLoading = false;
    if (!window.eruda) {
      browserStatus.textContent = "Eruda loaded without its console API.";
      return;
    }
    window.eruda.init();
    window.eruda.show();
    erudaVisible = true;
    browserErudaButton.setAttribute("aria-pressed", "true");
    browserStatus.textContent = "Eruda console open.";
  };
  script.onerror = () => {
    erudaLoading = false;
    browserStatus.textContent = "Could not load Eruda console.";
  };
  document.head.append(script);
};

const openBrowser = () => {
  gameLibrary.hidden = true;
  showGamesList();
  browserApp.hidden = false;
  renderBrowserState();
};

const closeBrowser = (restoreFocus = true) => {
  browserApp.hidden = true;
  browserFrame.removeAttribute("src");
  if (window.eruda && erudaVisible) window.eruda.hide();
  erudaVisible = false;
  browserErudaButton.setAttribute("aria-pressed", "false");
  if (restoreFocus) appsToggle.focus();
};

appsToggle.addEventListener("click", () => {
  if (!appMenu.hidden || appMenu.classList.contains("open")) {
    closeAppMenu();
    return;
  }

  window.clearTimeout(appMenuCloseTimer);
  appMenu.hidden = false;
  appMenu.setAttribute("aria-hidden", "false");
  appsToggle.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => appMenu.classList.add("open"));
  appMenu.querySelector(".app-menu-item").focus();
});

gamesToggle.addEventListener("click", () => {
  closeAppMenu();
  closeBrowser(false);
  openGames();
});
browserToggle.addEventListener("click", () => {
  closeAppMenu();
  closeGames();
  openBrowser();
});
netflixToggle.addEventListener("click", () => {
  closeAppMenu();
  closeGames();
  closeBrowser(false);
});
document.querySelector("#apps-close").addEventListener("click", () => closeAppMenu(true));
document.querySelector("#games-close").addEventListener("click", closeGames);
document.querySelector("#game-back").addEventListener("click", showGamesList);
gameSource.addEventListener("change", loadGames);
gameSearch.addEventListener("input", () => {
  cancelRoulette();
  renderGames();
});
randomGameButton.addEventListener("click", spinRandomGame);
document.querySelector("#browser-close").addEventListener("click", closeBrowser);
document.querySelector("#browser-new-tab").addEventListener("click", addBrowserTab);
document.querySelector("#browser-reload").addEventListener("click", reloadBrowserPage);
browserForwardButton.addEventListener("click", goBrowserForward);
browserBackButton.addEventListener("click", goBrowserBack);
document.querySelector("#browser-home-button").addEventListener("click", goBrowserHome);
browserBookmarkButton.addEventListener("click", toggleBrowserBookmark);
browserErudaButton.addEventListener("click", toggleEruda);
document.querySelector("#browser-form").addEventListener("submit", (event) => {
  event.preventDefault();
  navigateBrowser(browserAddress.value);
});
document.querySelectorAll("[data-browser-url]").forEach((link) => {
  link.addEventListener("click", () => navigateBrowser(link.dataset.browserUrl));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (rouletteRunning) {
      cancelRoulette();
    } else if (!gameLibrary.hidden) {
      closeGames();
    } else if (!browserApp.hidden) {
      closeBrowser();
    } else if (!appMenu.hidden) {
      closeAppMenu(true);
    }
  }
});
