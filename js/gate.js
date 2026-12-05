// Écran du mot de passe (version en ligne uniquement, copié dans dist/js/gate.js par tools/build.js).
// Déchiffre le contenu (window.__SEALED) avec le mot de passe, puis lance le calendrier.
// Le mot de passe est retenu sur l'appareil : il n'est demandé qu'une fois.
(function () {
  'use strict';

  const S = window.__SEALED;
  const KEY = 'calendrier-clara-cle';
  const normalize = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function unseal(password) {
    const base = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(normalize(password)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64(S.salt), iterations: S.iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(S.iv) }, key, b64(S.data));
    return new TextDecoder().decode(plain);
  }

  const gate = document.createElement('div');
  gate.className = 'gate';
  gate.innerHTML = `
    <form class="gate-card gate-form" autocomplete="off">
      <div class="gate-gift" aria-hidden="true">🎁</div>
      <h1 class="gate-title">Calendrier de l'Avent</h1>
      <p class="gate-text">Ce calendrier est réservé à une seule personne.<br>Entre le mot de passe pour l'ouvrir.</p>
      <input class="gate-input" type="password" aria-label="Mot de passe"
             autocapitalize="none" autocorrect="off" spellcheck="false">
      <button class="btn" type="submit">Ouvrir</button>
      <p class="gate-error" aria-live="polite"></p>
    </form>`;
  document.body.appendChild(gate);
  const form = gate.querySelector('form');
  const input = gate.querySelector('input');
  const btn = gate.querySelector('button');
  const error = gate.querySelector('.gate-error');

  async function attempt(password, remember) {
    let code;
    try { code = await unseal(password); } catch (e) { return false; }
    if (remember) { try { localStorage.setItem(KEY, password); } catch (e) { /* tant pis */ } }
    gate.hidden = true;
    const s = document.createElement('script');
    s.textContent = code;
    document.body.appendChild(s);
    return true;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!input.value.trim()) return;
    btn.disabled = true;
    btn.textContent = 'Vérification…';
    const ok = await attempt(input.value, true);
    if (!ok) {
      form.classList.remove('is-wrong');
      void form.offsetWidth;
      form.classList.add('is-wrong');
      error.textContent = "Ce n'est pas le bon mot de passe 🙈";
      btn.disabled = false;
      btn.textContent = 'Ouvrir';
      input.select();
    }
  });

  (async () => {
    if (!window.crypto || !crypto.subtle) {
      error.textContent = 'Ouvre ce lien dans Safari ou Chrome 🙏';
      btn.disabled = true;
      return;
    }
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* pas de stockage */ }
    if (saved && await attempt(saved, false)) return;
    input.focus();
  })();
})();
