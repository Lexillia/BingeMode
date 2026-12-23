const TVMAZE_URL = "https://api.tvmaze.com";

async function getJSON(path, params) {
  let url = TVMAZE_URL + path;
  if (params) {
    url = url + "?" + params.toString();
  }

  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error("We could not reach TVmaze. Check your internet connection and try again.");
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("TVmaze is receiving too many requests right now. Wait a moment and try again.");
    }
    if (response.status === 404) {
      throw new Error("TVmaze could not find that item.");
    }
    throw new Error("TVmaze responded with an error (HTTP " + response.status + "). Please try again.");
  }

  try {
    return await response.json();
  } catch (error) {
    throw new Error("TVmaze sent a response we could not read. Please try again.");
  }
}

async function searchShows(query) {
  const params = new URLSearchParams();
  params.append("q", query);
  const data = await getJSON("/search/shows", params);

  const shows = [];
  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      if (data[i] && data[i].show) {
        shows.push(data[i].show);
      }
    }
  }
  return shows;
}

async function searchPeople(query) {
  const params = new URLSearchParams();
  params.append("q", query);
  const data = await getJSON("/search/people", params);

  const people = [];
  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      if (data[i] && data[i].person) {
        people.push(data[i].person);
      }
    }
  }
  return people;
}

async function getShow(id) {
  return await getJSON("/shows/" + id);
}

async function getEpisodes(showId) {
  const data = await getJSON("/shows/" + showId + "/episodes");
  if (Array.isArray(data)) {
    return data;
  }
  return [];
}

async function getCast(showId) {
  const data = await getJSON("/shows/" + showId + "/cast");
  if (Array.isArray(data)) {
    return data;
  }
  return [];
}

async function getCastCredits(personId) {
  const params = new URLSearchParams();
  params.append("embed[]", "show");
  params.append("embed[]", "character");
  const data = await getJSON("/people/" + personId + "/castcredits", params);
  if (Array.isArray(data)) {
    return data;
  }
  return [];
}
