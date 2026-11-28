import { client, obterStatusConexao, registrarHandler } from '../mqtt-service.js';
import { CONFIG } from '../config.js';
import { ic } from '../core.js';

const configBotoes = new Map();
const imagensBotoes = new Map();
const edicoesBotoes = new Map();
const enviosPendentes = new Set();
const coresBotoes = [
  ['#f44336', '#fff'],
  ['#e5a100', '#222'],
  ['#2e7d32', '#fff'],
  ['#2196f3', '#fff'],
  ['#00bcd4', '#222'],
  ['#a78bfa', '#fff'],
  ['#fff', '#222']
];
let alertTimeout;
const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_LENGTH = 128 * 1024;

function validarImagemBotao(imagem) {
  return typeof imagem === 'string' && imagem.length <= MAX_IMAGE_DATA_URL_LENGTH &&
    (!imagem || /^data:image\/jpeg;base64,[A-Za-z0-9+/]*={0,2}$/i.test(imagem));
}

function prepararImagemBotao(arquivo) {
  if (!['image/png', 'image/jpeg'].includes(arquivo.type)) {
    return Promise.reject(new Error('Escolha uma imagem PNG ou JPG.'));
  }
  if (arquivo.size > MAX_IMAGE_FILE_SIZE) {
    return Promise.reject(new Error('A imagem deve ter até 5 MB.'));
  }

  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      if (typeof leitor.result !== 'string') {
        reject(new Error('Não foi possível ler a imagem selecionada.'));
        return;
      }

      const imagem = new Image();
      imagem.onload = () => {
        const escala = Math.min(1, 128 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
        canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
        const contexto = canvas.getContext('2d');
        if (!contexto) {
          reject(new Error('Não foi possível preparar a imagem.'));
          return;
        }

        contexto.fillStyle = '#fff';
        contexto.fillRect(0, 0, canvas.width, canvas.height);
        contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
        const resultado = canvas.toDataURL('image/jpeg', 0.78);
        if (!validarImagemBotao(resultado)) {
          reject(new Error('A imagem compactada excedeu o limite permitido.'));
          return;
        }
        resolve(resultado);
      };
      imagem.onerror = () => reject(new Error('Não foi possível decodificar a imagem.'));
      imagem.src = leitor.result;
    };
    leitor.onerror = () => reject(leitor.error || new Error('Falha ao ler a imagem.'));
    leitor.readAsDataURL(arquivo);
  });
}

const alertDialog = document.getElementById('alert-dialog');
const alertCloseButton = document.getElementById('alert-close');
const alertTitle = document.getElementById('alert-title');
const alertDescription = document.getElementById('alert-description');
const alertButtonLabel = document.getElementById('alert-button-label');
const alertButtonValue = document.getElementById('alert-btn');
const alertWord = document.getElementById('alert-word');

function fecharAlerta() {
  clearTimeout(alertTimeout);
  if (alertDialog?.open) alertDialog.close();
}

function mostrarAlerta({
  titulo,
  descricao,
  prefixo,
  valor,
  sufixo,
  palavra,
  exibirRotulo = true
}) {
  if (alertTitle) alertTitle.textContent = titulo;
  if (alertDescription) alertDescription.textContent = descricao;
  if (alertButtonLabel) alertButtonLabel.hidden = !exibirRotulo;
  if (exibirRotulo && alertButtonLabel && alertButtonValue) {
    alertButtonValue.textContent = String(valor);
    alertButtonLabel.replaceChildren(
      document.createTextNode(prefixo),
      alertButtonValue,
      document.createTextNode(sufixo)
    );
  }
  if (alertWord) alertWord.textContent = palavra;

  if (alertDialog) {
    if (!alertDialog.open) alertDialog.showModal();
    clearTimeout(alertTimeout);
    alertTimeout = setTimeout(fecharAlerta, 6000);
  }
}

alertCloseButton?.addEventListener('click', fecharAlerta);
alertDialog?.addEventListener('close', () => clearTimeout(alertTimeout));

// Receptor do Alerta da FPGA
registrarHandler(CONFIG.TOPICS.ALERTA, (data) => {
  if (!data || !Number.isInteger(data.botao) || data.botao < 0 || data.botao > 6 ||
      typeof data.palavra !== 'string' || !data.palavra) {
    console.error('❌ Alerta inválido recebido:', data);
    return;
  }

  mostrarAlerta({
    titulo: 'Pedido de ajuda',
    descricao: 'Um botão de emergência foi acionado.',
    prefixo: 'Botão ',
    valor: data.botao,
    sufixo: ' acionado',
    palavra: data.palavra
  });
});

registrarHandler(CONFIG.TOPICS.CRISE, (data) => {
  if (!data || data.crise !== true) {
    console.error('❌ Alerta de crise inválido recebido:', data);
    return;
  }

  mostrarAlerta({
    titulo: 'Crise detectada',
    descricao: 'A FPGA sinalizou uma crise.',
    prefixo: '',
    valor: '',
    sufixo: '',
    palavra: 'CRISE',
    exibirRotulo: false
  });
});

function renderizarBotoes() {
  const body = document.getElementById('button-config');
  if (!body) return;

  body.replaceChildren();
  for (let btn = 0; btn < 7; btn++) {
    const config = configBotoes.get(btn);
    const imagem = config?.imagem || imagensBotoes.get(btn) || '';
    const row = body.insertRow();
    const numberCell = row.insertCell();
    if (imagem && !edicoesBotoes.has(btn)) {
      const buttonImage = document.createElement('img');
      buttonImage.className = 'button-number-image';
      buttonImage.src = imagem;
      buttonImage.alt = `Imagem do botão ${btn}`;
      numberCell.appendChild(buttonImage);
    } else {
      const ball = document.createElement('span');
      ball.className = 'ball';
      ball.style.cssText = `width:34px;height:34px;margin:0;font-size:.9rem;background:${coresBotoes[btn][0]};color:${coresBotoes[btn][1]}`;
      if (btn === 6) ball.style.border = '2px solid var(--ln)';
      ball.textContent = String(btn);
      numberCell.appendChild(ball);
    }

    const palavraCell = row.insertCell();
    const emergenciaCell = row.insertCell();
    const actionCell = row.insertCell();

    if (edicoesBotoes.has(btn)) {
      const formId = `button-edit-${btn}`;
      const edited = edicoesBotoes.get(btn);
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'task-name-input';
      input.maxLength = 16;
      input.required = true;
      input.setAttribute('form', formId);
      input.setAttribute('aria-label', `Palavra do botão ${btn}`);
      input.value = edited.palavra;
      palavraCell.appendChild(input);

      const imageEditor = document.createElement('div');
      imageEditor.className = 'button-image-editor';

      const imageControls = document.createElement('div');
      imageControls.className = 'button-image-controls';
      const imageInput = document.createElement('input');
      imageInput.type = 'file';
      imageInput.accept = 'image/png,image/jpeg';
      imageInput.className = 'button-image-input';
      imageInput.setAttribute('aria-label', `Imagem do botão ${btn}`);
      imageInput.disabled = enviosPendentes.has(btn);
      imageControls.appendChild(imageInput);
      imageInput.addEventListener('change', () => {
        const arquivo = imageInput.files && imageInput.files[0];
        if (!arquivo) return;

        prepararImagemBotao(arquivo).then((imagem) => {
          if (!edicoesBotoes.has(btn)) return;
          edicoesBotoes.set(btn, {
            ...edicoesBotoes.get(btn),
            imagem,
            imagemAlterada: true
          });
          renderizarBotoes();
        }, (erro) => {
          console.error('Erro ao preparar imagem do botão:', erro);
          const logEl = document.getElementById('tx-log');
          if (logEl) logEl.textContent = erro.message;
          imageInput.value = '';
        });
      });

      if (edited.imagem) {
        const removeImageButton = document.createElement('button');
        removeImageButton.type = 'button';
        removeImageButton.className = 'btn sm ghost button-image-remove';
        removeImageButton.textContent = 'Remover';
        removeImageButton.title = 'Remover imagem';
        removeImageButton.setAttribute('aria-label', `Remover imagem do botão ${btn}`);
        removeImageButton.disabled = enviosPendentes.has(btn);
        removeImageButton.addEventListener('click', () => {
          edicoesBotoes.set(btn, {
            ...edicoesBotoes.get(btn),
            imagem: '',
            imagemAlterada: true
          });
          renderizarBotoes();
        });
        imageControls.appendChild(removeImageButton);
      }
      imageEditor.appendChild(imageControls);
      palavraCell.appendChild(imageEditor);

      const checkboxLabel = document.createElement('label');
      checkboxLabel.className = 'checkbox-label';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(edited.emergencia);
      checkbox.setAttribute('form', formId);
      checkbox.setAttribute('aria-label', `Emergência do botão ${btn}`);
      checkboxLabel.append(checkbox, document.createTextNode(' Marcar'));
      emergenciaCell.appendChild(checkboxLabel);

      const form = document.createElement('form');
      form.id = formId;
      form.className = 'task-edit-actions';

      const saveButton = document.createElement('button');
      saveButton.type = 'submit';
      saveButton.className = 'btn sm';
      saveButton.innerHTML = `${ic('check', 15)} ${enviosPendentes.has(btn) ? 'Enviando...' : 'Salvar'}`;
      saveButton.disabled = enviosPendentes.has(btn);
      form.appendChild(saveButton);
      actionCell.appendChild(form);

      input.addEventListener('input', () => {
        edicoesBotoes.set(btn, {
          ...edicoesBotoes.get(btn),
          palavra: input.value
        });
      });
      checkbox.addEventListener('change', () => {
        edicoesBotoes.set(btn, {
          ...edicoesBotoes.get(btn),
          emergencia: checkbox.checked ? 1 : 0
        });
      });

      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'btn sm ghost task-cancel-button';
      cancelButton.textContent = '×';
      cancelButton.setAttribute('aria-label', `Cancelar edição do botão ${btn}`);
      cancelButton.title = 'Cancelar';
      cancelButton.disabled = enviosPendentes.has(btn);
      cancelButton.addEventListener('click', () => {
        if (enviosPendentes.has(btn)) return;
        edicoesBotoes.delete(btn);
        renderizarBotoes();
      });
      form.appendChild(cancelButton);

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        enviarConfiguracao(btn, input.value, checkbox.checked);
      });

      continue;
    }

    palavraCell.textContent = config ? config.palavra || '—' : 'Aguardando backend...';
    emergenciaCell.textContent = config ? (config.emergencia ? 'Sim' : 'Não') : 'Aguardando backend...';
    if (config) {
      const emergencyBadge = document.createElement('span');
      emergencyBadge.className = `pill ${config.emergencia ? 'u' : ''}`;
      emergencyBadge.textContent = config.emergencia ? 'Sim' : 'Não';
      emergenciaCell.replaceChildren(emergencyBadge);
    }

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'btn sm ghost';
    editButton.innerHTML = `${ic('edit', 15)} Editar`;
    editButton.disabled = !config;
    editButton.setAttribute('aria-label', `Editar botão ${btn}`);
    editButton.addEventListener('click', () => {
      if (!config) return;
      edicoesBotoes.set(btn, {
        palavra: config.palavra,
        emergencia: config.emergencia,
        imagem: config.imagem || imagensBotoes.get(btn) || '',
        imagemAlterada: false
      });
      renderizarBotoes();
      body.querySelector(`input[aria-label="Palavra do botão ${btn}"]`)?.focus();
    });
    actionCell.appendChild(editButton);
  }
}

function enviarConfiguracao(btn, palavraOriginal, emergenciaChecked) {
  const palavra = palavraOriginal.trim().toUpperCase();
  const edicao = edicoesBotoes.get(btn);
  const logEl = document.getElementById('tx-log');
  if (!palavra || palavra.length > 16) {
    if (logEl) logEl.textContent = 'A palavra deve ter entre 1 e 16 caracteres.';
    return;
  }
  if (enviosPendentes.has(btn)) return;

  const emergencia = emergenciaChecked ? 1 : 0;
  const imagem = edicao?.imagem || '';
  const imagemAlterada = Boolean(edicao?.imagemAlterada);
  edicoesBotoes.set(btn, { palavra, emergencia, imagem, imagemAlterada });
  enviosPendentes.add(btn);
  renderizarBotoes();

  const finalizarEnvio = () => {
    imagensBotoes.set(btn, imagem);
    configBotoes.set(btn, { palavra, emergencia, imagem });
    edicoesBotoes.delete(btn);
    enviosPendentes.delete(btn);
    renderizarBotoes();

    if (logEl) {
      const mensagem = `Configuração do botão ${btn} publicada no MQTT.`;
      logEl.textContent = mensagem;
      setTimeout(() => {
        if (logEl.textContent === mensagem) logEl.textContent = obterStatusConexao();
      }, 3000);
    }
  };

  client.publish(CONFIG.TOPICS.PALAVRAS, JSON.stringify({ btn, palavra, emergencia }), (err) => {
    if (err) {
      console.error('❌ Erro ao publicar configuração do botão no MQTT:', err);
      enviosPendentes.delete(btn);
      renderizarBotoes();
      if (logEl) logEl.textContent = `Erro ao enviar a configuração do botão ${btn}.`;
      return;
    }

    if (imagemAlterada) {
      const topicoImagem = `${CONFIG.TOPICS.IMAGENS_COMUNICACAO}/${btn}`;
      client.publish(topicoImagem, JSON.stringify({ btn, imagem }), { retain: true }, (imageError) => {
        if (imageError) {
          console.error(`❌ Erro ao sincronizar imagem do botão ${btn} no MQTT:`, imageError);
          enviosPendentes.delete(btn);
          configBotoes.set(btn, {
            ...configBotoes.get(btn),
            palavra,
            emergencia
          });
          edicoesBotoes.set(btn, { palavra, emergencia, imagem, imagemAlterada: true });
          renderizarBotoes();
          if (logEl) logEl.textContent = `Palavra enviada, mas não foi possível sincronizar a imagem do botão ${btn}.`;
          return;
        }

        finalizarEnvio();
      });
      return;
    }

    finalizarEnvio();
  });
}

registrarHandler(CONFIG.TOPICS.CONFIG_PALAVRAS, (data) => {
  if (!data || !Array.isArray(data.botoes) || data.botoes.length !== 7) {
    console.error('❌ Configuração de botões inválida recebida:', data);
    return;
  }

  const novasConfiguracoes = new Map();
  for (const config of data.botoes) {
    if (!config || !Number.isInteger(config.btn) || config.btn < 0 || config.btn > 6 ||
        novasConfiguracoes.has(config.btn) || typeof config.palavra !== 'string' ||
        !Number.isInteger(config.emergencia) || config.emergencia < 0 || config.emergencia > 1 ||
        (Object.prototype.hasOwnProperty.call(config, 'imagem') &&
         !validarImagemBotao(config.imagem))) {
      console.error('❌ Configuração de botão inválida recebida:', config);
      return;
    }
    const imagem = Object.prototype.hasOwnProperty.call(config, 'imagem')
      ? config.imagem
      : imagensBotoes.get(config.btn) || '';
    imagensBotoes.set(config.btn, imagem);
    novasConfiguracoes.set(config.btn, {
      palavra: config.palavra,
      emergencia: config.emergencia,
      imagem
    });
  }

  configBotoes.clear();
  novasConfiguracoes.forEach((config, btn) => configBotoes.set(btn, config));
  renderizarBotoes();

  const logEl = document.getElementById('tx-log');
  if (logEl && (!logEl.textContent || logEl.textContent === 'Aguardando configuração do dispositivo...')) {
    logEl.textContent = obterStatusConexao();
  }
});

for (let btn = 0; btn < 7; btn++) {
  registrarHandler(`${CONFIG.TOPICS.IMAGENS_COMUNICACAO}/${btn}`, (data) => {
    if (!data || data.btn !== btn || !validarImagemBotao(data.imagem)) {
      console.error(`❌ Imagem inválida recebida para o botão ${btn}:`, data);
      return;
    }

    imagensBotoes.set(btn, data.imagem);
    const atual = configBotoes.get(btn);
    if (atual) configBotoes.set(btn, { ...atual, imagem: data.imagem });
    const edicao = edicoesBotoes.get(btn);
    if (edicao && !edicao.imagemAlterada) {
      edicoesBotoes.set(btn, { ...edicao, imagem: data.imagem });
    }
    renderizarBotoes();
  });
}

renderizarBotoes();

const viewEl = document.getElementById('view');
if (viewEl) {
  new MutationObserver(() => {
    if (document.getElementById('button-config')) renderizarBotoes();
  }).observe(viewEl, { childList: true });
}

export { renderizarBotoes };