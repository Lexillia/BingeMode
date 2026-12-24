function watchingLines(item) {
  const lines = [];
  if (item.totalEpisodes) {
    const done = Math.min(getWatchedIds(item.id).length, item.totalEpisodes);
    lines.push("Watched " + done + " of " + item.totalEpisodes + " episodes");
  }
  if (item.nextLabel) {
    const colon = item.nextLabel.indexOf(": ");
    if (colon === -1) {
      lines.push(item.nextLabel);
    } else {
      lines.push(item.nextLabel.slice(0, colon + 2) + keepTogether(item.nextLabel.slice(colon + 2)));
    }
  }
  if (lines.length === 0) {
    lines.push("Open to load its episodes");
  }
  return lines;
}

function recentLines(item) {
  return ["Last watched " + keepTogether(item.lastLabel), timeAgo(item.lastWatchedAt, Date.now())];
}

// A progress bar value for a library card 
function progressOf(item) {
  if (!item.totalEpisodes) {
    return null;
  }
  return progressPct(item);
}

function openFromLibrary(item, button) {
  openShowById(item.id, button);
}

function renderHome() {
  const recent = getRecent();
  const watching = currentlyWatching(getWatchlist(), recent);

  if (watching.length === 0 && recent.length === 0) {
    showMessage(byId("home-feedback"), "empty", "Search for a show to get started.", "Shows you are watching, and episodes you mark as watched, will appear here.");
  } else {
    byId("home-feedback").innerHTML = "";
  }

  byId("home-watching-section").hidden = watching.length === 0;
  byId("home-recent-section").hidden = recent.length === 0;

  const watchingCards = [];
  for (let i = 0; i < watching.length && i < HOME_LIMIT; i++) {
    const item = watching[i];
    watchingCards.push(makeLibraryCard(item, "watching-" + item.id, watchingLines(item), progressOf(item), openFromLibrary));
  }
  fillBox(byId("home-watching"), watchingCards);

  const recentCards = [];
  for (let i = 0; i < recent.length && i < HOME_LIMIT; i++) {
    const item = recent[i];
    recentCards.push(makeLibraryCard(item, "recent-" + item.id, recentLines(item), progressOf(item), openFromLibrary));
  }
  fillBox(byId("home-recent"), recentCards);

  let watchingLink = "See all →";
  if (watching.length > HOME_LIMIT) {
    watchingLink = "See all " + watching.length + " →";
  }
  let recentLink = "See all →";
  if (recent.length > HOME_LIMIT) {
    recentLink = "See all " + recent.length + " →";
  }
  byId("see-all-watching").textContent = watchingLink;
  byId("see-all-recent").textContent = recentLink;
}

function seeAllWatching() {
  wlStatus = "watching";
  wlCollection = "any";
  wlQuery = "";
  byId("wl-search").value = "";
  goWatchlist();
}

function goHistory() {
  renderHistory();
  setView("history");
}

function renderHistory() {
  const recent = getRecent();
  byId("history-clear").hidden = recent.length === 0;

  if (recent.length === 0) {
    byId("history-grid").innerHTML = "";
    byId("history-summary").textContent = "";
    showMessage(byId("history-feedback"), "empty", "Nothing watched yet.", "Mark an episode as watched and the show will appear here.", "Discover shows", goDiscover);
    return;
  }

  byId("history-feedback").innerHTML = "";
  byId("history-summary").textContent = plural(recent.length, "show") + ", most recent first.";
  const cards = [];
  for (let i = 0; i < recent.length; i++) {
    cards.push(makeLibraryCard(recent[i], "hist-" + recent[i].id, recentLines(recent[i]), progressOf(recent[i]), openFromLibrary));
  }
  fillBox(byId("history-grid"), cards);
}

function onClearHistory() {
  if (!window.confirm("Clear your recently watched list? Your watchlist and episode progress are kept.")) {
    return;
  }
  clearRecent();
  renderHistory();
  announce("Recently watched list cleared.");
  byId("history-back").focus();
}

function recordActivity(episode) {
  if (currentShow === null) {
    return;
  }
  if (watchedIds.length === 0) {
    removeRecent(currentShow.id); // nothing is watched any more
    return;
  }
  if (episode) {
    let total = null;
    if (episodes.length > 0) {
      total = episodes.length;
    }
    recordWatched(currentShow, "Season " + episode.season + " · Episode " + (episode.number || "?"), total);
  }
}

//  Welcome screen 
function setPageInert(isInert) {
  const parts = document.querySelectorAll(".skip-link, .site-header, main, .site-footer");
  for (let i = 0; i < parts.length; i++) {
    parts[i].inert = isInert;
  }
}

function initLanding() {
  const landing = byId("landing");
  if (document.documentElement.classList.contains("skip-landing")) {
    landing.hidden = true; 
    return;
  }
  document.body.classList.add("has-landing");
  setPageInert(true);
  byId("landing-start").addEventListener("click", leaveLanding);
  byId("landing-start").focus();
}

function leaveLanding() {
  const landing = byId("landing");
  if (landing.classList.contains("is-leaving")) {
    return;
  }
  landing.classList.add("is-leaving"); 

  try {
    sessionStorage.setItem("bb_landing_seen", "1");
  } catch (error) {
    console.warn("Could not save landing seen flag", error);
  }

  let finished = false;
  function finish() {
    if (finished) {
      return;
    }
    finished = true;
    landing.hidden = true;
    document.body.classList.remove("has-landing");
    setPageInert(false);
    byId("q").focus({ preventScroll: true });
  }

  const main = document.querySelector("main");
  main.classList.add("app-enter");
  setTimeout(function () {
    main.classList.remove("app-enter");
  }, 900);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish();
  } else {
    landing.addEventListener("transitionend", finish);
    setTimeout(finish, 1000); 
  }
}