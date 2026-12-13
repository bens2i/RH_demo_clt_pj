/**
 * Constantes, listas fechadas, alíquotas padrão e parâmetros legais (EC 141/2026).
 * Módulo puro sem dependências de DOM.
 */

export const FATOR_HORAS_PRODUTIVAS = 10 / 12;

export const REGIMES_TRIBUTARIOS = Object.freeze({
  simples_i_ii_iii_v: Object.freeze({
    chave: "simples_i_ii_iii_v",
    rotulo: "Simples Nacional (Anexos I, II, III e V)",
    inssPatronalPercent: 0,
    isentoPatronal: true,
  }),
  simples_iv: Object.freeze({
    chave: "simples_iv",
    rotulo: "Simples Nacional (Anexo IV)",
    inssPatronalPercent: 20,
    isentoPatronal: false,
  }),
  lucro_presumido_real: Object.freeze({
    chave: "lucro_presumido_real",
    rotulo: "Lucro Presumido / Lucro Real",
    inssPatronalPercent: 20,
    isentoPatronal: false,
  }),
});

export const FASES_ESCALA = Object.freeze({
  antiga_44h: Object.freeze({
    chave: "antiga_44h",
    rotulo: "Regra Antiga (até 15/12/2026)",
    jornadaSemanal: 44,
    divisorMensal: 220,
    horasProdutivasMensais: 220 * FATOR_HORAS_PRODUTIVAS,
  }),
  transicao_42h: Object.freeze({
    chave: "transicao_42h",
    rotulo: "Transição 5x2 (16/12/2026 a 15/12/2027)",
    jornadaSemanal: 42,
    divisorMensal: 210,
    horasProdutivasMensais: 210 * FATOR_HORAS_PRODUTIVAS,
  }),
  definitiva_40h: Object.freeze({
    chave: "definitiva_40h",
    rotulo: "Definitiva 5x2 (a partir de 16/12/2027)",
    jornadaSemanal: 40,
    divisorMensal: 200,
    horasProdutivasMensais: 200 * FATOR_HORAS_PRODUTIVAS,
  }),
});

export const PARAMETROS_LEGAIS = Object.freeze({
  aliquotaFgts: 0.08,
  aliquotaInssPatronal: 0.2,
  aliquotaMultaFgts: 0.4,
  tetoDescontoVt: 0.06,
  avisoPrevioDiasBase: 30,
  avisoPrevioDiasPorAno: 3,
  avisoPrevioDiasMax: 90,
  toleranciaMonetaria: 0.01,
});

export const INPUT_LIMITS = Object.freeze({
  prazoMeses: { min: 1, max: 36 },
  salarioBaseClt: { min: 1 },
  ratFapPercent: { min: 0.5, max: 6.0 },
  terceirosPercent: { min: 0.0, max: 10.0 },
  valorMinimoMonetario: 0,
});

export const DEFAULT_INPUT = Object.freeze({
  regimeTributario: "lucro_presumido_real",
  faseEscala: "antiga_44h",
  prazoMeses: 12,
  salarioBaseClt: 4000,
  ratFapPercent: 2.0,
  terceirosPercent: 5.8,
  incluirProvisaoRescisao: true,
  valeTransporteMensal: 250,
  valeRefeicaoMensal: 600,
  planoSaudeMensal: 400,
  valorNotaPj: 6500,
  checklistPj: Object.freeze({
    subordinacao: false,
    habitualidadeHorarioFixo: false,
    pessoalidade: false,
    exclusividade: false,
    exFuncionarioMenos18Meses: false,
  }),
});
