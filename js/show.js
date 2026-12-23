function openShow(show, opener) {
  openerButton = opener;
  openerKey = null;
  if (opener && opener.getAttribute("data-home-key")) {
    openerKey = opener.getAttribute("data-home-key");
  }
  if (currentView !== "details") {
    returnView = currentView; 
  }

  showCount++;
  const myNumber = showCount;
  currentShow = show;
  episodes = [];
  seasons = [];
  currentSeason = null;
  watchedIds = getWatchedIds(show.id);

  byId("show-feedback").innerHTML = "";
  renderShowHeader(show);
  renderOverview(show);
  byId("tab-count-episodes").textContent = "";
  byId("tab-count-cast").textContent = "";
  byId("show-tabs").hidden = false;
  setTab("episodes");
  byId("workspace").hidden = true;
  byId("cast-grid").innerHTML = "";
  setView("details");
  byId("show-title").focus({ preventScroll: true });

  loadEpisodes(show, myNumber);
  loadCast(show, myNumber);
}

async function openShowById(id, opener) {
  showCount++;
  const myNumber = showCount;
  openerButton = opener;
  openerKey = null;
  if (opener && opener.getAttribute("data-home-key")) {
    openerKey = opener.getAttribute("data-home-key");
  }
  if (currentView !== "details") {
    returnView = currentView;
  }

  byId("show-header").innerHTML = "";
  byId("show-tabs").hidden = true; 
  for (let i = 0; i < TABS.length; i++) {
    byId(TABS[i] + "-section").hidden = true;
  }
  byId("workspace").hidden = true;
  byId("episodes-feedback").innerHTML = "";
  byId("cast-feedback").innerHTML = "";
  byId("cast-grid").innerHTML = "";
  showMessage(byId("show-feedback"), "loading", "Loading show…");
  setView("details");

  try {
    const show = await getShow(id);
    if (myNumber !== showCount) {
      return;
    }
    openShow(show, opener);
  } catch (error) {
    if (myNumber !== showCount) {
      return;
    }
    showMessage(byId("show-feedback"), "error", "Unable to load this show.", error.message, "Try again", function () {
      openShowById(id, opener);
    });
  }
}

function renderShowHeader(show) {
  const info = makeEl("div", "show-info");

  const title = makeEl("h2", "", show.name);
  title.id = "show-title";
  title.tabIndex = -1;
  info.appendChild(title);

  let metaText = showMeta(show);
  if (show.network && show.network.name) {
    metaText = metaText + " · " + show.network.name;
  } else if (show.webChannel && show.webChannel.name) {
    metaText = metaText + " · " + show.webChannel.name;
  }
  info.appendChild(makeEl("p", "show-meta", metaText));

  const facts = makeEl("div", "show-facts");
  facts.appendChild(makeStatusBadge(show.status));
  facts.appendChild(makeRating(show));
  facts.appendChild(makeGenreBadges(show.genres, 6));
  info.appendChild(facts);

  const summary = stripHtml(show.summary);
  info.appendChild(makeEl("p", "show-summary", summary || "No description is available for this show."));

  // buttons
  const actions = makeEl("div", "show-actions");

  const saveButton = makeEl("button", "btn btn-primary");
  saveButton.type = "button";
  saveButton.id = "save-btn";
  saveButton.addEventListener("click", toggleSaved);
  actions.appendChild(saveButton);

  const statusWrap = makeEl("div", "status-wrap");
  statusWrap.id = "status-wrap";
  statusWrap.hidden = true;
  const statusLabel = makeEl("label", "field-label");
  statusLabel.htmlFor = "list-status";
  const statusSelect = makeEl("select", "form-select form-select-sm");
  statusSelect.id = "list-status";
  for (let i = 0; i < LIST_STATUSES.length; i++) {
    statusSelect.appendChild(makeOption(LIST_STATUSES[i].id, LIST_STATUSES[i].label));
  }
  statusSelect.addEventListener("change", onHeaderStatusChange);
  statusWrap.appendChild(statusLabel);
  statusWrap.appendChild(statusSelect);
  actions.appendChild(statusWrap);

  const link = safeLink(show.url);
  if (link) {
    const anchor = makeEl("a", "btn btn-outline", "View on TVmaze ↗");
    anchor.href = link;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    actions.appendChild(anchor);
  }
  info.appendChild(actions);

  let image = null;
  if (show.image) {
    image = show.image.original || show.image.medium;
  }
  fillBox(byId("show-header"), [makeShowPoster(image, show.name), info]);
  updateSaveButton();
}

function updateSaveButton() {
  const button = byId("save-btn");
  if (!button || currentShow === null) {
    return;
  }
  const wrap = byId("status-wrap");
  if (isSaved(currentShow.id)) {
    button.textContent = "Remove from watchlist";
    wrap.hidden = false;
    byId("list-status").value = normalizeListStatus(getListStatus(currentShow.id));
  } else {
    button.textContent = "Add to my watchlist";
    wrap.hidden = true;
  }
}

function toggleSaved() {
  const show = currentShow;
  if (show === null) {
    return;
  }
  if (isSaved(show.id)) {
    warnIfNotSaved(removeShow(show.id));
    announce(show.name + " removed from your watchlist.");
  } else {
    let status = "plan";
    if (watchedIds.length > 0) {
      status = "watching";
    }
    let total = null;
    if (episodes.length > 0) {
      total = episodes.length;
    }
    warnIfNotSaved(saveShow(show, total, status));
    syncSavedProgress();
    announce(show.name + " added to your watchlist.");
  }
  updateSaveButton();
  updateWatchlistCount();
}

function onHeaderStatusChange(event) {
  if (currentShow === null) {
    return;
  }
  const status = event.target.value;
  warnIfNotSaved(updateSaved(currentShow.id, "listStatus", status));
  announce(currentShow.name + " moved to " + listStatusLabel(status) + ".");
}

function syncSavedProgress() {
  if (currentShow === null || episodes.length === 0 || !isSaved(currentShow.id)) {
    return;
  }
  const next = nextUnwatched(episodes, watchedIds);
  let label = "All episodes watched";
  if (next) {
    label = "Next up: Season " + next.season + " · Episode " + (next.number || "?");
  }
  updateSaved(currentShow.id, "totalEpisodes", episodes.length);
  updateSaved(currentShow.id, "nextLabel", label);
}

const TABS = ["overview", "episodes", "cast"];

function setTab(name, moveFocus) {
  currentTab = name;
  for (let i = 0; i < TABS.length; i++) {
    const isOn = TABS[i] === name;
    const tab = byId("tab-" + TABS[i]);
    tab.setAttribute("aria-selected", String(isOn));
    tab.tabIndex = isOn ? 0 : -1;
    byId(TABS[i] + "-section").hidden = !isOn;
  }
  if (moveFocus) {
    byId("tab-" + name).focus();
  }
}

function onTabKeydown(event) {
  const index = TABS.indexOf(currentTab);
  let next = -1;
  if (event.key === "ArrowRight") {
    next = (index + 1) % TABS.length;
  } else if (event.key === "ArrowLeft") {
    next = (index + TABS.length - 1) % TABS.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = TABS.length - 1;
  }
  if (next === -1) {
    return;
  }
  event.preventDefault();
  setTab(TABS[next], true);
}

function renderOverview(show) {
  byId("overview-summary").textContent = stripHtml(show.summary) || "No description is available for this show.";
  let when = "";
  if (show.schedule) {
    const days = (show.schedule.days || []).join(", ");
    when = days;
    if (show.schedule.time) {
      when = when ? when + " at " + show.schedule.time : show.schedule.time;
    }
  }

  let runtime = show.averageRuntime || show.runtime;
  let runtimeText = null;
  if (hasRuntime(runtime)) {
    runtimeText = runtime + " min";
  }

  let ended = null;
  if (show.ended) {
    ended = formatDate(show.ended);
  } else if (show.status === "Running") {
    ended = "Still running";
  }

  let network = null;
  if (show.network && show.network.name) {
    network = show.network.name;
  } else if (show.webChannel && show.webChannel.name) {
    network = show.webChannel.name;
  }

  let genres = null;
  if (Array.isArray(show.genres) && show.genres.length > 0) {
    genres = show.genres.join(", ");
  }

  let rating = null;
  if (show.rating && typeof show.rating.average === "number") {
    rating = show.rating.average.toFixed(1) + " / 10";
  }

  const facts = [
    ["Premiered", show.premiered ? formatDate(show.premiered) : null],
    ["Ended", ended],
    ["Status", show.status],
    ["Language", show.language],
    ["Type", show.type],
    ["Network or channel", network],
    ["Schedule", when],
    ["Typical episode length", runtimeText],
    ["Genres", genres],
    ["Rating", rating]
  ];

  const rows = [];
  for (let i = 0; i < facts.length; i++) {
    const row = makeEl("div", "fact");
    row.appendChild(makeEl("dt", "", facts[i][0]));
    if (facts[i][1]) {
      row.appendChild(makeEl("dd", "", facts[i][1]));
    } else {
      row.appendChild(makeEl("dd", "is-missing", "Not listed"));
    }
    rows.push(row);
  }

  const site = safeLink(show.officialSite);
  if (site) {
    const row = makeEl("div", "fact");
    row.appendChild(makeEl("dt", "", "Official site"));
    const anchor = makeEl("a", "", site.replace(/^https?:\/\//, "").replace(/\/$/, ""));
    anchor.href = site;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    const dd = makeEl("dd");
    dd.appendChild(anchor);
    row.appendChild(dd);
    rows.push(row);
  }
  fillBox(byId("overview-facts"), rows);
}

//  Episodes 
function fallbackRuntime() {
  if (currentShow === null) {
    return null;
  }
  return currentShow.averageRuntime || currentShow.runtime || null;
}

async function loadEpisodes(show, myNumber) {
  byId("workspace").hidden = true;
  showMessage(byId("episodes-feedback"), "loading", "Loading episodes…");

  try {
    const list = await getEpisodes(show.id);
    if (myNumber !== showCount) {
      return; 
    }

    if (list.length === 0) {
      showMessage(byId("episodes-feedback"), "empty", "No episodes listed yet.", "TVmaze has no episodes for this show, so there is nothing to plan.");
      return;
    }

    episodes = list;
    seasons = groupBySeason(list);
    currentSeason = defaultSeason();
    if (isSaved(show.id)) {
      updateSaved(show.id, "totalEpisodes", list.length);
    }

    byId("episodes-feedback").innerHTML = "";
    byId("tab-count-episodes").textContent = String(list.length);
    buildSeasonControls();
    byId("workspace").hidden = false;
    renderEpisodeList();
    refreshAll();
  } catch (error) {
    if (myNumber !== showCount) {
      return;
    }
    showMessage(byId("episodes-feedback"), "error", "Unable to load episodes.", error.message, "Try again", function () {
      loadEpisodes(show, showCount);
    });
  }
}

// Start on the season that holds the next unwatched episode
function defaultSeason() {
  const next = nextUnwatched(episodes, watchedIds);
  if (next) {
    return next.season;
  }
  return seasons[0].season;
}

function currentGroup() {
  for (let i = 0; i < seasons.length; i++) {
    if (seasons[i].season === currentSeason) {
      return seasons[i];
    }
  }
  return seasons[0];
}

// The season dropdown and the bar chart
function buildSeasonControls() {
  const select = byId("season-select");
  select.innerHTML = "";
  let biggest = 0;
  for (let i = 0; i < seasons.length; i++) {
    const count = seasons[i].episodes.length;
    select.appendChild(makeOption(String(seasons[i].season), "Season " + seasons[i].season + " (" + plural(count, "episode") + ")"));
    if (count > biggest) {
      biggest = count;
    }
  }

  const bars = byId("season-bars");
  bars.innerHTML = "";
  for (let i = 0; i < seasons.length; i++) {
    bars.appendChild(makeSeasonBar(seasons[i], biggest));
  }
}

function makeSeasonBar(group, biggest) {
  const count = group.episodes.length;
  const height = Math.max(6, Math.round((count / biggest) * 100));

  const fill = makeEl("span", "bar-fill");
  const column = makeEl("span", "bar-col");
  column.style.height = height + "%";
  column.appendChild(fill);

  const area = makeEl("span", "bar-area");
  area.appendChild(column);

  const countLabel = makeEl("span", "bar-count", String(count));
  countLabel.setAttribute("aria-hidden", "true");
  const nameLabel = makeEl("span", "bar-label", "S" + group.season);
  nameLabel.setAttribute("aria-hidden", "true");

  const button = makeEl("button", "bar-btn");
  button.type = "button";
  button.setAttribute("data-season", String(group.season));
  button.appendChild(countLabel);
  button.appendChild(area);
  button.appendChild(nameLabel);
  button.addEventListener("click", function () {
    selectSeason(group.season);
  });
  return button;
}

function selectSeason(season) {
  currentSeason = season;
  renderEpisodeList();
  refreshAll();
}

function refreshAll() {
  if (seasons.length === 0) {
    return;
  }
  byId("season-select").value = String(currentSeason);
  updateBars();
  updateSummary();
  updatePlan();
  syncSavedProgress();
}

function updateBars() {
  const tableRows = [];
  for (let i = 0; i < seasons.length; i++) {
    const group = seasons[i];
    const s = summarize(group.episodes, watchedIds, fallbackRuntime(), false);

    const button = document.querySelector('[data-season="' + group.season + '"]');
    if (button) {
      button.querySelector(".bar-fill").style.height = s.percent + "%";
    }

    const row = document.createElement("tr");
    row.appendChild(makeEl("th", "", "Season " + group.season));
    row.lastChild.setAttribute("scope", "row");
    row.appendChild(makeEl("td", "", String(s.totalEpisodes)));
    row.appendChild(makeEl("td", "", formatDuration(s.minutes)));
    row.appendChild(makeEl("td", "", s.watchedCount + " (" + s.percent + "%)"));
    tableRows.push(row);
  }
  fillBox(document.querySelector("#season-table tbody"), tableRows);
}

// The sentence and progress bar under "Season summary"
function updateSummary() {
  const group = currentGroup();
  const name = "Season " + group.season;
  const s = summarize(group.episodes, watchedIds, fallbackRuntime(), false);

  let text =
    name + " has " + plural(s.totalEpisodes, "episode") + " with a combined runtime of " + formatDuration(s.minutes) +
    ". You have watched " + s.watchedCount + " of " + s.totalEpisodes + " (" + s.percent + "% complete).";
  if (s.estimatedCount > 0) {
    text = text + " " + plural(s.estimatedCount, "runtime") + " estimated from the show’s average episode length.";
  }
  if (s.unknownCount > 0) {
    const verb = s.unknownCount === 1 ? "has" : "have";
    const verb2 = s.unknownCount === 1 ? "is" : "are";
    text = text + " " + plural(s.unknownCount, "episode") + " " + verb + " no runtime listed and " + verb2 + " not included.";
  }
  byId("season-summary").textContent = text;

  const progress = byId("season-progress");
  progress.value = s.percent;
  progress.setAttribute("aria-valuetext", s.percent + "% of " + name + " watched");

  const next = nextUnwatched(episodes, watchedIds);
  if (next) {
    byId("next-up").textContent = "Next up: S" + pad2(next.season) + "E" + pad2(next.number || 0) + " “" + next.name + "”";
  } else {
    byId("next-up").textContent = "You have watched every episode of this show.";
  }
}

// The list of episodes with a checkbox for each
function renderEpisodeList() {
  const group = currentGroup();
  byId("episode-list-title").textContent = "Season " + group.season + " episodes";
  const today = toDateInput(new Date());

  const rows = [];
  for (let i = 0; i < group.episodes.length; i++) {
    rows.push(makeEpisodeRow(group.episodes[i], today));
  }
  fillBox(byId("episode-list"), rows);
}

function makeEpisodeRow(episode, today) {
  const inputId = "ep-" + episode.id;
  const isWatched = watchedIds.includes(episode.id);

  const row = makeEl("li", "episode-row");
  if (isWatched) {
    row.classList.add("is-watched");
  }

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.id = inputId;
  checkbox.checked = isWatched;
  checkbox.setAttribute("aria-describedby", inputId + "-meta");
  checkbox.addEventListener("change", function () {
    toggleWatched(episode, checkbox.checked, row);
  });

  const labelText = makeEl("span");
  labelText.appendChild(makeEl("span", "ep-code", "S" + pad2(episode.season) + "E" + pad2(episode.number || 0)));
  labelText.appendChild(makeEl("span", "ep-title", episode.name || "Untitled episode"));
  const label = makeEl("label", "ep-check");
  label.htmlFor = inputId;
  label.appendChild(checkbox);
  label.appendChild(labelText);
  row.appendChild(label);

  let runtimeText = "Runtime unknown";
  if (hasRuntime(episode.runtime)) {
    runtimeText = episode.runtime + " min";
  }
  let dateText = "Air date unknown";
  if (episode.airdate) {
    dateText = formatDate(episode.airdate);
  }
  let metaText = dateText + " · " + runtimeText;
  if (episode.airdate && episode.airdate > today) {
    metaText = metaText + " · Not aired yet";
  }
  const meta = makeEl("span", "ep-meta", metaText);
  meta.id = inputId + "-meta";
  row.appendChild(meta);

  const summary = stripHtml(episode.summary);
  if (summary) {
    const details = makeEl("details", "ep-summary");
    details.appendChild(makeEl("summary", "", "Summary"));
    details.appendChild(makeEl("p", "", summary));
    row.appendChild(details);
  }
  return row;
}

// A checkbox was ticked or unticked
function toggleWatched(episode, isChecked, row) {
  if (isChecked) {
    if (!watchedIds.includes(episode.id)) {
      watchedIds.push(episode.id);
    }
  } else {
    watchedIds = watchedIds.filter(function (id) {
      return id !== episode.id;
    });
  }
  row.classList.toggle("is-watched", isChecked);
  warnIfNotSaved(setWatchedIds(currentShow.id, watchedIds));
  recordActivity(isChecked ? episode : null);
  refreshAll();
}

// "Mark season watched" (true) or "Clear season" (false)
function markSeason(markWatched) {
  const group = currentGroup();
  for (let i = 0; i < group.episodes.length; i++) {
    const id = group.episodes[i].id;
    watchedIds = watchedIds.filter(function (other) {
      return other !== id;
    });
    if (markWatched) {
      watchedIds.push(id);
    }
  }
  warnIfNotSaved(setWatchedIds(currentShow.id, watchedIds));
  if (markWatched) {
    recordActivity(group.episodes[group.episodes.length - 1]);
  } else {
    recordActivity(null);
  }
  renderEpisodeList();
  refreshAll();
  if (markWatched) {
    announce("Season " + group.season + " marked as watched.");
  } else {
    announce("Season " + group.season + " cleared.");
  }
}

//  The binge planner 
function showPlanWarning(text) {
  fillBox(byId("plan-result"), [makeEl("p", "plan-warning", text)]);
}

function updatePlan() {
  if (seasons.length === 0) {
    return;
  }

  // 1. read the form
  let scope = "season";
  if (byId("plan-form").elements.scope.value === "series") {
    scope = "series";
  }
  const onlyUnwatched = byId("only-unwatched").checked;
  const hours = parseFloat(byId("hours-per-day").value);
  let breakMinutes = 0;
  if (byId("break-min").value.trim() !== "") {
    breakMinutes = Number(byId("break-min").value);
  }
  let startDate = parseDateInput(byId("start-date").value);
  if (startDate === null) {
    startDate = new Date();
  }

  // 2. check it
  if (!(hours >= 0.25 && hours <= 24)) {
    showPlanWarning("Enter a daily viewing time between 0.25 and 24 hours.");
    return;
  }
  if (!(breakMinutes >= 0 && breakMinutes <= 60)) {
    showPlanWarning("Enter a break between 0 and 60 minutes.");
    return;
  }
  saveSettings(hours, breakMinutes);

  // 3. work it out
  const group = currentGroup();
  let planEpisodes = group.episodes;
  let label = "Season " + group.season;
  if (scope === "series") {
    planEpisodes = episodes;
    label = "the whole series";
  }
  const s = summarize(planEpisodes, watchedIds, fallbackRuntime(), onlyUnwatched);

  if (s.countedEpisodes === 0) {
    fillBox(byId("plan-result"), [makeEl("p", "plan-text", "Nothing left to watch in " + label + ". 🎉")]);
    return;
  }
  if (!(s.minutes > 0)) {
    showPlanWarning("No runtime is listed for " + label + ", so a finish date can’t be estimated.");
    return;
  }

  const totalMinutes = addBreaks(s.minutes, s.countedEpisodes, breakMinutes);
  const sessions = viewingSessions(totalMinutes, hours);
  const lastDay = finishDate(totalMinutes, hours, startDate);

  // 4. show it
  let breakNote = "";
  if (breakMinutes > 0) {
    breakNote = " (including " + formatDuration(breakMinutes * s.countedEpisodes) + " of breaks)";
  }
  let hoursWord = "hours";
  if (hours === 1) {
    hoursWord = "hour";
  }
  const labelCapital = label.charAt(0).toUpperCase() + label.slice(1);
  const sentence =
    labelCapital + ": " + plural(s.countedEpisodes, "episode") + " to watch, " + formatDuration(totalMinutes) + " in total" + breakNote +
    ". That is " + plural(sessions, "viewing session") + " at " + hours + " " + hoursWord + " a day (one session per day). Starting " +
    formatDate(startDate) + ", you would finish on " + formatLongDate(lastDay) + ".";

  const tiles = makeEl("dl", "stat-tiles");
  tiles.appendChild(makeStatTile("Episodes", String(s.countedEpisodes)));
  tiles.appendChild(makeStatTile("Total time", formatDuration(totalMinutes)));
  tiles.appendChild(makeStatTile("Sessions", String(sessions)));

  const parts = [tiles, makeEl("p", "plan-text", sentence)];
  if (s.estimatedCount > 0 || s.unknownCount > 0) {
    let note = "";
    if (s.estimatedCount > 0) {
      note = plural(s.estimatedCount, "runtime") + " estimated from the average. ";
    }
    if (s.unknownCount > 0) {
      note = note + plural(s.unknownCount, "episode") + " without a runtime not included.";
    }
    parts.push(makeEl("p", "plan-note", note));
  }
  fillBox(byId("plan-result"), parts);
}

function makeStatTile(term, value) {
  const tile = makeEl("div", "stat-tile");
  tile.appendChild(makeEl("dt", "", term));
  tile.appendChild(makeEl("dd", "", value));
  return tile;
}

//  Cast 
async function loadCast(show, myNumber) {
  fillBox(byId("cast-grid"), makeSkeletons(6, "portrait"));
  showMessage(byId("cast-feedback"), "loading", "Loading cast…");

  try {
    const cast = await getCast(show.id);
    if (myNumber !== showCount) {
      return;
    }

    const members = [];
    for (let i = 0; i < cast.length; i++) {
      if (cast[i] && cast[i].person) {
        members.push(cast[i]);
      }
    }
    if (members.length === 0) {
      byId("cast-grid").innerHTML = "";
      showMessage(byId("cast-feedback"), "empty", "No cast listed.", "TVmaze has no cast information for this show yet.");
      return;
    }

    byId("cast-feedback").innerHTML = "";
    byId("tab-count-cast").textContent = String(members.length);
    const cards = [];
    for (let i = 0; i < members.length; i++) {
      cards.push(makeCastCard(members[i], openActor));
    }
    fillBox(byId("cast-grid"), cards);
  } catch (error) {
    if (myNumber !== showCount) {
      return;
    }
    byId("cast-grid").innerHTML = "";
    showMessage(byId("cast-feedback"), "error", "Unable to load the cast.", error.message, "Try again", function () {
      loadCast(show, showCount);
    });
  }
}
