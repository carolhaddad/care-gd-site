import { V } from "../core.js";
import { PROFILE_CODE } from "../profile-session.js";

V.profile = function profile() {
  return `
    <div class="card">
      <div class="th2">
        <div>
          <h2>Perfil desta apresentação</h2>
          <p class="sub">Use o mesmo código no gêmeo digital para compartilhar os dados.</p>
        </div>
      </div>
      <div class="profile-pairing">
        <div>
          <strong>Identificador do perfil</strong>
          <p>Este código separa todos os tópicos MQTT do CARE: comunicação, crise, rotina, quiz, jogos, histórias e histórico.</p>
        </div>
        <code class="profile-pairing-code" id="profile-pairing-code">${PROFILE_CODE}</code>
        <div class="profile-pairing-actions">
          <button class="btn sm ghost" type="button" data-profile-action="copy">Copiar código</button>
          <button class="btn sm ghost" type="button" data-profile-action="new">Novo perfil</button>
        </div>
        <p class="profile-pairing-status" id="profile-code-status" role="status" aria-live="polite"></p>
      </div>
      <p class="sub">O código serve para separar dados entre apresentações; não é uma senha nem um mecanismo de autenticação.</p>
    </div>
  `;
};
