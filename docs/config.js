/**
 * Configuración del frontend para GitHub Pages.
 *
 * Una vez que despliegues tu Worker en Cloudflare (`npx wrangler deploy`),
 * pegá acá la URL de tu Worker (sin barra al final), por ejemplo:
 *   API_BASE_URL: 'https://lunari-temp-mail-api.tu-subdominio.workers.dev'
 *
 * También podés configurarla o cambiarla directo desde el ícono ⚙️ en la web
 * (se guarda en el navegador en localStorage).
 */
window.LUNARI_MAIL_CONFIG = {
  API_BASE_URL: 'https://lunari-temp-mail-api.sadepvp2.workers.dev',
  DEFAULT_DOMAIN: 'lunarihcf.cc',
  POLL_INTERVAL_MS: 5000,
};
