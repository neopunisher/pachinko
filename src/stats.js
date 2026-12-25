// Play counts for the site the game is hosted on (carterlitics: /_c/c.js). Without that script the calls only queue
// in memory, and nothing is sent. Names and numbers only, never anything a player typed.
export function stat(name, props) {
  try {
    window.cl ||= function () { (window.cl.q = window.cl.q || []).push(arguments); };
    window.cl('track', name, props);
  } catch { /* counting must never break the game */ }
}
