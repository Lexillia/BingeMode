function progressPct(item) {
  if (!item.totalEpisodes) {
    return 0;
  }
  const watched = getWatchedIds(item.id).length;
  return Math.min(100, percent(watched, item.totalEpisodes));
}

function updateWatchlistCount() {
  const count = getWatchlist().length;
  byId("watchlist-count").textContent = String(count);
  byId("watchlist-count").setAttribute("aria-label", plural(count, "saved show"));
}

function renderWatchlist(focusId) {
  const list = getWatchlist();
  const collections = getCollections();
  updateWatchlistCount();
  if (list.length === 0) {
    byId("wl-tools").hidden = true;
    byId("collections-panel").hidden = true;
    byId("watchlist-grid").innerHTML = "";
    showMessage(byId("watchlist-feedback"), "empty", "Your watchlist is empty.", "Open a show and choose “Add to my watchlist” to keep track of it here.", "Discover shows", goDiscover);
    return;
  }
  byId("wl-tools").hidden = false;
  byId("collections-panel").hidden = false;

  let chosenCollection = null;
  for (let i = 0; i < collections.length; i++) {
    if (collections[i].id === wlCollection) {
      chosenCollection = collections[i];
    }
  }
  if (chosenCollection === null) {
    wlCollection = "any";
  }

  drawStatusButtons(list);
  drawCollectionPicker(collections);

  // filter, search and sort
  let collectionIds = null;
  if (chosenCollection !== null) {
    collectionIds = chosenCollection.showIds;
  }
  const shown = organizeWatchlist(list, {
    status: wlStatus,
    collectionIds: collectionIds,
    query: wlQuery,
    sort: wlSort,
    progressOf: progressPct
  });

  byId("wl-summary").textContent = "Showing " + shown.length + " of " + plural(list.length, "saved show") + ".";
 
  if (shown.length === 0) {
    byId("watchlist-grid").innerHTML = "";
    showMessage(byId("watchlist-feedback"), "empty", "No shows match.", "Try another list, collection or search.", "Show all my shows", resetWatchlistFilters);
  } else {
    byId("watchlist-feedback").innerHTML = "";
    const items = [];
    for (let i = 0; i < shown.length; i++) {
      items.push(makeWatchItem(shown[i], collections));
    }
    fillBox(byId("watchlist-grid"), items);
  }

  if (focusId && byId(focusId)) {
    byId(focusId).focus();
  }
}

// The buttons 
function drawStatusButtons(list) {
  const counts = countByListStatus(list);
  const choices = [{ id: "all", label: "All shows" }].concat(LIST_STATUSES);
  const buttons = [];

  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i];
    const button = makeEl("button", "seg-btn", choice.label + " (" + counts[choice.id] + ")");
    button.type = "button";
    button.id = "wl-filter-" + choice.id;
    button.setAttribute("aria-pressed", String(wlStatus === choice.id));
    button.addEventListener("click", function () {
      wlStatus = choice.id;
      renderWatchlist("wl-filter-" + choice.id);
    });
    buttons.push(button);
  }
  fillBox(byId("wl-status-filter"), buttons);
}

// The collection dropdown, and the list of collections at the bottom of the page
function drawCollectionPicker(collections) {
  const select = byId("wl-collection");
  select.innerHTML = "";
  select.appendChild(makeOption("any", "Any collection"));
  for (let i = 0; i < collections.length; i++) {
    select.appendChild(makeOption(collections[i].id, collections[i].name + " (" + collections[i].showIds.length + ")"));
  }
  select.value = wlCollection;

  const items = [];
  if (collections.length === 0) {
    items.push(makeEl("li", "hint", "No collections yet."));
  }
  for (let i = 0; i < collections.length; i++) {
    items.push(makeCollectionRow(collections[i]));
  }
  fillBox(byId("collection-list"), items);
}

function makeCollectionRow(collection) {
  const names = makeEl("span");
  names.appendChild(makeEl("span", "c-name", collection.name));
  names.appendChild(makeEl("span", "c-count", plural(collection.showIds.length, "show")));

  const button = makeEl("button", "btn btn-danger-outline btn-sm", "Delete");
  button.type = "button";
  button.setAttribute("aria-label", "Delete collection " + collection.name);
  button.addEventListener("click", function () {
    onDeleteCollection(collection);
  });

  const row = makeEl("li");
  row.appendChild(names);
  row.appendChild(button);
  return row;
}

// Saved show on the watchlist page
function makeWatchItem(item, collections) {
  const total = item.totalEpisodes;
  const watchedCount = getWatchedIds(item.id).length;
  const pct = progressPct(item);
  const status = normalizeListStatus(item.listStatus);
  const statusId = "wl-status-" + item.id;

  let progressText = "Open this show once to load its episode count.";
  if (total) {
    progressText = "Watched " + Math.min(watchedCount, total) + " of " + total + " episodes (" + pct + "%)";
  }

  const select = makeEl("select", "form-select form-select-sm");
  select.id = statusId;
  for (let i = 0; i < LIST_STATUSES.length; i++) {
    select.appendChild(makeOption(LIST_STATUSES[i].id, LIST_STATUSES[i].label));
  }
  select.value = status;
  select.addEventListener("change", function () {
    warnIfNotSaved(updateSaved(item.id, "listStatus", select.value));
    announce(item.name + " moved to " + listStatusLabel(select.value) + ".");
    renderWatchlist(statusId);
  });
  const statusLabel = makeEl("label", "field-label", "List");
  statusLabel.htmlFor = statusId;
  const statusBox = makeEl("div", "watch-status");
  statusBox.appendChild(statusLabel);
  statusBox.appendChild(select);

  // buttons
  const openButton = makeEl("button", "btn btn-accent btn-sm", "Open");
  openButton.type = "button";
  openButton.setAttribute("aria-label", "Open " + item.name);
  openButton.addEventListener("click", function () {
    openShowById(item.id, openButton);
  });
  const removeButton = makeEl("button", "btn btn-danger-outline btn-sm", "Remove");
  removeButton.type = "button";
  removeButton.setAttribute("aria-label", "Remove " + item.name + " from watchlist");
  removeButton.addEventListener("click", function () {
    warnIfNotSaved(removeShow(item.id));
    announce(item.name + " removed from your watchlist.");
    renderWatchlist();
    byId("nav-watchlist").focus();
  });
  const actions = makeEl("div", "watch-actions");
  actions.appendChild(openButton);
  actions.appendChild(removeButton);

  // text column
  const info = makeEl("div", "watch-info");
  info.appendChild(makeEl("h2", "", item.name));
  info.appendChild(makeEl("p", "card-meta watch-meta", (item.year || "Year unknown") + " · " + (item.status || "Status unknown")));
  info.appendChild(makeGenreBadges(item.genres, 3));
  if (item.nextLabel) {
    info.appendChild(makeEl("p", "watch-line", item.nextLabel));
  }
  if (total) {
    const bar = document.createElement("progress");
    bar.max = 100;
    bar.value = pct;
    bar.setAttribute("aria-label", "Progress for " + item.name);
    info.appendChild(bar);
  }
  info.appendChild(makeEl("p", "card-meta", progressText));
  info.appendChild(statusBox);
  info.appendChild(makeCollectionBox(item, collections));
  info.appendChild(actions);

  let image = item.image;
  const card = makeEl("li", "watch-item");
  card.appendChild(makeShowPoster(image, item.name));
  card.appendChild(info);
  return card;
}

// The "Collections" part of a card: a checkbox for each collection
function makeCollectionBox(item, collections) {
  const details = makeEl("details", "item-collections");
  details.open = wlOpenDetails.includes(item.id);
  details.addEventListener("toggle", function () {
    wlOpenDetails = wlOpenDetails.filter(function (id) {
      return id !== item.id;
    });
    if (details.open) {
      wlOpenDetails.push(item.id);
    }
  });
  details.appendChild(makeEl("summary", "", "Collections"));

  if (collections.length === 0) {
    details.appendChild(makeEl("p", "hint", "Create a collection below to group this show."));
    return details;
  }

  const list = makeEl("ul", "collection-checks");
  for (let i = 0; i < collections.length; i++) {
    const collection = collections[i];
    const checkId = "wl-" + item.id + "-c-" + collection.id;

    const box = document.createElement("input");
    box.type = "checkbox";
    box.id = checkId;
    box.checked = collection.showIds.includes(item.id);
    box.addEventListener("change", function () {
      warnIfNotSaved(setInCollection(collection.id, item.id, box.checked));
      let word = "removed from";
      if (box.checked) {
        word = "added to";
      }
      announce(item.name + " " + word + " " + collection.name + ".");
      renderWatchlist(checkId);
    });

    const label = makeEl("label");
    label.htmlFor = checkId;
    label.appendChild(box);
    label.appendChild(makeEl("span", "", collection.name));
    const row = makeEl("li");
    row.appendChild(label);
    list.appendChild(row);
  }
  details.appendChild(list);
  return details;
}

function resetWatchlistFilters() {
  wlStatus = "all";
  wlCollection = "any";
  wlQuery = "";
  byId("wl-search").value = "";
  renderWatchlist("wl-filter-all");
}

//  Collections 
function setCollectionMessage(text, isError) {
  const message = byId("collection-msg");
  const input = byId("collection-name");
  message.textContent = text;
  message.classList.toggle("is-error", isError);
  if (isError) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

function onCollectionSubmit(event) {
  event.preventDefault();
  const result = validateCollectionName(byId("collection-name").value, getCollections());
  if (!result.ok) {
    setCollectionMessage(result.reason, true);
    byId("collection-name").focus();
    return;
  }
  if (!createCollection(result.name)) {
    setCollectionMessage("Your browser blocked saving, so the collection was not created.", true);
    return;
  }
  byId("collection-name").value = "";
  setCollectionMessage("Collection “" + result.name + "” created.", false);
  renderWatchlist();
}

function onDeleteCollection(collection) {
  if (!window.confirm("Delete the collection “" + collection.name + "”? The shows stay in your watchlist.")) {
    return;
  }
  warnIfNotSaved(deleteCollection(collection.id));
  setCollectionMessage("Collection “" + collection.name + "” deleted.", false);
  renderWatchlist("collection-name");
}
