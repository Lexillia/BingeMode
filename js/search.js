function setMode(newMode) {
  mode = newMode;
  if (mode === "shows") {
    byId("q-label").textContent = "Show title";
    byId("q").placeholder = "e.g. Severance";
  } else {
    byId("q-label").textContent = "Actor name";
    byId("q").placeholder = "e.g. Pedro Pascal";
  }
}

// Which radio button is chosen?
function chosenMode() {
  const radios = document.getElementsByName("mode");
  for (let i = 0; i < radios.length; i++) {
    if (radios[i].checked) {
      return radios[i].value;
    }
  }
  return "shows";
}

// While a search is running the Search button is switched off
function setSearching(isBusy) {
  const button = document.querySelector(".btn-search");
  button.disabled = isBusy;
  byId("search-form").setAttribute("aria-busy", String(isBusy));
}

// Searching hides the home rows and shows the results
function enterSearchMode() {
  searching = true;
  byId("home").hidden = true;
  byId("search-clear").hidden = false;
}

// Throw the results away and bring the home rows back
function clearSearch() {
  searchCount++; 
  searching = false;
  searchResults = [];
  setSearching(false);
  byId("results").innerHTML = "";
  byId("filters").hidden = true;
  byId("search-feedback").innerHTML = "";
  byId("q").value = "";
  byId("search-clear").hidden = true;
  renderHome();
  byId("home").hidden = false;
  byId("q").focus();
}

//  Sending the search 
function onSearchSubmit(event) {
  event.preventDefault(); 
  if (document.querySelector(".btn-search").disabled) {
    return; 
  }
  const query = byId("q").value.trim();
  const chosen = chosenMode();
  setMode(chosen);

  if (query === "") {
    byId("results").innerHTML = "";
    byId("filters").hidden = true;
    let example = "Enter an actor’s name, like “Pedro Pascal”.";
    if (chosen === "shows") {
      example = "Enter a show title, like “Severance”.";
    }
    showMessage(byId("search-feedback"), "empty", "Type something to search.", example);
    byId("q").focus();
    return;
  }
  runSearch(query, chosen);
}

async function runSearch(query, searchMode) {
  searchCount++;
  const myNumber = searchCount;

  enterSearchMode();
  setSearching(true);
  byId("filters").hidden = true;
  searchResults = [];

  const resultsList = byId("results");
  let cardKind = "poster";
  resultsList.className = "poster-grid";
  if (searchMode === "people") {
    cardKind = "portrait";
    resultsList.className = "poster-grid portrait-grid";
  }
  fillBox(resultsList, makeSkeletons(8, cardKind));
  showMessage(byId("search-feedback"), "loading", "Searching TVmaze for “" + query + "”…");

  try {
    let found;
    if (searchMode === "shows") {
      found = await searchShows(query);
    } else {
      found = await searchPeople(query);
    }
    if (myNumber !== searchCount) {
      return;
    }

    if (found.length === 0) {
      resultsList.innerHTML = "";
      let what = "actor";
      let advice = "name";
      if (searchMode === "shows") {
        what = "show";
        advice = "title";
      }
      showMessage(byId("search-feedback"), "empty", "We couldn’t find that " + what + ".", "Nothing matched “" + query + "”. Check the spelling or try another " + advice + ".");
      return;
    }

    searchQuery = query;
    if (searchMode === "shows") {
      searchResults = found;
      resetFilters();
      renderResults();
    } else {
      const cards = [];
      for (let i = 0; i < found.length; i++) {
        cards.push(makePersonCard(found[i], openActor));
      }
      fillBox(resultsList, cards);
      showHint(byId("search-feedback"), "Found " + plural(found.length, "actor") + " for “" + query + "”. Select one to see their TV credits.");
    }
  } catch (error) {
    if (myNumber !== searchCount) {
      return;
    }
    resultsList.innerHTML = "";
    showMessage(byId("search-feedback"), "error", "Unable to load results.", error.message, "Try again", function () {
      runSearch(query, searchMode);
    });
  } finally {
    if (myNumber === searchCount) {
      setSearching(false);
    }
  }
}

// Showing the results (through the filters) 
function renderResults() {
  const shown = filterShows(searchResults, filters);
  const resultsList = byId("results");
  resultsList.className = "poster-grid";

  const cards = [];
  for (let i = 0; i < shown.length; i++) {
    cards.push(makeShowCard(shown[i], openShow));
  }
  fillBox(resultsList, cards);

  const feedbackBox = byId("search-feedback");
  if (shown.length === 0) {
    showMessage(
      feedbackBox,
      "empty",
      "No shows match these filters.",
      "None of the " + plural(searchResults.length, "result") + " for “" + searchQuery + "” match. Loosen a filter or clear them.",
      "Clear filters",
      clearFilters
    );
  } else if (shown.length === searchResults.length) {
    showHint(feedbackBox, "Found " + plural(shown.length, "show") + " for “" + searchQuery + "”. Select one to see its seasons and cast.");
  } else {
    showHint(feedbackBox, "Showing " + shown.length + " of " + plural(searchResults.length, "show") + " for “" + searchQuery + "”.");
  }
}

// Filters 
const FILTER_SELECTS = [
  ["genre", "f-genre", "Any genre", "genres"],
  ["language", "f-language", "Any language", "languages"],
  ["year", "f-year", "Any year", "years"],
  ["status", "f-status", "Any status", "statuses"]
];

function makeOption(value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  return option;
}

// Fill the dropdowns using the shows that came back, and reset every filter to "any"
function resetFilters() {
  const options = buildFilterOptions(searchResults);
  for (let i = 0; i < FILTER_SELECTS.length; i++) {
    const select = byId(FILTER_SELECTS[i][1]);
    select.innerHTML = "";
    select.appendChild(makeOption(ANY, FILTER_SELECTS[i][2]));
    const values = options[FILTER_SELECTS[i][3]];
    for (let v = 0; v < values.length; v++) {
      select.appendChild(makeOption(values[v], values[v]));
    }
    select.value = ANY;
  }
  byId("f-rating").value = ANY;
  filters = { genre: ANY, language: ANY, year: ANY, status: ANY, minRating: ANY };
  byId("filters").hidden = false;
}

function onFilterChange() {
  filters.genre = byId("f-genre").value;
  filters.language = byId("f-language").value;
  filters.year = byId("f-year").value;
  filters.status = byId("f-status").value;
  filters.minRating = byId("f-rating").value;
  renderResults();
}

function clearFilters() {
  resetFilters();
  renderResults();
  byId("f-genre").focus();
}