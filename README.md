# Lunari Mail — Sistema Propio de Mails Temporales (`@lunarihcf.cc`)

Sistema privado de correos temporales con dominio propio **`lunarihcf.cc`**:

- **Backend (USD 0/mes):** Cloudflare Workers + Cloudflare Email Routing (Catch-All) + Cloudflare D1 (SQLite) + limpieza automática por Cron.
- **Frontend (USD 0/mes):** Web estática lista para **GitHub Pages** en la carpeta `docs/`.

---

## Características

- Recibe correos en **cualquier casilla inventada** (`*@lunarihcf.cc`) sin crearla antes.
- Generador de direcciones aleatorias + casillas personalizadas + vista **Todas las casillas (Catch-All)**.
- **Detección automática de códigos OTP / verificación** con copiado en 1 clic.
- Vista **HTML aislada en sandbox** (bloquea scripts maliciosos) y vista **Texto plano**.
- **Protección con contraseña maestra** (`ACCESS_PASSWORD` como secreto de Cloudflare).
- Limpieza automática cada 6 horas (retención por defecto: 7 días, configurable en `backend/wrangler.toml`).

---

## 1. Desplegar el Backend en Cloudflare

Abrí una terminal dentro de `backend/`:

```powershell
cd backend
npm install
```

### 1.1 Iniciar sesión en Cloudflare
```powershell
npx wrangler login
```

### 1.2 Crear la base de datos D1
```powershell
npx wrangler d1 create lunari_temp_mail_db
```
Copiá el **`database_id`** que devuelve el comando y pegalo en `backend/wrangler.toml` reemplazando `REPLACE_WITH_YOUR_D1_DATABASE_ID`.

### 1.3 Crear las tablas en D1 (remoto)
```powershell
npm run db:init:remote
```

### 1.4 Configurar tu contraseña maestra privada (recomendado)
```powershell
npx wrangler secret put ACCESS_PASSWORD
```
Escribí la contraseña que vas a usar para entrar a la página web.

### 1.5 Desplegar el Worker
```powershell
npm run deploy
```
Guardá la URL que te devuelve Cloudflare (ej. `https://lunari-temp-mail-api.<tu-subdominio>.workers.dev`).

---

## 2. Conectar `lunarihcf.cc` en Cloudflare Email Routing

1. Entrá al panel de Cloudflare → seleccioná el dominio **`lunarihcf.cc`**.
2. En el menú izquierdo entrá a **Email → Email Routing**.
3. Si todavía no lo activaste, hacé clic en **Get started / Enable Email Routing** y aceptá que Cloudflare agregue los registros DNS (MX y SPF) automáticamente.
4. Entrá a la pestaña **Routing rules** (*Reglas de enrutamiento*).
5. En la sección **Catch-all address**:
   - Activá el interruptor en **Active**.
   - Hacé clic en **Edit**:
     - **Action:** `Send to a Worker`
     - **Destination:** `lunari-temp-mail-api`
   - Guardá los cambios.

Listo: desde ese momento, **cualquier correo enviado a `lo-que-sea@lunarihcf.cc`** cae directo en tu Worker y se guarda en D1.

---

## 3. Publicar el Frontend en GitHub Pages

1. Editá `docs/config.js` y pegá la URL de tu Worker en `API_BASE_URL`:
   ```js
   window.LUNARI_MAIL_CONFIG = {
     API_BASE_URL: 'https://lunari-temp-mail-api.<tu-subdominio>.workers.dev',
     DEFAULT_DOMAIN: 'lunarihcf.cc',
     POLL_INTERVAL_MS: 5000,
   };
   ```
2. Subí este proyecto a un repositorio en GitHub:
   ```powershell
   git init
   git add .
   git commit -m "Lunari Temp Mail initial release"
   git branch -M main
   git remote add origin https://github.com/<TU-USUARIO>/<TU-REPO>.git
   git push -u origin main
   ```
3. En GitHub, entrá al repositorio → **Settings → Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` — carpeta **`/docs`** → **Save**.
4. En ~30 segundos tu web queda publicada en `https://<TU-USUARIO>.github.io/<TU-REPO>/`.
5. *(Opcional recomendado)* Volvé a `backend/wrangler.toml`, cambiá `ALLOWED_ORIGINS = "https://<TU-USUARIO>.github.io"` y corré `npm run deploy` para restringir CORS solo a tu frontend.
