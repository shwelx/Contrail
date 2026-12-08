// Who is signed in. Set by the auth module, read anywhere.

export let signedIn = false;
export let userEmail = null;
export function setSession(session) {
  signedIn = Boolean(session?.user);
  userEmail = session?.user?.email ?? null;
}
