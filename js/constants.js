/**
 * Constantes, listas fechadas, alíquotas padrão e parâmetros legais (EC 141/2026 e Lei 6.019/74).
 * Módulo puro (sem dependência de DOM) para execução tanto no browser quanto em Node.js.
 */

export const FATOR_HORAS_PRODUTIVAS = 10 / 12;

export const REGIMES_TRIBUTARIOS = Object.freeze({
  simples_i_ii_iii_v: Object.freeze({
    chave: "simples_i_ii_iii_v",
    rotulo: "Simples Nacional (Anexos I, II, III ou V)",
    incideEncargosPatronais: false,
  }),
  simples_iv: Object.freeze({
    chave: "simples_iv",
    rotulo: "Simples Nacional (Anexo IV)",
    incideEncargosPatronais: true,
  }),
  lucro_presumido_real: Object.freeze({
    chave: "lucro_presumido_real",
    rotulo: "Lucro Presumido / Lucro Real",
    incideEncargosPatronais: true,
  }),
});

export const FASES_ESCALA_5X2 = Object.freeze({
  antiga_44h: Object.freeze({
    chave: "antiga_44h",
    rotulo: "Regra Antiga (até 15/12/2026)",
    jornadaSemanal: 44,
    divisorMensal: 220,
    horasProdutivasMes: 220 * FATOR_HORAS_PRODUTIVAS,
  }),
  transicao_42h: Object.freeze({
    chave: "transicao_42h",
    rotulo: "Transição 5x2 (16/12/2026 a 15/12/2027)",
    jornadaSemanal: 42,
    divisorMensal: 210,
    horasProdutivasMes: 210 * FATOR_HORAS_PRODUTIVAS,
  }),
  definitiva_40h: Object.freeze({
    chave: "definitiva_40h",
    rotulo: "Definitiva 5x2 (a partir de 16/12/2027)",
    jornadaSemanal: 40,
    divisorMensal: 200,
    horasProdutivasMes: 200 * FATOR_HORAS_PRODUTIVAS,
  }),
});

export const MODEL_LABELS = Object.freeze({
  clt: "CLT",
  temporario: "Temporário",
  pj: "PJ",
});

export const PARAMETROS_LEGAIS = Object.freeze({
  aliquotaFgts: 0.08,
  aliquotaInssPatronal: 0.20,
  aliquotaMultaFgts: 0.40,
  tetoDescontoVt: 0.06,
  diasAvisoPrevioBase: 30,
  diasAvisoPrevioPorAno: 3, // Lei 12.506/11
  limiteMesesTemporario: 9, // 270 dias (180 + 90 dias, Lei 6.019/74)
  quarentenaDiasTemporario: 90,
  quarentenaMesesExFuncionarioPj: 18, // Art. 5º-C / 5º-D da Lei 6.019/74
  mesesCurvaGrafico: 24,
  mesesMaxBreakEven: 36,
});

export const INPUT_LIMITS = Object.freeze({
  prazoMeses: Object.freeze({ min: 1, max: 36 }),
  salarioBaseClt: Object.freeze({ min: 1 }),
  ratFapPercent: Object.freeze({ min: 0.5, max: 6.0 }),
  terceirosPercent: Object.freeze({ min: 0.0, max: 10.0 }),
  valeTransporteMensal: Object.freeze({ min: 0 }),
  valeRefeicaoMensal: Object.freeze({ min: 0 }),
  planoSaudeMensal: Object.freeze({ min: 0 }),
  valorNotaPj: Object.freeze({ min: 0 }),
  taxaAgenciaTempPercent: Object.freeze({ min: 0, max: 50 }),
});

export const DEFAULT_INPUT = Object.freeze({
  regimeTributario: "lucro_presumido_real",
  faseEscala: "antiga_44h",
  prazoMeses: 6,
  salarioBaseClt: 4000,
  ratFapPercent: 2.0,
  terceirosPercent: 5.8,
  incluirProvisaoRescisao: true,
  valeTransporteMensal: 250,
  valeRefeicaoMensal: 600,
  planoSaudeMensal: 400,
  valorNotaPj: 6000,
  taxaAgenciaTempPercent: 20,
  checklistPj: Object.freeze({
    subordinacao: false,
    habitualidadeHorarioFixo: false,
    pessoalidade: false,
    exclusividade: false,
    exFuncionarioMenos18Meses: false,
  }),
});
