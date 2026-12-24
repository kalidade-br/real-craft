/**
 * Real 16-profession job system for REAL CRAFT.
 * Includes hiring location, uniform, required vehicle/tool, interactive shift tasks,
 * real payment, XP/level progression, reputation (1–5★), and localStorage persistence.
 */

export type JobId =
  | 'entregador_delivery'
  | 'motoboy'
  | 'motorista_app'
  | 'taxista'
  | 'policial'
  | 'medico'
  | 'enfermeiro'
  | 'jornalista'
  | 'reporter'
  | 'bombeiro'
  | 'mecanico'
  | 'motorista_onibus'
  | 'caminhoneiro'
  | 'funcionario_mercado'
  | 'limpeza_urbana'
  | 'seguranca_particular';

export interface JobDefinition {
  id: JobId;
  title: string;
  category: 'Transporte' | 'Saúde' | 'Segurança' | 'Mídia' | 'Serviços' | 'Comércio';
  emoji: string;
  locationName: string;
  uniformLabel: string;
  uniformHex: string;
  toolOrVehicle: string;
  schedule: string;
  basePayBRL: number;
  taskTemplates: Array<{
    title: string;
    detail: string;
    durationSec: number;
    payBonusBRL: number;
    xpGain: number;
  }>;
}

export interface ActiveShiftTask {
  id: string;
  jobId: JobId;
  title: string;
  detail: string;
  destination: string;
  payBRL: number;
  xpGain: number;
  progressSec: number;
  durationSec: number;
  status: 'in_progress' | 'ready_to_claim';
}

export interface JobCareerStats {
  xp: number;
  level: number;
  reputation: number; // 1.0 - 5.0
  completedTasks: number;
  earnedTotalBRL: number;
}

export interface JobsPersistedState {
  currentJobId: JobId | null;
  careers: Partial<Record<JobId, JobCareerStats>>;
  history: Array<{
    id: string;
    jobTitle: string;
    taskTitle: string;
    payBRL: number;
    atIso: string;
  }>;
}

export const JOB_CATALOG: JobDefinition[] = [
  {
    id: 'entregador_delivery',
    title: 'Entregador de Delivery',
    category: 'Serviços',
    emoji: '🛵',
    locationName: 'Central de Entregas (Rua das Acácias)',
    uniformLabel: 'Jaqueta Térmica Vermelha + Mochila Box',
    uniformHex: '#dc2626',
    toolOrVehicle: 'Bag térmica + Smartphone',
    schedule: '10:00 – 23:00',
    basePayBRL: 45,
    taskTemplates: [
      { title: 'Retirar e entregar pedido #412', detail: 'Retire na lanchonete e entregue na Av. Horizonte Central.', durationSec: 12, payBonusBRL: 15, xpGain: 20 },
      { title: 'Entrega expressa noturna', detail: 'Leve combo lacrado até a Rua das Bromélias.', durationSec: 14, payBonusBRL: 20, xpGain: 24 },
      { title: 'Pedido de farmácia urgente', detail: 'Retire medicamentos e entregue sem atraso.', durationSec: 10, payBonusBRL: 18, xpGain: 22 },
    ],
  },
  {
    id: 'motoboy',
    title: 'Motoboy',
    category: 'Transporte',
    emoji: '🏍️',
    locationName: 'Base Rápida Express',
    uniformLabel: 'Colete Refletivo + Capacete Fechado',
    uniformHex: '#f97316',
    toolOrVehicle: 'Moto urbana + Baú',
    schedule: '07:00 – 21:00',
    basePayBRL: 52,
    taskTemplates: [
      { title: 'Malote bancário urgente', detail: 'Transporte documentos selados até a Delegacia / Centro.', durationSec: 11, payBonusBRL: 22, xpGain: 25 },
      { title: 'Peça de oficina expressa', detail: 'Leve filtro e correia até a Rua das Gaivotas.', durationSec: 13, payBonusBRL: 18, xpGain: 21 },
    ],
  },
  {
    id: 'motorista_app',
    title: 'Motorista de Aplicativo (Uber)',
    category: 'Transporte',
    emoji: '🚘',
    locationName: 'Cadastro Digital (App Móvel)',
    uniformLabel: 'Roupa Casual Limpa',
    uniformHex: '#0f172a',
    toolOrVehicle: 'Sedan / Hatch cadastrado',
    schedule: 'Livre (24h)',
    basePayBRL: 65,
    taskTemplates: [
      { title: 'Corrida: Centro → Hospital', detail: 'Busque o passageiro na Av. do Sol Poente e deixe na recepção.', durationSec: 14, payBonusBRL: 25, xpGain: 26 },
      { title: 'Corrida: Mercado → Residencial', detail: 'Auxilie com compras e siga pela faixa da direita.', durationSec: 15, payBonusBRL: 28, xpGain: 28 },
    ],
  },
  {
    id: 'taxista',
    title: 'Taxista',
    category: 'Transporte',
    emoji: '🚕',
    locationName: 'Ponto de Táxi da Praça',
    uniformLabel: 'Camisa Social Clara',
    uniformHex: '#eab308',
    toolOrVehicle: 'Táxi amarelo com taxímetro',
    schedule: '06:00 – 22:00',
    basePayBRL: 60,
    taskTemplates: [
      { title: 'Passageiro na Av. Horizonte', detail: 'Corrida com taxímetro até a Rua das Laranjeiras.', durationSec: 14, payBonusBRL: 20, xpGain: 22 },
      { title: 'Viagem matinal para a Delegacia', detail: 'Leve cidadão para registrar boletim.', durationSec: 12, payBonusBRL: 22, xpGain: 24 },
    ],
  },
  {
    id: 'policial',
    title: 'Policial',
    category: 'Segurança',
    emoji: '🚓',
    locationName: 'Delegacia do 7º BPM',
    uniformLabel: 'Farda Operacional Azul-Escura + Colete',
    uniformHex: '#1e3a8a',
    toolOrVehicle: 'Viatura PM + Rádio QAP + Algemas',
    schedule: 'Plantão 12x36',
    basePayBRL: 145,
    taskTemplates: [
      { title: 'Ronda preventiva no Centro', detail: 'Patrulhe a Av. Horizonte Central e reporte via rádio.', durationSec: 15, payBonusBRL: 40, xpGain: 38 },
      { title: 'Coletar evidências de inquérito', detail: 'Conferir vestígios e anexar no dossiê policial.', durationSec: 13, payBonusBRL: 55, xpGain: 45 },
      { title: 'Apoio a abordagem veicular', detail: 'Reforçar segurança da guarnição em cruzamento.', durationSec: 14, payBonusBRL: 45, xpGain: 40 },
    ],
  },
  {
    id: 'medico',
    title: 'Médico',
    category: 'Saúde',
    emoji: '🩺',
    locationName: 'Hospital Municipal Nova Serra',
    uniformLabel: 'Jaleco Branco + Estetoscópio',
    uniformHex: '#f8fafc',
    toolOrVehicle: 'Kit clínico + Prontuário digital',
    schedule: 'Plantão 12x36',
    basePayBRL: 210,
    taskTemplates: [
      { title: 'Atender emergência no pronto-socorro', detail: 'Avalie paciente admitido pelo SAMU e atualize prontuário.', durationSec: 15, payBonusBRL: 70, xpGain: 48 },
      { title: 'Alta médica e prescrição', detail: 'Conclua exames e libere paciente estabilizado.', durationSec: 13, payBonusBRL: 50, xpGain: 36 },
    ],
  },
  {
    id: 'enfermeiro',
    title: 'Enfermeiro',
    category: 'Saúde',
    emoji: '🩹',
    locationName: 'Hospital Municipal Nova Serra',
    uniformLabel: 'Uniforme Verde-Água + Crachá',
    uniformHex: '#0d9488',
    toolOrVehicle: 'Maleta de triagem + Soro',
    schedule: 'Plantão 12x36',
    basePayBRL: 130,
    taskTemplates: [
      { title: 'Triagem de chegada SAMU', detail: 'Verifique sinais vitais e encaminhe à sala de observação.', durationSec: 12, payBonusBRL: 35, xpGain: 30 },
      { title: 'Troca de curativo e medicação', detail: 'Acompanhe paciente em recuperação na enfermaria.', durationSec: 11, payBonusBRL: 30, xpGain: 28 },
    ],
  },
  {
    id: 'jornalista',
    title: 'Jornalista',
    category: 'Mídia',
    emoji: '📰',
    locationName: 'Redação Canal 14 MNC',
    uniformLabel: 'Blazer Social + Crachá de Imprensa',
    uniformHex: '#1d4ed8',
    toolOrVehicle: 'Notebook + Banco de Histórico',
    schedule: '09:00 – 19:00',
    basePayBRL: 120,
    taskTemplates: [
      { title: 'Apurar histórico da cidade', detail: 'Cheque fatos confirmados vs desconhecidos antes de publicar.', durationSec: 13, payBonusBRL: 40, xpGain: 32 },
      { title: 'Checar andamento de inquérito', detail: 'Atualize reportagem junto à assessoria da delegacia.', durationSec: 12, payBonusBRL: 35, xpGain: 30 },
    ],
  },
  {
    id: 'reporter',
    title: 'Repórter',
    category: 'Mídia',
    emoji: '🎙️',
    locationName: 'Estúdio MNC Notícias (Canal 14)',
    uniformLabel: 'Terno Grafite + Microfone MNC',
    uniformHex: '#334155',
    toolOrVehicle: 'Microfone + Câmera ENG',
    schedule: 'Turnos rotativos',
    basePayBRL: 135,
    taskTemplates: [
      { title: 'Entrevistar testemunha real', detail: 'Grave depoimento no local sem inventar informações.', durationSec: 14, payBonusBRL: 45, xpGain: 35 },
      { title: 'Entrada ao vivo do local', detail: 'Apresente início, desenvolvimento e encerramento do boletim.', durationSec: 12, payBonusBRL: 38, xpGain: 32 },
    ],
  },
  {
    id: 'bombeiro',
    title: 'Bombeiro',
    category: 'Segurança',
    emoji: '🚒',
    locationName: 'Quartel do Corpo de Bombeiros',
    uniformLabel: 'Uniforme Vermelho de Resgate + Capacete',
    uniformHex: '#b91c1c',
    toolOrVehicle: 'Equipamento de resgate + Extintor',
    schedule: 'Plantão 24x48',
    basePayBRL: 155,
    taskTemplates: [
      { title: 'Vistoria preventiva de hidrantes', detail: 'Teste pressão na Av. do Sol Poente.', durationSec: 13, payBonusBRL: 38, xpGain: 34 },
      { title: 'Resgate em acidente leve', detail: 'Sinalize a pista e apoie equipe do SAMU.', durationSec: 15, payBonusBRL: 50, xpGain: 42 },
    ],
  },
  {
    id: 'mecanico',
    title: 'Mecânico',
    category: 'Serviços',
    emoji: '🔧',
    locationName: 'Oficina AutoCenter Nova Serra',
    uniformLabel: 'Macacão Azul Graxeiro',
    uniformHex: '#2563eb',
    toolOrVehicle: 'Chave de roda + Macaco hidráulico',
    schedule: '08:00 – 18:00',
    basePayBRL: 110,
    taskTemplates: [
      { title: 'Revisão de freios e pneus', detail: 'Atenda veículo parado na oficina.', durationSec: 12, payBonusBRL: 35, xpGain: 28 },
      { title: 'Socorro veicular na via', detail: 'Recupere carro avariado com pisca-alerta ligado.', durationSec: 15, payBonusBRL: 48, xpGain: 36 },
    ],
  },
  {
    id: 'motorista_onibus',
    title: 'Motorista de Ônibus',
    category: 'Transporte',
    emoji: '🚌',
    locationName: 'Terminal Urbano Nova Serra',
    uniformLabel: 'Camisa Azul Claro + Crachá de Linha',
    uniformHex: '#0284c7',
    toolOrVehicle: 'Ônibus urbano (Linha Circular)',
    schedule: '05:30 – 22:00',
    basePayBRL: 95,
    taskTemplates: [
      { title: 'Viagem Linha 01 – Centro/Norte', detail: 'Siga sempre na faixa direita e pare nos pontos.', durationSec: 16, payBonusBRL: 28, xpGain: 28 },
      { title: 'Viagem Linha 02 – Hospital/Sul', detail: 'Transporte passageiros com direção defensiva.', durationSec: 15, payBonusBRL: 25, xpGain: 26 },
    ],
  },
  {
    id: 'caminhoneiro',
    title: 'Caminhoneiro',
    category: 'Transporte',
    emoji: '🚛',
    locationName: 'Pátio Logístico Leste',
    uniformLabel: 'Camisa Xadrez + Botina de Segurança',
    uniformHex: '#7c2d12',
    toolOrVehicle: 'Caminhão baú de carga',
    schedule: '06:00 – 20:00',
    basePayBRL: 165,
    taskTemplates: [
      { title: 'Abastecer supermercado', detail: 'Entregue paletes secos na doca do mercado.', durationSec: 17, payBonusBRL: 55, xpGain: 40 },
      { title: 'Carga hospitalar refrigerada', detail: 'Leve insumos médicos ao Hospital Municipal.', durationSec: 16, payBonusBRL: 65, xpGain: 44 },
    ],
  },
  {
    id: 'funcionario_mercado',
    title: 'Funcionário de Mercado',
    category: 'Comércio',
    emoji: '🛒',
    locationName: 'Supermercado Popular',
    uniformLabel: 'Avental Verde do Mercado',
    uniformHex: '#15803d',
    toolOrVehicle: 'Leitor de estoque + Carrinho',
    schedule: '08:00 – 20:00',
    basePayBRL: 72,
    taskTemplates: [
      { title: 'Repor gôndolas do corredor', detail: 'Organize alimentos e bebidas em falta.', durationSec: 11, payBonusBRL: 18, xpGain: 18 },
      { title: 'Atender turno no caixa', detail: 'Registre compras e confira troco/PIX.', durationSec: 12, payBonusBRL: 22, xpGain: 22 },
    ],
  },
  {
    id: 'limpeza_urbana',
    title: 'Trabalhador de Limpeza Urbana',
    category: 'Serviços',
    emoji: '🧹',
    locationName: 'Galpão de Serviços Urbanos',
    uniformLabel: 'Uniforme Laranja/Verde Refletivo',
    uniformHex: '#84cc16',
    toolOrVehicle: 'Lavadora de pressão + Vassourão',
    schedule: '06:00 – 16:00',
    basePayBRL: 88,
    taskTemplates: [
      { title: 'Higienizar pista após ocorrência', detail: 'Lave manchas e libere o asfalto com segurança.', durationSec: 13, payBonusBRL: 32, xpGain: 28 },
      { title: 'Varrição na Rua das Acácias', detail: 'Recolha detritos e mantenha as calçadas limpas.', durationSec: 12, payBonusBRL: 24, xpGain: 22 },
    ],
  },
  {
    id: 'seguranca_particular',
    title: 'Segurança Particular',
    category: 'Segurança',
    emoji: '🛡️',
    locationName: 'Agência Escudo Patrimonial',
    uniformLabel: 'Terno Preto + Fone Auricular',
    uniformHex: '#18181b',
    toolOrVehicle: 'Rádio comunicador + Lanterna',
    schedule: 'Noturno / Diurno',
    basePayBRL: 115,
    taskTemplates: [
      { title: 'Guarda de entrada do mercado', detail: 'Monitore o fluxo de clientes e previna furtos.', durationSec: 14, payBonusBRL: 30, xpGain: 26 },
      { title: 'Ronda em estacionamento', detail: 'Verifique portas e veículos estacionados.', durationSec: 13, payBonusBRL: 28, xpGain: 25 },
    ],
  },
];

export const JOB_BY_ID: Record<JobId, JobDefinition> = JOB_CATALOG.reduce(
  (acc, j) => {
    acc[j.id] = j;
    return acc;
  },
  {} as Record<JobId, JobDefinition>
);

const JOBS_STORAGE_KEY = 'realcraft_jobs_state_v1';

export function loadJobsState(): JobsPersistedState {
  try {
    const raw = localStorage.getItem(JOBS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as JobsPersistedState;
      if (parsed && typeof parsed === 'object') {
        return {
          currentJobId: parsed.currentJobId ?? null,
          careers: parsed.careers ?? {},
          history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { currentJobId: null, careers: {}, history: [] };
}

export function saveJobsState(state: JobsPersistedState): void {
  try {
    localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getCareerStats(state: JobsPersistedState, jobId: JobId): JobCareerStats {
  return (
    state.careers[jobId] ?? {
      xp: 0,
      level: 1,
      reputation: 3.5,
      completedTasks: 0,
      earnedTotalBRL: 0,
    }
  );
}

const STREETS = [
  'Av. Horizonte Central',
  'Rua das Acácias',
  'Av. do Sol Poente',
  'Rua das Bromélias',
  'Rua das Gaivotas',
  'Rua das Laranjeiras',
];

export function generateShiftTask(jobId: JobId, level: number): ActiveShiftTask {
  const def = JOB_BY_ID[jobId];
  const tpl = def.taskTemplates[Math.floor(Math.random() * def.taskTemplates.length)];
  const dest = STREETS[Math.floor(Math.random() * STREETS.length)];
  const levelBonus = Math.round((level - 1) * 14);
  return {
    id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    jobId,
    title: tpl.title,
    detail: tpl.detail,
    destination: dest,
    payBRL: def.basePayBRL + tpl.payBonusBRL + levelBonus,
    xpGain: tpl.xpGain,
    progressSec: 0,
    durationSec: tpl.durationSec,
    status: 'in_progress',
  };
}
