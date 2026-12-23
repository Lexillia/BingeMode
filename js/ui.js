function makePoster(url, name, kind, icon, altPrefix) {
  const wrap = makeEl("div", "poster-wrap " + kind);

  function makeFallback() {
    const box = makeEl("div", "poster-fallback");
    const iconSpan = makeEl("span", "fallback-icon", icon);
    iconSpan.setAttribute("aria-hidden", "true");
    box.appendChild(iconSpan);
    box.appendChild(makeEl("span", "fallback-text", name + " (no image)"));
    return box;
  }

  const src = imageUrl(url);
  if (src === null) {
    wrap.appendChild(makeFallback());
    return wrap;
  }

  const img = document.createElement("img");
  img.src = src;
  img.alt = altPrefix + " " + name;
  img.loading = "lazy";
  img.addEventListener("error", function () {
    img.replaceWith(makeFallback());
  });
  wrap.appendChild(img);
  return wrap;
}

function makeShowPoster(url, name) {
  return makePoster(url, name, "poster", "", "Poster of");
}

function makePersonPoster(url, name) {
  return makePoster(url, name, "portrait", "", "Portrait of");
}

// Genre badges: shows up to "max" genres
function makeGenreBadges(genres, max) {
  const row = makeEl("span", "badge-row");
  if (!Array.isArray(genres) || genres.length === 0) {
    row.appendChild(makeEl("span", "badge badge-muted", "Genre not listed"));
    return row;
  }
  for (let i = 0; i < genres.length && i < max; i++) {
    row.appendChild(makeEl("span", "badge", genres[i]));
  }
  return row;
}

function makeStatusBadge(status) {
  const label = status || "Status unknown";
  let className = "badge badge-muted";
  if (/running/i.test(label)) {
    className = "badge badge-ok";
  }
  return makeEl("span", className, label);
}

function makeRating(show) {
  if (show.rating && typeof show.rating.average === "number") {
    return makeEl("span", "rating", "★ " + show.rating.average.toFixed(1));
  }
  return makeEl("span", "rating rating-none", "No rating");
}

function showMeta(show) {
  const year = yearOf(show.premiered) || "Year unknown";
  const language = show.language || "Language unknown";
  return year + " · " + language;
}

//  Cards 
function makeCard(posterElement, ariaLabel, details, onClick) {
  const item = document.createElement("li");
  const button = makeEl("button", "media-card");
  button.type = "button";
  button.setAttribute("aria-label", ariaLabel);
  button.addEventListener("click", function () {
    onClick(button);
  });

  const body = makeEl("span", "card-body");
  for (let i = 0; i < details.length; i++) {
    if (details[i]) {
      body.appendChild(details[i]);
    }
  }
  button.appendChild(posterElement);
  button.appendChild(body);
  item.appendChild(button);
  return item;
}

// A show in the search results
function makeShowCard(show, onSelect) {
  const year = yearOf(show.premiered) || "year unknown";
  const language = show.language || "language unknown";
  const label = show.name + ", " + year + ", " + language + ". Open episodes and cast.";
  let image = null;
  if (show.image) {
    image = show.image.medium;
  }

  const statusRow = makeEl("span", "card-row");
  statusRow.appendChild(makeStatusBadge(show.status));
  statusRow.appendChild(makeRating(show));

  return makeCard(
    makeShowPoster(image, show.name),
    label,
    [makeEl("span", "card-title", show.name), makeEl("span", "card-meta", showMeta(show)), makeGenreBadges(show.genres, 3), statusRow],
    function (button) {
      onSelect(show, button);
    }
  );
}

// An actor in the people search
function makePersonCard(person, onSelect) {
  let country = "Country unknown";
  if (person.country && person.country.name) {
    country = person.country.name;
  }
  let born = "Birthday unknown";
  if (person.birthday) {
    born = "Born " + formatDate(person.birthday);
  }
  let image = null;
  if (person.image) {
    image = person.image.medium;
  }

  return makeCard(
    makePersonPoster(image, person.name),
    person.name + ". " + country + ". " + born + ". Open profile and TV credits.",
    [makeEl("span", "card-title", person.name), makeEl("span", "card-meta", country), makeEl("span", "card-meta", born)],
    function (button) {
      onSelect(person, button);
    }
  );
}

// A cast member on the show page
function makeCastCard(castItem, onSelect) {
  const person = castItem.person;
  let characterName = "Character not listed";
  if (castItem.character && castItem.character.name) {
    characterName = castItem.character.name;
  }
  let image = null;
  if (person.image) {
    image = person.image.medium;
  }

  return makeCard(
    makePersonPoster(image, person.name),
    person.name + ", as " + characterName + ". Open profile and TV credits.",
    [makeEl("span", "card-title", person.name), makeEl("span", "card-meta", "as " + characterName)],
    function (button) {
      onSelect(person, button);
    }
  );
}

// A show inside an actor's profile 
function makeCreditCard(credit, onSelect) {
  const show = credit.show;
  const year = yearOf(show.premiered) || "Year unknown";
  let role = "Character not listed";
  if (credit.characters.length > 0) {
    role = "as " + credit.characters.join(", ");
  }
  let image = null;
  if (show.image) {
    image = show.image.medium;
  }

  return makeCard(
    makeShowPoster(image, show.name),
    show.name + ", " + year + ", " + role + ". Open this show.",
    [makeEl("span", "card-title", show.name), makeEl("span", "card-meta", year), makeEl("span", "card-meta", role)],
    function (button) {
      onSelect(show, button);
    }
  );
}

// A show from the user's library 
function makeLibraryCard(item, key, lines, pct, onSelect) {
  const details = [makeEl("span", "card-title", item.name)];
  if (pct !== null) {
    const bar = document.createElement("progress");
    bar.max = 100;
    bar.value = pct;
    bar.setAttribute("aria-hidden", "true");
    details.push(bar);
  }
  for (let i = 0; i < lines.length; i++) {
    details.push(makeEl("span", "card-meta", lines[i]));
  }

  const label = item.name + ". " + lines.join(". ") + ". Open episodes and cast.";
  const card = makeCard(makeShowPoster(item.image, item.name), label, details, function (button) {
    onSelect(item, button);
  });
  card.querySelector("button").setAttribute("data-home-key", key);
  return card;
}

// Grey placeholder cards shown while a request is loading
function makeSkeletons(count, kind) {
  const cards = [];
  for (let i = 0; i < count; i++) {
    const item = makeEl("li", "skeleton-card");
    item.setAttribute("aria-hidden", "true");
    item.appendChild(makeEl("div", "skeleton-block " + kind));
    item.appendChild(makeEl("div", "skeleton-line"));
    item.appendChild(makeEl("div", "skeleton-line short"));
    cards.push(item);
  }
  return cards;
}

//  Messages (feedback) 
function makeFeedback(kind, title, message, retryLabel, retryFunction) {
  const box = makeEl("div", "feedback feedback-" + kind);
  if (kind === "error") {
    box.setAttribute("role", "alert");
  }
  if (kind === "loading") {
    const spinner = makeEl("span", "spinner");
    spinner.setAttribute("aria-hidden", "true");
    box.appendChild(spinner);
  }

  const text = makeEl("div", "feedback-text");
  text.appendChild(makeEl("p", "feedback-title", title));
  if (message) {
    text.appendChild(makeEl("p", "feedback-message", message));
  }
  box.appendChild(text);

  if (retryFunction) {
    const button = makeEl("button", "btn btn-accent btn-retry", retryLabel);
    button.type = "button";
    button.addEventListener("click", retryFunction);
    box.appendChild(button);
  }
  return box;
}

function showMessage(box, kind, title, message, retryLabel, retryFunction) {
  fillBox(box, [makeFeedback(kind, title, message, retryLabel, retryFunction)]);
}

function showHint(box, text) {
  fillBox(box, [makeEl("p", "hint", text)]);
}
