import { PROFILE_CODE } from './profile-session.js';

export const CONFIG = {
  BROKER_URL: 'wss://broker.hivemq.com:8884/mqtt',
  TOPICS: {
    PALAVRAS: 'CAREGS/comunicacao/palavras',
    CONFIG_PALAVRAS: 'CAREGS/comunicacao/config',
    IMAGENS_COMUNICACAO: 'CAREGS/comunicacao/imagens',
    ALERTA: 'CAREGS/comunicacao/alerta',
    CRISE: 'CAREGS/crise',
    HISTORICO: 'CAREGS/historico',
    TAREFAS: 'CAREGS/rotina/tarefas',
    CHECK: 'CAREGS/rotina/check',
    CONFIG_PERGUNTAS: 'CAREGS/jogo/perguntas/config',
    PERGUNTAS: 'CAREGS/jogo/perguntas',
    HISTORIAS_NODOS: 'CAREGS/historias/config',
    HISTORIAS_CAPA: 'CAREGS/historias/capa',
    HISTORIAS_NOME: 'CAREGS/historias/nome',
    HISTORIAS_CONFIGURAR: 'CAREGS/historias/configurar',
    HISTORIA_NO_ATUAL: 'CAREGS/historias/no_atual',
    FASE1: 'CAREGS/jogo/fase1',
    FASE2_N1: 'CAREGS/jogo/fase2/nivel1',
    FASE2_N2: 'CAREGS/jogo/fase2/nivel2',
    FASE2_N3: 'CAREGS/jogo/fase2/nivel3',
    FASE3: 'CAREGS/jogo/fase3',
    VITORIA: 'CAREGS/jogo/vitoria'
  }
};

for (const topic of Object.keys(CONFIG.TOPICS)) {
  const topicPath = CONFIG.TOPICS[topic];
  if (!topicPath.startsWith('CAREGS/')) {
    throw new Error(`Tópico MQTT sem raiz CAREGS: ${topicPath}`);
  }
  CONFIG.TOPICS[topic] = `CAREGS/${PROFILE_CODE}/${topicPath.slice('CAREGS/'.length)}`;
}

export const NOMES_MODOS = [
  'Crise', 'Comunicação', 'Arte', 'Jogo', 'Rotina', 'História', 'Histórico'
];