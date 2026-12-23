const KEY_WATCHLIST = "bb_watchlist";
const KEY_PROGRESS = "bb_progress";
const KEY_SETTINGS = "bb_settings";
const KEY_COLLECTIONS = "bb_collections";
const KEY_RECENT = "bb_recent";
const MAX_RECENT = 30;

function loadData(key, fallback) {
  try {
    const text = localStorage.getItem(key);
    if (text === null) {
      return fallback;
    }
    return JSON.parse(text);
  } catch (error) {
    return fallback;
  }
}

function saveData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

//  Watchlist 
function getWatchlist() {
  const list = loadData(KEY_WATCHLIST, []);
  if (Array.isArray(list)) {
    return list;
  }
  return [];
}

function findSaved(showId) {
  const list = getWatchlist();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === showId) {
      return list[i];
    }
  }
  return null;
}

function isSaved(showId) {
  return findSaved(showId) !== null;
}

function saveShow(show, totalEpisodes, listStatus) {
  const list = getWatchlist().filter(function (item) {
    return item.id !== show.id;
  });
  let year = null;
  if (show.premiered) {
    year = show.premiered.slice(0, 4);
  }
  let image = null;
  if (show.image) {
    image = show.image.medium;
  }
  let genres = [];
  if (Array.isArray(show.genres)) {
    genres = show.genres;
  }
  list.unshift({
    id: show.id,
    name: show.name,
    image: image,
    year: year,
    status: show.status || null,
    genres: genres,
    totalEpisodes: totalEpisodes,
    listStatus: listStatus,
    nextLabel: null,
    addedAt: new Date().toISOString()
  });
  return saveData(KEY_WATCHLIST, list);
}

function removeShow(showId) {
  const collections = getCollections();
  for (let i = 0; i < collections.length; i++) {
    collections[i].showIds = collections[i].showIds.filter(function (id) {
      return id !== showId;
    });
  }
  saveData(KEY_COLLECTIONS, collections);

  const list = getWatchlist().filter(function (item) {
    return item.id !== showId;
  });
  return saveData(KEY_WATCHLIST, list);
}

function updateSaved(showId, field, value) {
  const list = getWatchlist();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === showId) {
      if (list[i][field] === value) {
        return true; 
      }
      list[i][field] = value;
      return saveData(KEY_WATCHLIST, list);
    }
  }
  return false;
}

function getListStatus(showId) {
  const item = findSaved(showId);
  if (item) {
    return item.listStatus;
  }
  return null;
}

//  Episode progress 
function getProgressMap() {
  const map = loadData(KEY_PROGRESS, {});
  if (map && typeof map === "object" && !Array.isArray(map)) {
    return map;
  }
  return {};
}

function getWatchedIds(showId) {
  const ids = getProgressMap()[showId];
  if (Array.isArray(ids)) {
    return ids;
  }
  return [];
}

function setWatchedIds(showId, ids) {
  const map = getProgressMap();
  map[showId] = ids;
  return saveData(KEY_PROGRESS, map);
}

//  Planner settings 
function getSettings() {
  const saved = loadData(KEY_SETTINGS, {});
  const settings = { hoursPerDay: 2, breakMinutes: 0 };
  if (typeof saved.hoursPerDay === "number") {
    settings.hoursPerDay = saved.hoursPerDay;
  }
  if (typeof saved.breakMinutes === "number") {
    settings.breakMinutes = saved.breakMinutes;
  }
  return settings;
}

function saveSettings(hoursPerDay, breakMinutes) {
  return saveData(KEY_SETTINGS, { hoursPerDay: hoursPerDay, breakMinutes: breakMinutes });
}

//  Collections 
function getCollections() {
  const list = loadData(KEY_COLLECTIONS, []);
  if (!Array.isArray(list)) {
    return [];
  }
  for (let i = 0; i < list.length; i++) {
    if (!Array.isArray(list[i].showIds)) {
      list[i].showIds = [];
    }
  }
  return list;
}

function createCollection(name) {
  const list = getCollections();
  const id = "c" + Date.now().toString(36) + Math.floor(Math.random() * 1000);
  list.push({ id: id, name: name, showIds: [] });
  return saveData(KEY_COLLECTIONS, list);
}

function deleteCollection(collectionId) {
  const list = getCollections().filter(function (collection) {
    return collection.id !== collectionId;
  });
  return saveData(KEY_COLLECTIONS, list);
}

function setInCollection(collectionId, showId, isMember) {
  const list = getCollections();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === collectionId) {
      const ids = list[i].showIds.filter(function (id) {
        return id !== showId;
      });
      if (isMember) {
        ids.push(showId);
      }
      list[i].showIds = ids;
      return saveData(KEY_COLLECTIONS, list);
    }
  }
  return false;
}

//  Recently watched 
function getRecent() {
  const list = loadData(KEY_RECENT, []);
  if (Array.isArray(list)) {
    return list;
  }
  return [];
}

function recordWatched(show, label, totalEpisodes) {
  const list = getRecent().filter(function (item) {
    return item.id !== show.id;
  });
  let image = null;
  if (show.image) {
    image = show.image.medium;
  }
  list.unshift({
    id: show.id,
    name: show.name,
    image: image,
    year: yearOf(show.premiered),
    totalEpisodes: totalEpisodes,
    lastLabel: label,
    lastWatchedAt: new Date().toISOString()
  });
  return saveData(KEY_RECENT, list.slice(0, MAX_RECENT));
}

function removeRecent(showId) {
  const list = getRecent().filter(function (item) {
    return item.id !== showId;
  });
  return saveData(KEY_RECENT, list);
}

function clearRecent() {
  return saveData(KEY_RECENT, []);
}
