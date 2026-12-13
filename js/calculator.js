/**
 * Motor puro de cálculo financeiro: CLT (efeito cascata), PJ, Ponto de Equilíbrio,
 * Curva Acumulada e Resumo de Decisão.
 * Sem dependências de DOM (window/document).
 */

import {
  DEFAULT_INPUT,
  FASES_ESCALA,
  INPUT_LIMITS,
  PARAMETROS_LEGAIS,
  REGIMES_TRIBUTARIOS,
} from "./constants.js";

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Sanitiza e normaliza o contrato de entrada SimulationInput.
 */
export function sanitizeInput(rawInput = {}) {
  const src = rawInput && typeof rawInput === "object" ? rawInput : {};
  const regimeTributario = REGIMES_TRIBUTARIOS[src.regimeTributario]
    ? src.regimeTributario
    : DEFAULT_INPUT.regimeTributario;

  const faseEscala = FASES_ESCALA[src.faseEscala]
    ? src.faseEscala
    : DEFAULT_INPUT.faseEscala;

  const prazoRaw = Math.round(toFiniteNumber(src.prazoMeses, DEFAULT_INPUT.prazoMeses));
  const prazoMeses = clamp(prazoRaw, INPUT_LIMITS.prazoMeses.min, INPUT_LIMITS.prazoMeses.max);

  const salarioRaw = toFiniteNumber(src.salarioBaseClt, DEFAULT_INPUT.salarioBaseClt);
  const salarioBaseClt = Math.max(INPUT_LIMITS.salarioBaseClt.min, salarioRaw);

  const ratFapPercent = clamp(
    toFiniteNumber(src.ratFapPercent, DEFAULT_INPUT.ratFapPercent),
    INPUT_LIMITS.ratFapPercent.min,
    INPUT_LIMITS.ratFapPercent.max
  );

  const terceirosPercent = clamp(
    toFiniteNumber(src.terceirosPercent, DEFAULT_INPUT.terceirosPercent),
    INPUT_LIMITS.terceirosPercent.min,
    INPUT_LIMITS.terceirosPercent.max
  );

  const incluirProvisaoRescisao =
    typeof src.incluirProvisaoRescisao === "boolean"
      ? src.incluirProvisaoRescisao
      : DEFAULT_INPUT.incluirProvisaoRescisao;

  const valeTransporteMensal = Math.max(
    INPUT_LIMITS.valorMinimoMonetario,
    toFiniteNumber(src.valeTransporteMensal, DEFAULT_INPUT.valeTransporteMensal)
  );

  const valeRefeicaoMensal = Math.max(
    INPUT_LIMITS.valorMinimoMonetario,
    toFiniteNumber(src.valeRefeicaoMensal, DEFAULT_INPUT.valeRefeicaoMensal)
  );

  const planoSaudeMensal = Math.max(
    INPUT_LIMITS.valorMinimoMonetario,
    toFiniteNumber(src.planoSaudeMensal, DEFAULT_INPUT.planoSaudeMensal)
  );

  const valorNotaPj = Math.max(
    INPUT_LIMITS.valorMinimoMonetario,
    toFiniteNumber(src.valorNotaPj, DEFAULT_INPUT.valorNotaPj)
  );

  const rawChecklist = src.checklistPj && typeof src.checklistPj === "object" ? src.checklistPj : {};
  const checklistPj = {
    subordinacao: Boolean(rawChecklist.subordinacao),
    habitualidadeHorarioFixo: Boolean(rawChecklist.habitualidadeHorarioFixo),
    pessoalidade: Boolean(rawChecklist.pessoalidade),
    exclusividade: Boolean(rawChecklist.exclusividade),
    exFuncionarioMenos18Meses: Boolean(rawChecklist.exFuncionarioMenos18Meses),
  };

  return {
    regimeTributario,
    faseEscala,
    prazoMeses,
    salarioBaseClt,
    ratFapPercent,
    terceirosPercent,
    incluirProvisaoRescisao,
    valeTransporteMensal,
    valeRefeicaoMensal,
    planoSaudeMensal,
    valorNotaPj,
    checklistPj,
  };
}

/**
 * Calcula o breakdown completo do modelo CLT (Grupo A, Grupo B, Grupo C e Benefícios).
 */
export function calcularClt(input) {
  const regime = REGIMES_TRIBUTARIOS[input.regimeTributario];
  const fase = FASES_ESCALA[input.faseEscala];
  const {
    salarioBaseClt,
    prazoMeses,
    ratFapPercent,
    terceirosPercent,
    incluirProvisaoRescisao,
    valeTransporteMensal,
    valeRefeicaoMensal,
    planoSaudeMensal,
  } = input;

  const encargosPatronaisPercent = regime.isentoPatronal
    ? 0
    : regime.inssPatronalPercent + ratFapPercent + terceirosPercent;
  const encargosPatronais = encargosPatronaisPercent / 100;

  // Grupo A — Encargos Diretos sobre Salário
  const fgts = salarioBaseClt * PARAMETROS_LEGAIS.aliquotaFgts;
  const inssRatTerceiros = salarioBaseClt * encargosPatronais;

  // Grupo B — Provisões com Efeito Cascata
  const provisao13oBase = salarioBaseClt / 12;
  const provisaoFeriasBase = (salarioBaseClt / 12) * (4 / 3);
  const aliquotaCascata = PARAMETROS_LEGAIS.aliquotaFgts + encargosPatronais;
  const encargosSobreProvisoes = (provisao13oBase + provisaoFeriasBase) * aliquotaCascata;

  // Grupo C — Provisão Rescisória
  let provisaoMulta40Fgts = 0;
  let provisaoAvisoPrevio = 0;
  if (incluirProvisaoRescisao) {
    const baseFgtsMensalTotal =
      fgts + (provisao13oBase + provisaoFeriasBase) * PARAMETROS_LEGAIS.aliquotaFgts;
    provisaoMulta40Fgts = baseFgtsMensalTotal * PARAMETROS_LEGAIS.aliquotaMultaFgts;

    const diasAvisoPrevio = Math.min(
      PARAMETROS_LEGAIS.avisoPrevioDiasMax,
      PARAMETROS_LEGAIS.avisoPrevioDiasBase +
        Math.floor(prazoMeses / 12) * PARAMETROS_LEGAIS.avisoPrevioDiasPorAno
    );
    provisaoAvisoPrevio = ((salarioBaseClt / 30) * diasAvisoPrevio) / prazoMeses;
  }

  // Benefícios (sem incidência de encargos)
  const custoLiquidoVT = Math.max(
    0,
    valeTransporteMensal - salarioBaseClt * PARAMETROS_LEGAIS.tetoDescontoVt
  );

  const linhasMemoria = [
    {
      grupo: "Remuneração Base",
      item: "Salário-Base CLT",
      percentual: 100,
      valorMensal: salarioBaseClt,
    },
    {
      grupo: "Grupo A — Encargos Diretos",
      item: "FGTS sobre Salário",
      percentual: PARAMETROS_LEGAIS.aliquotaFgts * 100,
      valorMensal: fgts,
    },
    {
      grupo: "Grupo A — Encargos Diretos",
      item: regime.isentoPatronal
        ? "INSS Patronal + RAT/FAP + Terceiros (Isento)"
        : "INSS Patronal + RAT/FAP + Terceiros",
      percentual: encargosPatronaisPercent,
      valorMensal: inssRatTerceiros,
    },
    {
      grupo: "Grupo B — Provisões e Cascata",
      item: "Provisão 13º Salário (1/12)",
      percentual: (1 / 12) * 100,
      valorMensal: provisao13oBase,
    },
    {
      grupo: "Grupo B — Provisões e Cascata",
      item: "Provisão Férias + 1/3 Constitucional",
      percentual: (4 / 36) * 100,
      valorMensal: provisaoFeriasBase,
    },
    {
      grupo: "Grupo B — Provisões e Cascata",
      item: "Encargos sobre Provisões (Efeito Cascata)",
      percentual: aliquotaCascata * 100,
      valorMensal: encargosSobreProvisoes,
    },
  ];

  if (incluirProvisaoRescisao) {
    linhasMemoria.push(
      {
        grupo: "Grupo C — Provisão Rescisória",
        item: "Provisão Multa 40% FGTS",
        percentual: PARAMETROS_LEGAIS.aliquotaMultaFgts * 100,
        valorMensal: provisaoMulta40Fgts,
      },
      {
        grupo: "Grupo C — Provisão Rescisória",
        item: "Provisão Aviso Prévio Indenizado (Lei 12.506/11)",
        percentual: null,
        valorMensal: provisaoAvisoPrevio,
      }
    );
  }

  linhasMemoria.push(
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Transporte (Líquido Empresa — teto 6%)",
      percentual: null,
      valorMensal: custoLiquidoVT,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Refeição / Alimentação",
      percentual: null,
      valorMensal: valeRefeicaoMensal,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Plano de Saúde",
      percentual: null,
      valorMensal: planoSaudeMensal,
    }
  );

  const custoMensalMedio = linhasMemoria.reduce((acc, linha) => acc + linha.valorMensal, 0);
  const custoTotalPeriodo = custoMensalMedio * prazoMeses;
  const custoHoraNominal = custoMensalMedio / fase.divisorMensal;
  const custoHoraProdutiva = custoMensalMedio / fase.horasProdutivasMensais;

  return {
    custoMensalMedio,
    custoTotalPeriodo,
    custoHoraProdutiva,
    custoHoraNominal,
    linhasMemoria,
  };
}

/**
 * Calcula o breakdown do modelo PJ.
 */
export function calcularPj(input) {
  const fase = FASES_ESCALA[input.faseEscala];
  const { valorNotaPj, prazoMeses } = input;

  const custoMensalMedio = valorNotaPj;
  const custoTotalPeriodo = valorNotaPj * prazoMeses;
  const custoHoraNominal = custoMensalMedio / fase.divisorMensal;
  const custoHoraProdutiva = custoMensalMedio / fase.horasProdutivasMensais;

  const linhasMemoria = [
    {
      grupo: "Honorários PJ",
      item: "Valor Mensal da Nota Fiscal (NF PJ)",
      percentual: null,
      valorMensal: valorNotaPj,
    },
  ];

  return {
    custoMensalMedio,
    custoTotalPeriodo,
    custoHoraProdutiva,
    custoHoraNominal,
    linhasMemoria,
  };
}

/**
 * Calcula o Ponto de Equilíbrio (valor da NF PJ que equivale ao custo total CLT).
 */
export function calcularPontoEquilibrio(clt, input) {
  const valorNotaPjEquivalente = clt.custoMensalMedio;
  const fatorMultiplicadorClt = clt.custoMensalMedio / input.salarioBaseClt;
  const diferencaMensalPjAtual = input.valorNotaPj - valorNotaPjEquivalente;
  const diferencaPercentualPjAtual =
    valorNotaPjEquivalente > 0 ? (diferencaMensalPjAtual / valorNotaPjEquivalente) * 100 : 0;

  let statusPjAtual;
  if (Math.abs(diferencaMensalPjAtual) < PARAMETROS_LEGAIS.toleranciaMonetaria) {
    statusPjAtual = "no_equilibrio";
  } else if (diferencaMensalPjAtual < 0) {
    statusPjAtual = "abaixo_equilibrio";
  } else {
    statusPjAtual = "acima_equilibrio";
  }

  return {
    valorNotaPjEquivalente,
    fatorMultiplicadorClt,
    diferencaMensalPjAtual,
    diferencaPercentualPjAtual,
    statusPjAtual,
  };
}

/**
 * Calcula o Resumo de Decisão com Filtro de Segurança (Compliance).
 */
export function calcularDecisao(clt, pj, alertasCompliance = []) {
  const diferencaTotal = clt.custoTotalPeriodo - pj.custoTotalPeriodo;
  let maisBaratoNoPrazo;
  let economiaNoPeriodo = 0;
  let economiaPercentual = 0;

  if (Math.abs(diferencaTotal) < PARAMETROS_LEGAIS.toleranciaMonetaria) {
    maisBaratoNoPrazo = "empate";
  } else if (diferencaTotal > 0) {
    maisBaratoNoPrazo = "pj";
    economiaNoPeriodo = diferencaTotal;
    economiaPercentual =
      clt.custoTotalPeriodo > 0 ? (economiaNoPeriodo / clt.custoTotalPeriodo) * 100 : 0;
  } else {
    maisBaratoNoPrazo = "clt";
    economiaNoPeriodo = Math.abs(diferencaTotal);
    economiaPercentual =
      pj.custoTotalPeriodo > 0 ? (economiaNoPeriodo / pj.custoTotalPeriodo) * 100 : 0;
  }

  const temAlertaCriticoPj = alertasCompliance.some(
    (alerta) => alerta.modelo === "pj" && alerta.severidade === "critico"
  );

  const alertaSegurancaAtivo = maisBaratoNoPrazo === "pj" && temAlertaCriticoPj;
  const melhorOpcaoSegura = alertaSegurancaAtivo
    ? "clt"
    : maisBaratoNoPrazo === "pj"
      ? "pj"
      : "clt";

  return {
    maisBaratoNoPrazo,
    economiaNoPeriodo,
    economiaPercentual,
    melhorOpcaoSegura,
    alertaSegurancaAtivo,
  };
}

/**
 * Executa a simulação completa conforme contrato SimulationResult.
 */
export function runSimulation(rawInput, alertasCompliance = []) {
  const input = sanitizeInput(rawInput);
  const clt = calcularClt(input);
  const pj = calcularPj(input);
  const pontoEquilibrio = calcularPontoEquilibrio(clt, input);
  const decisao = calcularDecisao(clt, pj, alertasCompliance);

  const curvaAcumulada = Array.from({ length: input.prazoMeses }, (_, index) => {
    const mes = index + 1;
    return {
      mes,
      clt: clt.custoMensalMedio * mes,
      pj: pj.custoMensalMedio * mes,
    };
  });

  return {
    clt,
    pj,
    pontoEquilibrio,
    decisao,
    curvaAcumulada,
    alertasCompliance,
  };
}
