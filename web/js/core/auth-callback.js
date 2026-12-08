// Sign-in links come back as app.html#access_token=…&refresh_token=…, but the map
// keeps its own #zoom/lat/lon in the same spot and overwrites it as soon as it
// starts. This runs first, as a plain script in <head>: it moves the tokens to
// sessionStorage and clears them from the address bar. ui/auth.js picks them up.
(function () {
  const h = location.hash;
  if (/access_token|error_description/.test(h)) {
    sessionStorage.setItem("contrail-auth-callback", h.slice(1));
    history.replaceState(null, "", location.pathname + location.search);
  }
})();
