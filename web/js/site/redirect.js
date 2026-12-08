// Old shared links pointed the map at "/#zoom/lat/lon", and sign-in links can come
// back with "#access_token=…". Both belong to the map, so send them on before the
// home page draws. Runs as a plain script in <head>, so there's no flash.
(function () {
  const h = location.hash;
  if (/^#\d/.test(h) || /access_token|error_description/.test(h)) {
    location.replace("app.html" + location.search + h);
  }
})();
