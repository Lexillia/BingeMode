const CREDITS_PAGE = 12;
const HOME_LIMIT = 6; 

let mode = "shows"; 
let searchResults = [];
let searchQuery = "";
let searchCount = 0; 
let searching = false; 
let filters = { genre: ANY, language: ANY, year: ANY, status: ANY, minRating: ANY };

let currentShow = null;
let episodes = [];
let seasons = [];
let currentSeason = null;
let watchedIds = []; 
let showCount = 0;
let currentTab = "episodes";

let currentView = "discover";
let returnView = "discover";
let openerButton = null; 
let openerKey = null; 

let currentPerson = null;
let credits = [];
let creditsShown = CREDITS_PAGE;
let personCount = 0;
let dialogOpener = null;
let goingToShow = false;

let wlStatus = "all";
let wlCollection = "any";
let wlSort = "recent";
let wlQuery = "";
let wlOpenDetails = [];

//  Pages 
function setView(name) {
  currentView = name;
  byId("view-discover").hidden = name !== "discover";
  byId("view-details").hidden = name !== "details";
  byId("view-watchlist").hidden = name !== "watchlist";
  byId("view-history").hidden = name !== "history";

  byId("nav-discover").removeAttribute("aria-current");
  byId("nav-watchlist").removeAttribute("aria-current");

  if (name === "discover") {
    byId("nav-discover").setAttribute("aria-current", "page");
  }
  if (name === "watchlist") {
    byId("nav-watchlist").setAttribute("aria-current", "page");
  }
  if (name === "discover" && !searching) {
    renderHome(); 
  }
  window.scrollTo(0, 0);
}

function goDiscover() {
  setView("discover");
  byId("q").focus();
}

function goWatchlist() {
  renderWatchlist();
  setView("watchlist");
}

function goBack() {
  if (returnView === "watchlist") {
    goWatchlist();
    byId("nav-watchlist").focus();
    return;
  }
  if (returnView === "history") {
    goHistory();
  } else {
    setView("discover");
  }

  let target = null;
  if (openerKey) {
    target = document.querySelector('[data-home-key="' + openerKey + '"]');
  }
  if (target === null && openerButton && document.contains(openerButton)) {
    target = openerButton;
  }
  if (target === null) {
    target = byId("q");
  }
  target.focus();
}

//  Start 
function init() {
  // navigation
  byId("nav-discover").addEventListener("click", goDiscover);
  byId("nav-watchlist").addEventListener("click", goWatchlist);
  byId("back-btn").addEventListener("click", goBack);

  // home rows and history
  byId("search-clear").addEventListener("click", clearSearch);
  byId("see-all-recent").addEventListener("click", goHistory);
  byId("see-all-watching").addEventListener("click", seeAllWatching);
  byId("history-back").addEventListener("click", goDiscover);
  byId("history-clear").addEventListener("click", onClearHistory);

  // search form
  byId("search-form").addEventListener("submit", onSearchSubmit);
  const radios = document.getElementsByName("mode");
  for (let i = 0; i < radios.length; i++) {
    radios[i].addEventListener("change", function () {
      setMode(chosenMode());
    });
  }

  // filters
  for (let i = 0; i < FILTER_SELECTS.length; i++) {
    byId(FILTER_SELECTS[i][1]).addEventListener("change", onFilterChange);
  }
  byId("f-rating").addEventListener("change", onFilterChange);
  byId("filter-clear").addEventListener("click", clearFilters);

  // tabs
  for (let i = 0; i < TABS.length; i++) {
    byId("tab-" + TABS[i]).addEventListener("click", function () {
      setTab(TABS[i], false);
    });
  }
  byId("show-tabs").addEventListener("keydown", onTabKeydown);
  setTab("episodes", false);

  // season and planner controls
  byId("season-select").addEventListener("change", function () {
    selectSeason(Number(byId("season-select").value));
  });
  byId("plan-form").addEventListener("submit", function (event) {
    event.preventDefault();
  });
  byId("plan-form").addEventListener("input", updatePlan);
  byId("plan-form").addEventListener("change", updatePlan);
  byId("mark-season").addEventListener("click", function () {
    markSeason(true);
  });
  byId("clear-season").addEventListener("click", function () {
    markSeason(false);
  });

  // planner starting values
  const settings = getSettings();
  byId("hours-per-day").value = String(settings.hoursPerDay);
  byId("break-min").value = String(settings.breakMinutes);
  byId("start-date").value = toDateInput(new Date());

  // watchlist controls
  byId("wl-search").addEventListener("input", function () {
    wlQuery = byId("wl-search").value;
    renderWatchlist();
  });
  byId("wl-sort").addEventListener("change", function () {
    wlSort = byId("wl-sort").value;
    renderWatchlist();
  });
  byId("wl-collection").addEventListener("change", function () {
    wlCollection = byId("wl-collection").value;
    renderWatchlist();
  });
  byId("collection-form").addEventListener("submit", onCollectionSubmit);
  byId("collection-name").setAttribute("aria-describedby", "collection-msg");
  byId("collection-name").addEventListener("input", function () {
    if (byId("collection-msg").classList.contains("is-error")) {
      setCollectionMessage("", false);
    }
  });

  // actor window
  byId("actor-close").addEventListener("click", function () {
    byId("actor-dialog").close();
  });
  byId("actor-dialog").addEventListener("close", onDialogClosed);
  byId("actor-dialog").addEventListener("click", function (event) {
    if (event.target === byId("actor-dialog")) {
      byId("actor-dialog").close(); 
    }
  });
  byId("credit-sort").addEventListener("change", function () {
    creditsShown = CREDITS_PAGE;
    renderCredits(-1);
  });
  byId("credits-more-btn").addEventListener("click", showMoreCredits);

  // first screen
  renderHome();
  updateWatchlistCount();
  initLanding();
}

document.addEventListener("DOMContentLoaded", init);