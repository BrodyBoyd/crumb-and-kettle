/* Where the account server lives. After creating it on Render, make sure the second address matches. */
window.CB = window.CB || {};
window.CB.API_URL = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname)
  ? 'http://localhost:8787'
  : 'https://crumb-and-kettle-api.onrender.com';
