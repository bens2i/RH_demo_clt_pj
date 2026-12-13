/**
 * Motor puro de cálculo financeiro (CLT, PJ, Temporário, Break-even, Curva Acumulada e Resumo).
 * Sem qualquer referência a window, document ou DOM.
 */

import {
  DEFAULT_INPUT,
  FASES_ESCALA_5X2,
  INPUT_LIMITS,
  PARAMETROS_LEGAIS,
  REGIMES_TRIBUTARIOS,
} from "./constants.js";
import { evaluateCompliance } from "./compliance.js";

/**
 * Converte um valor arbitrário em número finito, aplicando fallback e limites.
 */
function sanitizeNumber(value, fallback, min = 0, max = Infinity) {
  if (value === "" || value === null || value === undefined) {
    return Math.min(Math.max(fallback, min), max);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return Math.min(Math.max(fallback, min), max);
  }
  if (num < min) return min;
  if (num > max) return max;
  return num;
}

/**
 * Sanitiza e normaliza o objeto SimulationInput conforme o contrato da seção 4.1 e 6.
 */
export function sanitizeInput(raw = {}) {
  const regimeTributario = Object.prototype.hasOwnProperty.call(
    REGIMES_TRIBUTARIOS,
    raw.regimeTributario
  )
    ? raw.regimeTributario
    : DEFAULT_INPUT.regimeTributario;

  const faseEscala = Object.prototype.hasOwnProperty.call(
    FASES_ESCALA_5X2,
    raw.faseEscala
  )
    ? raw.faseEscala
    : DEFAULT_INPUT.faseEscala;

  const prazoMeses = Math.round(
    sanitizeNumber(
      raw.prazoMeses,
      DEFAULT_INPUT.prazoMeses,
      INPUT_LIMITS.prazoMeses.min,
      INPUT_LIMITS.prazoMeses.max
    )
  );

  const salarioBaseClt = sanitizeNumber(
    raw.salarioBaseClt,
    DEFAULT_INPUT.salarioBaseClt,
    INPUT_LIMITS.salarioBaseClt.min
  );

  const ratFapPercent = sanitizeNumber(
    raw.ratFapPercent,
    DEFAULT_INPUT.ratFapPercent,
    INPUT_LIMITS.ratFapPercent.min,
    INPUT_LIMITS.ratFapPercent.max
  );

  const terceirosPercent = sanitizeNumber(
    raw.terceirosPercent,
    DEFAULT_INPUT.terceirosPercent,
    INPUT_LIMITS.terceirosPercent.min,
    INPUT_LIMITS.terceirosPercent.max
  );

  const incluirProvisaoRescisao =
    typeof raw.incluirProvisaoRescisao === "boolean"
      ? raw.incluirProvisaoRescisao
      : DEFAULT_INPUT.incluirProvisaoRescisao;

  const valeTransporteMensal = sanitizeNumber(
    raw.valeTransporteMensal,
    DEFAULT_INPUT.valeTransporteMensal,
    INPUT_LIMITS.valeTransporteMensal.min
  );

  const valeRefeicaoMensal = sanitizeNumber(
    raw.valeRefeicaoMensal,
    DEFAULT_INPUT.valeRefeicaoMensal,
    INPUT_LIMITS.valeRefeicaoMensal.min
  );

  const planoSaudeMensal = sanitizeNumber(
    raw.planoSaudeMensal,
    DEFAULT_INPUT.planoSaudeMensal,
    INPUT_LIMITS.planoSaudeMensal.min
  );

  const valorNotaPj = sanitizeNumber(
    raw.valorNotaPj,
    DEFAULT_INPUT.valorNotaPj,
    INPUT_LIMITS.valorNotaPj.min
  );

  const taxaAgenciaTempPercent = sanitizeNumber(
    raw.taxaAgenciaTempPercent,
    DEFAULT_INPUT.taxaAgenciaTempPercent,
    INPUT_LIMITS.taxaAgenciaTempPercent.min,
    INPUT_LIMITS.taxaAgenciaTempPercent.max
  );

  const rawChecklist = raw.checklistPj && typeof raw.checklistPj === "object"
    ? raw.checklistPj
    : {};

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
    taxaAgenciaTempPercent,
    checklistPj,
  };
}

/**
 * Calcula o custo líquido de Vale-Transporte aplicando o teto legal de desconto de 6%.
 */
export function calculateNetVt(valeTransporteMensal, salarioBaseClt) {
  return Math.max(0, valeTransporteMensal - salarioBaseClt * PARAMETROS_LEGAIS.tetoDescontoVt);
}

/**
 * Motor de Cálculo — CLT (Seção 5.2).
 */
export function calculateClt(rawInput, prazoOverride = null) {
  const input = sanitizeInput(rawInput);
  const prazoMeses = prazoOverride ?? input.prazoMeses;
  const regime = REGIMES_TRIBUTARIOS[input.regimeTributario];
  const fase = FASES_ESCALA_5X2[input.faseEscala];
  const { salarioBaseClt } = input;

  const encargosPatronais = regime.incideEncargosPatronais
    ? PARAMETROS_LEGAIS.aliquotaInssPatronal +
      input.ratFapPercent / 100 +
      input.terceirosPercent / 100
    : 0;

  // Grupo A — Encargos Diretos sobre Salário
  const fgts = salarioBaseClt * PARAMETROS_LEGAIS.aliquotaFgts;
  const inssRatTerceiros = salarioBaseClt * encargosPatronais;

  // Grupo B — Provisões com Efeito Cascata
  const provisao13oBase = salarioBaseClt / 12;
  const provisaoFeriasBase = (salarioBaseClt / 12) * (4 / 3);
  const aliquotaCascata = PARAMETROS_LEGAIS.aliquotaFgts + encargosPatronais;
  const encargosSobreProvisoes = (provisao13oBase + provisaoFeriasBase) * aliquotaCascata;

  // Grupo C — Provisão Rescisória (condicional)
  let provisaoMulta40Fgts = 0;
  let provisaoAvisoPrevio = 0;
  let diasAvisoPrevio = PARAMETROS_LEGAIS.diasAvisoPrevioBase;

  if (input.incluirProvisaoRescisao) {
    const baseFgtsMensalTotal =
      fgts + (provisao13oBase + provisaoFeriasBase) * PARAMETROS_LEGAIS.aliquotaFgts;
    provisaoMulta40Fgts = baseFgtsMensalTotal * PARAMETROS_LEGAIS.aliquotaMultaFgts;

    const anosCompletos = prazoMeses > 12 ? Math.floor(prazoMeses / 12) : 0;
    diasAvisoPrevio =
      PARAMETROS_LEGAIS.diasAvisoPrevioBase +
      anosCompletos * PARAMETROS_LEGAIS.diasAvisoPrevioPorAno;
    const valorTotalAvisoPrevio =
      salarioBaseClt * (diasAvisoPrevio / PARAMETROS_LEGAIS.diasAvisoPrevioBase);
    provisaoAvisoPrevio = valorTotalAvisoPrevio / prazoMeses;
  }

  // Benefícios (sem incidência de encargos)
  const custoLiquidoVT = calculateNetVt(input.valeTransporteMensal, salarioBaseClt);

  const linhasMemoria = [
    {
      grupo: "Remuneração",
      item: "Salário Base CLT",
      percentual: null,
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
      item: regime.incideEncargosPatronais
        ? "INSS Patronal + RAT/FAP + Terceiros"
        : "INSS Patronal + RAT/FAP + Terceiros (Isento no Simples I-III/V)",
      percentual: encargosPatronais * 100,
      valorMensal: inssRatTerceiros,
    },
    {
      grupo: "Grupo B — Provisões (Efeito Cascata)",
      item: "Provisão 13º Salário (1/12)",
      percentual: (1 / 12) * 100,
      valorMensal: provisao13oBase,
    },
    {
      grupo: "Grupo B — Provisões (Efeito Cascata)",
      item: "Provisão Férias + 1/3 Constitucional",
      percentual: (4 / 36) * 100,
      valorMensal: provisaoFeriasBase,
    },
    {
      grupo: "Grupo B — Provisões (Efeito Cascata)",
      item: "Encargos (FGTS + Patronal) sobre 13º e Férias",
      percentual: aliquotaCascata * 100,
      valorMensal: encargosSobreProvisoes,
    },
  ];

  if (input.incluirProvisaoRescisao) {
    linhasMemoria.push(
      {
        grupo: "Grupo C — Provisão Rescisória",
        item: "Provisão Multa 40% do FGTS (sobre FGTS total)",
        percentual: PARAMETROS_LEGAIS.aliquotaMultaFgts * 100,
        valorMensal: provisaoMulta40Fgts,
      },
      {
        grupo: "Grupo C — Provisão Rescisória",
        item: `Provisão Aviso Prévio Indenizado (${diasAvisoPrevio} dias diluídos em ${prazoMeses}m)`,
        percentual: null,
        valorMensal: provisaoAvisoPrevio,
      }
    );
  }

  linhasMemoria.push(
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Transporte (custo líquido após teto de 6%)",
      percentual: null,
      valorMensal: custoLiquidoVT,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Refeição / Alimentação",
      percentual: null,
      valorMensal: input.valeRefeicaoMensal,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Plano de Saúde",
      percentual: null,
      valorMensal: input.planoSaudeMensal,
    }
  );

  const custoMensalMedio = linhasMemoria.reduce((acc, linha) => acc + linha.valorMensal, 0);
  const custoTotalPeriodo = custoMensalMedio * prazoMeses;
  const custoHoraNominal = custoMensalMedio / fase.divisorMensal;
  const custoHoraProdutiva = custoMensalMedio / fase.horasProdutivasMes;

  return {
    custoMensalMedio,
    custoTotalPeriodo,
    custoHoraProdutiva,
    custoHoraNominal,
    linhasMemoria,
  };
}

/**
 * Motor de Cálculo — Temporário (Lei 6.019/74, Seção 5.3).
 */
export function calculateTemporario(rawInput, prazoOverride = null) {
  const input = sanitizeInput(rawInput);
  const prazoMeses = prazoOverride ?? input.prazoMeses;
  const fase = FASES_ESCALA_5X2[input.faseEscala];
  const { salarioBaseClt } = input;

  // Agências de trabalho temporário operam no regime Lucro Presumido/Real
  const aliquotaPatronalAgencia =
    PARAMETROS_LEGAIS.aliquotaInssPatronal +
    input.ratFapPercent / 100 +
    input.terceirosPercent / 100;
  const aliquotaTotalEncargos = PARAMETROS_LEGAIS.aliquotaFgts + aliquotaPatronalAgencia;

  const fgts = salarioBaseClt * PARAMETROS_LEGAIS.aliquotaFgts;
  const inssRatTerceiros = salarioBaseClt * aliquotaPatronalAgencia;
  const provisao13oBase = salarioBaseClt / 12;
  const provisaoFeriasBase = (salarioBaseClt / 12) * (4 / 3);
  const encargosSobreProvisoes = (provisao13oBase + provisaoFeriasBase) * aliquotaTotalEncargos;

  const encargosTemporario =
    fgts + inssRatTerceiros + provisao13oBase + provisaoFeriasBase + encargosSobreProvisoes;

  const taxaAgencia = (salarioBaseClt + encargosTemporario) * (input.taxaAgenciaTempPercent / 100);
  const custoLiquidoVT = calculateNetVt(input.valeTransporteMensal, salarioBaseClt);

  const linhasMemoria = [
    {
      grupo: "Remuneração (Equivalência Salarial)",
      item: "Salário Base Equivalente",
      percentual: null,
      valorMensal: salarioBaseClt,
    },
    {
      grupo: "Encargos da Agência (Lucro Presumido/Real)",
      item: "FGTS sobre Salário",
      percentual: PARAMETROS_LEGAIS.aliquotaFgts * 100,
      valorMensal: fgts,
    },
    {
      grupo: "Encargos da Agência (Lucro Presumido/Real)",
      item: "INSS Patronal + RAT/FAP + Terceiros",
      percentual: aliquotaPatronalAgencia * 100,
      valorMensal: inssRatTerceiros,
    },
    {
      grupo: "Provisões Proporcionais (Sem Multa 40% e Sem Aviso Prévio)",
      item: "13º Salário Proporcional (1/12)",
      percentual: (1 / 12) * 100,
      valorMensal: provisao13oBase,
    },
    {
      grupo: "Provisões Proporcionais (Sem Multa 40% e Sem Aviso Prévio)",
      item: "Férias Proporcionais + 1/3 Constitucional",
      percentual: (4 / 36) * 100,
      valorMensal: provisaoFeriasBase,
    },
    {
      grupo: "Provisões Proporcionais (Sem Multa 40% e Sem Aviso Prévio)",
      item: "Encargos sobre 13º e Férias Proporcionais",
      percentual: aliquotaTotalEncargos * 100,
      valorMensal: encargosSobreProvisoes,
    },
    {
      grupo: "Taxa Administrativa",
      item: "Taxa da Agência (sobre Salário + Encargos)",
      percentual: input.taxaAgenciaTempPercent,
      valorMensal: taxaAgencia,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Transporte (custo líquido após teto de 6%)",
      percentual: null,
      valorMensal: custoLiquidoVT,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Vale-Refeição / Alimentação",
      percentual: null,
      valorMensal: input.valeRefeicaoMensal,
    },
    {
      grupo: "Benefícios (Sem Encargos)",
      item: "Plano de Saúde",
      percentual: null,
      valorMensal: input.planoSaudeMensal,
    },
  ];

  const custoMensalMedio = linhasMemoria.reduce((acc, linha) => acc + linha.valorMensal, 0);
  const custoTotalPeriodo = custoMensalMedio * prazoMeses;
  const custoHoraNominal = custoMensalMedio / fase.divisorMensal;
  const custoHoraProdutiva = custoMensalMedio / fase.horasProdutivasMes;

  return {
    custoMensalMedio,
    custoTotalPeriodo,
    custoHoraProdutiva,
    custoHoraNominal,
    linhasMemoria,
  };
}

/**
 * Motor de Cálculo — PJ (Seção 5.4).
 */
export function calculatePj(rawInput, prazoOverride = null) {
  const input = sanitizeInput(rawInput);
  const prazoMeses = prazoOverride ?? input.prazoMeses;
  const fase = FASES_ESCALA_5X2[input.faseEscala];

  const custoMensalMedio = input.valorNotaPj;
  const custoTotalPeriodo = custoMensalMedio * prazoMeses;
  const custoHoraNominal = custoMensalMedio / fase.divisorMensal;
  const custoHoraProdutiva = custoMensalMedio / fase.horasProdutivasMes;

  const linhasMemoria = [
    {
      grupo: "Prestação de Serviços PJ",
      item: "Valor Mensal da Nota Fiscal (NF)",
      percentual: null,
      valorMensal: custoMensalMedio,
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
 * Calcula o primeiro mês m (de 1 a 36) em que o custo acumulado do CLT
 * (incluindo rescisão no mês m) é menor ou igual ao custo acumulado do Temporário.
 */
export function calculateBreakEvenCltVsTemp(rawInput) {
  const input = sanitizeInput(rawInput);
  const cltComRescisaoInput = { ...input, incluirProvisaoRescisao: true };

  for (let mes = 1; mes <= PARAMETROS_LEGAIS.mesesMaxBreakEven; mes += 1) {
    const cltAcumulado = calculateClt(cltComRescisaoInput, mes).custoTotalPeriodo;
    const tempAcumulado = calculateTemporario(input, mes).custoTotalPeriodo;
    if (cltAcumulado <= tempAcumulado) {
      return mes;
    }
  }

  return null;
}

/**
 * Gera a curva comparativa de custo acumulado mês a mês (1 a 24 meses).
 */
export function calculateAccumulatedCurve(rawInput, maxMeses = PARAMETROS_LEGAIS.mesesCurvaGrafico) {
  const input = sanitizeInput(rawInput);
  const curva = [];

  for (let mes = 1; mes <= maxMeses; mes += 1) {
    curva.push({
      mes,
      clt: calculateClt(input, mes).custoTotalPeriodo,
      temporario: calculateTemporario(input, mes).custoTotalPeriodo,
      pj: calculatePj(input, mes).custoTotalPeriodo,
    });
  }

  return curva;
}

/**
 * Calcula o Card Resumo de Decisão (Seção 5.6).
 */
export function calculateDecision({ clt, temporario, pj }, alertasCompliance, mesBreakEvenCltVsTemp) {
  const modelosOrdenados = [
    { chave: "clt", custo: clt.custoTotalPeriodo },
    { chave: "temporario", custo: temporario.custoTotalPeriodo },
    { chave: "pj", custo: pj.custoTotalPeriodo },
  ].sort((a, b) => a.custo - b.custo);

  const maisBarato = modelosOrdenados[0];
  const segundoLugar = modelosOrdenados[1];

  const economiaVsSegundoLugar = segundoLugar.custo - maisBarato.custo;
  const economiaPercentual =
    segundoLugar.custo > 0 ? (economiaVsSegundoLugar / segundoLugar.custo) * 100 : 0;

  const modelosComCritico = new Set(
    alertasCompliance
      .filter((alerta) => alerta.severidade === "critico")
      .map((alerta) => alerta.modelo)
  );

  const alertaSegurancaAtivo = modelosComCritico.has(maisBarato.chave);
  const opcaoSeguraEncontrada = modelosOrdenados.find((m) => !modelosComCritico.has(m.chave));
  const melhorOpcaoSegura = opcaoSeguraEncontrada
    ? opcaoSeguraEncontrada.chave
    : maisBarato.chave;

  return {
    maisBaratoNoPrazo: maisBarato.chave,
    economiaVsSegundoLugar,
    economiaPercentual,
    mesBreakEvenCltVsTemp,
    melhorOpcaoSegura,
    alertaSegurancaAtivo,
  };
}

/**
 * Executa a simulação completa e retorna o contrato SimulationResult (Seção 4.2).
 */
export function runSimulation(rawInput, alertasOverride = null) {
  const input = sanitizeInput(rawInput);
  const alertasCompliance = Array.isArray(alertasOverride)
    ? alertasOverride
    : evaluateCompliance(input);

  const clt = calculateClt(input);
  const temporario = calculateTemporario(input);
  const pj = calculatePj(input);

  const mesBreakEvenCltVsTemp = calculateBreakEvenCltVsTemp(input);
  const curvaAcumulada = calculateAccumulatedCurve(input);
  const decisao = calculateDecision({ clt, temporario, pj }, alertasCompliance, mesBreakEvenCltVsTemp);

  return {
    clt,
    temporario,
    pj,
    decisao,
    curvaAcumulada,
    alertasCompliance,
  };
}
