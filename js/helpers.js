// Find one element by its id (a short name for document.getElementById)
function byId(id) {
  return document.getElementById(id);
}

function makeEl(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined && text !== null) {
    element.textContent = text;
  }
  return element;
}

function fillBox(box, children) {
  box.innerHTML = "";
  for (let i = 0; i < children.length; i++) {
    if (children[i]) {
      box.appendChild(children[i]);
    }
  }
}

// This turns TVmaze descriptions into plain text.
function stripHtml(html) {
  if (!html) {
    return "";
  }
  const withSpaces = String(html).replace(/<\/(p|div|li)>|<br\s*\/?>/gi, " ");
  const doc = new DOMParser().parseFromString(withSpaces, "text/html");
  const unwanted = doc.querySelectorAll("script, style, template, noscript");
  for (let i = 0; i < unwanted.length; i++) {
    unwanted[i].remove();
  }
  return doc.body.textContent.replace(/\s+/g, " ").trim();
}

// Only allow https images 
function imageUrl(url) {
  if (typeof url !== "string") {
    return null;
  }
  const secure = url.replace(/^http:\/\//i, "https://");
  if (secure.indexOf("https://") === 0) {
    return secure;
  }
  return null;
}

// Only allow normal web links from the API.
function safeLink(url) {
  if (typeof url === "string" && /^https?:\/\//i.test(url)) {
    return url;
  }
  return null;
}

// "2008-01-20" to "2008"
function yearOf(isoDate) {
  if (typeof isoDate === "string" && /^\d{4}/.test(isoDate)) {
    return isoDate.slice(0, 4);
  }
  return null;
}

function parseIsoDate(text) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(text || "");
  if (!parts) {
    return null;
  }
  return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
}

// "2008-01-20" to "20 Jan 2008"
function formatDate(value) {
  let date = value;
  if (!(value instanceof Date)) {
    date = parseIsoDate(value);
  }
  if (!date) {
    return "Date unknown";
  }
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function formatLongDate(date) {
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

// plural
function plural(count, word) {
  if (count === 1) {
    return count + " " + word;
  }
  return count + " " + word + "s";
}

// 5 -> "05"
function pad2(number) {
  return String(number).padStart(2, "0");
}

function keepTogether(text) {
  return String(text).replace(/ /g, "\u00a0");
}

function announce(message) {
  const box = byId("announcer");
  box.textContent = "";
  setTimeout(function () {
    box.textContent = message;
  }, 30);
}

function warnIfNotSaved(saved) {
  if (!saved) {
    announce("Your browser blocked saving, so this change will be lost when you close the page.");
  }
}