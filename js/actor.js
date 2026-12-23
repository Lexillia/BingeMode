function openActor(person, opener) {
  currentPerson = person;
  dialogOpener = opener || document.activeElement;
  goingToShow = false;

  const facts = [];
  if (person.country && person.country.name) {
    facts.push(person.country.name);
  }
  if (person.birthday) {
    facts.push("Born " + formatDate(person.birthday));
  }
  if (person.deathday) {
    facts.push("Died " + formatDate(person.deathday));
  }
  let factsText = "No biographical details listed.";
  if (facts.length > 0) {
    factsText = facts.join(" · ");
  }

  let image = null;
  if (person.image) {
    image = person.image.medium;
  }
  const textBox = makeEl("div");
  const name = makeEl("h2", "", person.name);
  name.id = "actor-name";
  textBox.appendChild(name);
  textBox.appendChild(makeEl("p", "actor-facts", factsText));
  fillBox(byId("actor-profile"), [makePersonPoster(image, person.name), textBox]);

  byId("credit-sort").value = "newest";
  const dialog = byId("actor-dialog");
  if (!dialog.open) {
    dialog.showModal();
  }
  loadCredits(person);
}

// The actor's other TV shows 
async function loadCredits(person) {
  personCount++;
  const myNumber = personCount;
  credits = [];
  creditsShown = CREDITS_PAGE;
  byId("credits-more").hidden = true;

  fillBox(byId("credits-grid"), makeSkeletons(6, "poster"));
  showMessage(byId("credits-feedback"), "loading", "Loading TV credits…");

  try {
    const items = await getCastCredits(person.id);
    if (myNumber !== personCount) {
      return;
    }
    credits = dedupeCredits(items);
    if (credits.length === 0) {
      byId("credits-grid").innerHTML = "";
      showMessage(byId("credits-feedback"), "empty", "No TV credits found.", "TVmaze has no acting credits listed for " + person.name + ".");
      return;
    }
    renderCredits(-1);
  } catch (error) {
    if (myNumber !== personCount) {
      return;
    }
    byId("credits-grid").innerHTML = "";
    showMessage(byId("credits-feedback"), "error", "Unable to load credits.", error.message, "Try again", function () {
      loadCredits(person);
    });
  }
}

function renderCredits(focusIndex) {
  const sorted = sortCredits(credits, byId("credit-sort").value);
  const shown = Math.min(creditsShown, sorted.length);
  const remaining = sorted.length - shown;

  const cards = [];
  for (let i = 0; i < shown; i++) {
    cards.push(makeCreditCard(sorted[i], onCreditSelected));
  }
  fillBox(byId("credits-grid"), cards);
  showHint(byId("credits-feedback"), "Showing " + shown + " of " + plural(sorted.length, "show") + " for " + currentPerson.name + ".");

  byId("credits-more").hidden = remaining <= 0;
  if (remaining > 0) {
    byId("credits-more-btn").textContent = "Show more (" + remaining + " remaining)";
  }
  if (focusIndex >= 0) {
    const buttons = byId("credits-grid").querySelectorAll(".media-card");
    if (buttons[focusIndex]) {
      buttons[focusIndex].focus();
    }
  }
}

function showMoreCredits() {
  const alreadyShown = Math.min(creditsShown, credits.length);
  creditsShown = creditsShown + CREDITS_PAGE;
  renderCredits(alreadyShown);
  announce("Showing " + Math.min(creditsShown, credits.length) + " of " + plural(credits.length, "credit") + ".");
}

function onCreditSelected(show) {
  goingToShow = true;
  byId("actor-dialog").close();
  openShow(show, null);
}

function onDialogClosed() {
  personCount++; 
  if (!goingToShow && dialogOpener && document.contains(dialogOpener)) {
    dialogOpener.focus();
  }
  goingToShow = false;
}