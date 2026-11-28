const PROFILE_STORAGE_KEY = 'care.presentation.profile';
const PROFILE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PROFILE_CODE_PATTERN = /^CARE-[A-HJ-NP-Z2-9]{8}$/;

function createProfileCode() {
  const values = new Uint8Array(8);
  crypto.getRandomValues(values);
  const suffix = Array.from(values, (value) => PROFILE_ALPHABET[value % PROFILE_ALPHABET.length]).join('');
  return `CARE-${suffix}`;
}

function loadProfileCode() {
  const savedCode = localStorage.getItem(PROFILE_STORAGE_KEY);
  if (PROFILE_CODE_PATTERN.test(savedCode || '')) return savedCode;

  const code = createProfileCode();
  localStorage.setItem(PROFILE_STORAGE_KEY, code);
  return code;
}

export const PROFILE_CODE = loadProfileCode();

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-profile-action]');
  if (!button) return;

  const status = document.getElementById('profile-code-status');
  if (button.dataset.profileAction === 'copy') {
    try {
      await navigator.clipboard.writeText(PROFILE_CODE);
      if (status) status.textContent = 'Código copiado. Cole-o no gêmeo digital.';
    } catch (error) {
      console.error('Não foi possível copiar o código do perfil:', error);
      if (status) status.textContent = 'Não foi possível copiar automaticamente; selecione o código para copiá-lo.';
    }
    return;
  }

  if (button.dataset.profileAction === 'new' &&
      window.confirm('Gerar um perfil novo? Todos os dados MQTT ficarão separados neste perfil.')) {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, createProfileCode());
      window.location.reload();
    } catch (error) {
      console.error('Não foi possível criar um perfil novo:', error);
      if (status) status.textContent = 'Não foi possível criar um perfil novo.';
    }
  }
});
