import { supabase } from "../core/supabase.js";
import { $, esc, toast } from "../core/dom.js";
import { emit } from "../core/bus.js";
import { signedIn, userEmail, setSession } from "../core/session.js";
import { showTab } from "./panel.js";
import { setWatchRules, rulesChanged } from "../features/watchlist/rules.js";
import { renderWatchForm, loadWatchlist } from "../features/watchlist/ui.js";

function renderFoot() {
  const foot = $("foot");
  if (signedIn) {
    foot.innerHTML = `<span class="who" title="${esc(userEmail)}">Signed in as ${esc(userEmail)}</span>
                      <button class="btn link" id="sign-out">Sign out</button>`;
    $("sign-out").onclick = async () => { await supabase.auth.signOut(); toast("Signed out"); };
  } else {
    foot.innerHTML = `<span>Not signed in</span><button class="btn link" id="foot-signin">Sign in</button>`;
    $("foot-signin").onclick = () => { showTab("watch"); $("email")?.focus(); };
  }
}

const MAIL_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>`;
const STAR_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;
const ARROW_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

function renderSignIn(prefill = "") {
  $("panel-watch").innerHTML = `<div class="signin fade-in">
    <span class="signin-ico">${STAR_ICON}</span>
    <h3>Keep a watchlist</h3>
    <p>Save airlines, planes or countries.</p>
    <form id="signin-form" class="pill" novalidate>
      <label class="sr-only" for="email">Your email</label>
      <input id="email" type="email" required autocomplete="email" placeholder="you@example.com" value="${esc(prefill)}" />
      <button id="sign-in" type="submit" aria-label="Send sign-in link">${ARROW_ICON}</button>
    </form>
    <p class="hint" id="signin-hint">We'll email you a link. No password.</p>
  </div>`;
  const input = $("email"), btn = $("sign-in"), hint = $("signin-hint");
  const sync = () => btn.classList.toggle("ready", input.validity.valid && input.value.trim() !== "");
  input.oninput = () => { sync(); hint.classList.remove("bad"); hint.textContent = "We'll email you a link. No password."; };
  sync();
  $("signin-form").onsubmit = async (e) => {
    e.preventDefault();
    const email = input.value.trim();
    if (!email || !input.validity.valid) {
      hint.textContent = "That doesn't look like an email address.";
      hint.classList.add("bad");
      input.focus();
      return;
    }
    btn.disabled = true; btn.innerHTML = `<span class="spinner" aria-hidden="true"></span>`;
    const { error } = await supabase.auth.signInWithOtp({
      email, options: { emailRedirectTo: location.origin + location.pathname },
    });
    if (error) {
      btn.disabled = false; btn.innerHTML = ARROW_ICON;
      hint.textContent = error.message; hint.classList.add("bad");
      return;
    }
    $("panel-watch").innerHTML = `<div class="signin fade-in">
      <span class="signin-ico">${MAIL_ICON}</span>
      <h3>Check your inbox</h3>
      <p>We sent a link to <b>${esc(email)}</b>. Open it on this device and you'll be signed in.</p>
      <button class="btn link" id="signin-again">Use a different email</button>
    </div>`;
    $("signin-again").onclick = () => renderSignIn(email);
  };
}

async function onSession(session) {
  setSession(session);
  renderFoot();
  if (signedIn) {
    renderWatchForm();
    await loadWatchlist();
  } else {
    setWatchRules([]);
    rulesChanged();
    renderSignIn();
    emit("changed");
  }
}

supabase.auth.onAuthStateChange((_event, session) => {
  // calling supabase from inside this callback can deadlock, so defer it
  setTimeout(() => onSession(session), 0);
});

// finish signing in from an email link, if this page was opened by one
const callback = sessionStorage.getItem("contrail-auth-callback");
if (callback) {
  sessionStorage.removeItem("contrail-auth-callback");
  const p = new URLSearchParams(callback);
  if (p.get("error_description")) toast(`Sign-in failed: ${p.get("error_description")}`, "error");
  else if (p.get("access_token") && p.get("refresh_token")) {
    supabase.auth.setSession({ access_token: p.get("access_token"), refresh_token: p.get("refresh_token") })
      .then(({ error }) => { if (error) toast(`Sign-in failed: ${error.message}`, "error"); });
  }
}
