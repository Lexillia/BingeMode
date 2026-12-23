function groupBySeason(episodes) {
  const groups = [];
  for (let i = 0; i < episodes.length; i++) {
    const episode = episodes[i];
    let group = null;
    for (let g = 0; g < groups.length; g++) {
      if (groups[g].season === episode.season) {
        group = groups[g];
      }
    }
    if (group === null) {
      group = { season: episode.season, episodes: [] };
      groups.push(group);
    }
    group.episodes.push(episode);
  }

  groups.sort(function (a, b) {
    return a.season - b.season;
  });
  for (let g = 0; g < groups.length; g++) {
    groups[g].episodes.sort(function (a, b) {
      return (a.number || 9999) - (b.number || 9999);
    });
  }
  return groups;
}

function percent(part, whole) {
  if (!whole || whole <= 0) {
    return 0;
  }
  return Math.round((part / whole) * 100);
}

function hasRuntime(value) {
  return typeof value === "number" && value > 0;
}

// Add up a list of episodes.
function summarize(episodes, watchedIds, fallbackRuntime, onlyUnwatched) {
  let watchedCount = 0;
  let countedEpisodes = 0;
  let minutes = 0;
  let estimatedCount = 0;
  let unknownCount = 0;

  for (let i = 0; i < episodes.length; i++) {
    const episode = episodes[i];
    const isWatched = watchedIds.includes(episode.id);
    if (isWatched) {
      watchedCount++;
    }
    if (onlyUnwatched && isWatched) {
      continue;
    }
    countedEpisodes++;
    if (hasRuntime(episode.runtime)) {
      minutes = minutes + episode.runtime;
    } else if (hasRuntime(fallbackRuntime)) {
      minutes = minutes + fallbackRuntime;
      estimatedCount++;
    } else {
      unknownCount++;
    }
  }

  return {
    totalEpisodes: episodes.length,
    watchedCount: watchedCount,
    percent: percent(watchedCount, episodes.length),
    countedEpisodes: countedEpisodes,
    minutes: minutes,
    estimatedCount: estimatedCount,
    unknownCount: unknownCount
  };
}

// The first episode (by season, then number) that is not watched. null if all are watched.
function nextUnwatched(episodes, watchedIds) {
  const groups = groupBySeason(episodes);
  for (let g = 0; g < groups.length; g++) {
    for (let e = 0; e < groups[g].episodes.length; e++) {
      const episode = groups[g].episodes[e];
      if (!watchedIds.includes(episode.id)) {
        return episode;
      }
    }
  }
  return null;
}

//  The binge planner 
function formatDuration(totalMinutes) {
  const minutes = Math.max(0, Math.round(totalMinutes || 0));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return rest + " min";
  }
  if (rest === 0) {
    return hours + " h";
  }
  return hours + " h " + rest + " min";
}

// Add a break after every episode that is counted.
function addBreaks(minutes, episodeCount, breakMinutes) {
  if (!(breakMinutes > 0)) {
    return minutes;
  }
  return minutes + episodeCount * breakMinutes;
}

// How many days are needed at "hoursPerDay" hours a day
function viewingSessions(minutes, hoursPerDay) {
  if (!(minutes > 0) || !(hoursPerDay > 0)) {
    return 0;
  }
  return Math.max(1, Math.ceil(minutes / (hoursPerDay * 60) - 0.000000001));
}

// The date of the last viewing day. 
function finishDate(minutes, hoursPerDay, startDate) {
  const days = viewingSessions(minutes, hoursPerDay);
  return new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + days - 1);
}

function parseDateInput(text) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || "");
  if (!parts) {
    return null;
  }
  const year = Number(parts[1]);
  const month = Number(parts[2]) - 1;
  const day = Number(parts[3]);
  const date = new Date(year, month, day);
  if (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) {
    return date;
  }
  return null;
}

function toDateInput(date) {
  return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
}

//  Actor credits 
function dedupeCredits(items) {
  const entries = [];
  for (let i = 0; i < items.length; i++) {
    const embedded = items[i] && items[i]._embedded;
    if (!embedded || !embedded.show || embedded.show.id === undefined) {
      continue;
    }
    let entry = null;
    for (let e = 0; e < entries.length; e++) {
      if (entries[e].show.id === embedded.show.id) {
        entry = entries[e];
      }
    }
    if (entry === null) {
      entry = { show: embedded.show, characters: [] };
      entries.push(entry);
    }
    if (embedded.character && embedded.character.name) {
      if (!entry.characters.includes(embedded.character.name)) {
        entry.characters.push(embedded.character.name);
      }
    }
  }
  return entries;
}

// Sort credits
function sortCredits(credits, type) {
  const list = credits.slice(); 

  function byName(a, b) {
    return a.show.name.localeCompare(b.show.name);
  }

  if (type === "az") {
    return list.sort(byName);
  }
  return list.sort(function (a, b) {
    const dateA = a.show.premiered;
    const dateB = b.show.premiered;
    if (!dateA && !dateB) {
      return byName(a, b);
    }
    if (!dateA) {
      return 1;
    }
    if (!dateB) {
      return -1;
    }
    if (dateA === dateB) {
      return byName(a, b);
    }
    if (type === "oldest") {
      return dateA < dateB ? -1 : 1;
    }
    return dateA < dateB ? 1 : -1;
  });
}

// Filters for the search results 
const ANY = "any";

function addOnce(list, value) {
  if (value && !list.includes(value)) {
    list.push(value);
  }
}

function buildFilterOptions(shows) {
  const genres = [];
  const languages = [];
  const years = [];
  const statuses = [];
  for (let i = 0; i < shows.length; i++) {
    const show = shows[i];
    if (Array.isArray(show.genres)) {
      for (let g = 0; g < show.genres.length; g++) {
        addOnce(genres, show.genres[g]);
      }
    }
    addOnce(languages, show.language);
    addOnce(years, yearOf(show.premiered));
    addOnce(statuses, show.status);
  }
  return {
    genres: genres.sort(),
    languages: languages.sort(),
    years: years.sort().reverse(),
    statuses: statuses.sort()
  };
}

function filterShows(shows, filters) {
  const result = [];
  for (let i = 0; i < shows.length; i++) {
    const show = shows[i];

    if (filters.genre !== ANY) {
      if (!Array.isArray(show.genres) || !show.genres.includes(filters.genre)) {
        continue;
      }
    }
    if (filters.language !== ANY && show.language !== filters.language) {
      continue;
    }
    if (filters.year !== ANY) {
      if (typeof show.premiered !== "string" || show.premiered.indexOf(filters.year) !== 0) {
        continue;
      }
    }
    if (filters.status !== ANY && show.status !== filters.status) {
      continue;
    }
    if (filters.minRating !== ANY) {
      const average = show.rating ? show.rating.average : null;
      if (typeof average !== "number" || average < Number(filters.minRating)) {
        continue;
      }
    }
    result.push(show);
  }
  return result;
}

//  Watchlist 
const LIST_STATUSES = [
  { id: "watching", label: "Currently watching" },
  { id: "plan", label: "Plan to watch" },
  { id: "hold", label: "On hold" },
  { id: "completed", label: "Completed" }
];

function listStatusLabel(id) {
  for (let i = 0; i < LIST_STATUSES.length; i++) {
    if (LIST_STATUSES[i].id === id) {
      return LIST_STATUSES[i].label;
    }
  }
  return "Plan to watch";
}

// unknown values count as "plan"
function normalizeListStatus(id) {
  for (let i = 0; i < LIST_STATUSES.length; i++) {
    if (LIST_STATUSES[i].id === id) {
      return id;
    }
  }
  return "plan";
}

function countByListStatus(list) {
  const counts = { all: list.length, watching: 0, plan: 0, hold: 0, completed: 0 };
  for (let i = 0; i < list.length; i++) {
    counts[normalizeListStatus(list[i].listStatus)]++;
  }
  return counts;
}

// Filter, search and sort the watchlist.
function organizeWatchlist(list, options) {
  const query = options.query.trim().toLowerCase();
  const result = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (options.status !== "all" && normalizeListStatus(item.listStatus) !== options.status) {
      continue;
    }
    if (options.collectionIds !== null && !options.collectionIds.includes(item.id)) {
      continue;
    }
    if (query !== "" && String(item.name).toLowerCase().indexOf(query) === -1) {
      continue;
    }
    result.push(item);
  }

  function byName(a, b) {
    return String(a.name).localeCompare(String(b.name));
  }

  if (options.sort === "az") {
    result.sort(byName);
  } else if (options.sort === "progress") {
    result.sort(function (a, b) {
      return options.progressOf(b) - options.progressOf(a) || byName(a, b);
    });
  } else {
    result.sort(function (a, b) {
      return String(b.addedAt || "").localeCompare(String(a.addedAt || "")) || byName(a, b);
    });
  }
  return result;
}

//collection names must be unique and non-empty, up to 40 characters
function validateCollectionName(rawName, existing) {
  const name = String(rawName || "").replace(/\s+/g, " ").trim();
  if (name === "") {
    return { ok: false, reason: "Enter a name for the collection." };
  }
  if (name.length > 40) {
    return { ok: false, reason: "Collection names can be up to 40 characters." };
  }
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].name.toLowerCase() === name.toLowerCase()) {
      return { ok: false, reason: "You already have a collection called “" + name + "”." };
    }
  }
  return { ok: true, name: name };
}

//  Home page 
function timeAgo(isoText, now) {
  const then = Date.parse(isoText);
  if (isNaN(then)) {
    return "a while ago";
  }
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) {
    return "just now";
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return minutes + " min ago";
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours + " h ago";
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "yesterday";
  }
  if (days < 14) {
    return days + " days ago";
  }
  if (days < 60) {
    return Math.floor(days / 7) + " weeks ago";
  }
  return new Date(then).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// The watchlist shows filed under "Currently watching"
function currentlyWatching(watchlist, recent) {
  function lastSeen(item) {
    for (let i = 0; i < recent.length; i++) {
      if (recent[i].id === item.id) {
        return String(recent[i].lastWatchedAt);
      }
    }
    return String(item.addedAt || "");
  }

  const result = [];
  for (let i = 0; i < watchlist.length; i++) {
    if (normalizeListStatus(watchlist[i].listStatus) === "watching") {
      result.push(watchlist[i]);
    }
  }
  result.sort(function (a, b) {
    return lastSeen(b).localeCompare(lastSeen(a)) || String(a.name).localeCompare(String(b.name));
  });
  return result;
}