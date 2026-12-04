// Sends the browser to another website (Paystack's payment page).
// Kept in its own tiny file so tests can replace it.
export const redirectExternal = (url) => { window.location.assign(url); };
