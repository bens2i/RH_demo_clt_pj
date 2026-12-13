/**
 * Controle de estado, leitura/validação inline de inputs, binding de DOM e eventos.
 */

import { runSimulation } from "./calculator.js";
import { renderAccumulatedChart } from "./chart.js";
import {
  DEFAULT_INPUT,
  FASES_ESCALA_5X2,
  INPUT_LIMITS,
  MODEL_LABELS,
  REGIMES_TRIBUTARIOS,
} from "./constants.js";

const THEME_STORAGE_KEY = "simulador-rh-theme";

const formatBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const formatPercent = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const state = {
  activeMemoryTab: "clt",
  lastResult: null,
  lastPrazo: DEFAULT_INPUT.prazoMeses,
};

const dom = {
  form: document.getElementById("simulationForm"),
  resetBtn: document.getElementById("resetDefaultsBtn"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  themeLabel: document.getElementById("themeLabel"),

  regimeTributario: document.getElementById("regimeTributario"),
  regimeHint: document.getElementById("regimeHint"),
  faseEscala: document.getElementById("faseEscala"),
  escalaActivePill: document.getElementById("escalaActivePill"),
  prazoMeses: document.getElementById("prazoMeses"),
  prazoMesesRange: document.getElementById("prazoMesesRange"),
  prazoMesesBadge: document.getElementById("prazoMesesBadge"),
  salarioBaseClt: document.getElementById("salarioBaseClt"),
  ratFapPercent: document.getElementById("ratFapPercent"),
  terceirosPercent: document.getElementById("terceirosPercent"),
  incluirProvisaoRescisao: document.getElementById("incluirProvisaoRescisao"),
  valeTransporteMensal: document.getElementById("valeTransporteMensal"),
  valeRefeicaoMensal: document.getElementById("valeRefeicaoMensal"),
  planoSaudeMensal: document.getElementById("planoSaudeMensal"),
  valorNotaPj: document.getElementById("valorNotaPj"),
  taxaAgenciaTempPercent: document.getElementById("taxaAgenciaTempPercent"),

  checkSubordinacao: document.getElementById("checkSubordinacao"),
  checkHabitualidade: document.getElementById("checkHabitualidade"),
  checkPessoalidade: document.getElementById("checkPessoalidade"),
  checkExclusividade: document.getElementById("checkExclusividade"),
  checkExFuncionario: document.getElementById("checkExFuncionario"),

  decisaoMaisBarato: document.getElementById("decisaoMaisBarato"),
  decisaoEconomia: document.getElementById("decisaoEconomia"),
  decisaoBreakEven: document.getElementById("decisaoBreakEven"),
  decisaoBreakEvenDetalhe: document.getElementById("decisaoBreakEvenDetalhe"),
  decisionSafetyCard: document.getElementById("decisionSafetyCard"),
  decisaoOpcaoSegura: document.getElementById("decisaoOpcaoSegura"),
  decisaoSegurancaDetalhe: document.getElementById("decisaoSegurancaDetalhe"),

  complianceCount: document.getElementById("complianceCount"),
  complianceAlertsList: document.getElementById("complianceAlertsList"),

  memoryTabs: document.querySelectorAll("[data-memory-tab]"),
  memoryTableBody: document.getElementById("memoryTableBody"),
  memoryTableFoot: document.getElementById("memoryTableFoot"),

  chartCanvas: document.getElementById("accumulatedChart"),
  chartFallback: document.getElementById("chartFallback"),
};

/**
 * Valida um input numérico e exibe mensagem inline caso esteja fora do intervalo.
 */
function validateNumericField(inputEl, fieldKey, label) {
  const errorEl = document.getElementById(`error-${fieldKey}`);
  const rawVal = inputEl.value.trim();
  const limits = INPUT_LIMITS[fieldKey];
  let errorMsg = "";

  if (rawVal === "") {
    errorMsg = `${label} não pode ficar vazio. Usando valor padrão no cálculo.`;
  } else {
    const num = Number(rawVal);
    if (!Number.isFinite(num)) {
      errorMsg = `${label} deve ser um número válido.`;
    } else if (limits.min !== undefined && num < limits.min) {
      errorMsg = `${label} deve ser no mínimo ${limits.min}.`;
    } else if (limits.max !== undefined && num > limits.max) {
      errorMsg = `${label} deve ser no máximo ${limits.max}.`;
    }
  }

  if (errorEl) {
    errorEl.textContent = errorMsg;
  }
  inputEl.classList.toggle("is-invalid", Boolean(errorMsg));
}

function readFormInput() {
  validateNumericField(dom.prazoMeses, "prazoMeses", "Prazo");
  validateNumericField(dom.salarioBaseClt, "salarioBaseClt", "Salário Base CLT");
  validateNumericField(dom.ratFapPercent, "ratFapPercent", "RAT/FAP");
  validateNumericField(dom.terceirosPercent, "terceirosPercent", "Terceiros");
  validateNumericField(dom.valeTransporteMensal, "valeTransporteMensal", "Vale-Transporte");
  validateNumericField(dom.valeRefeicaoMensal, "valeRefeicaoMensal", "Vale-Refeição");
  validateNumericField(dom.planoSaudeMensal, "planoSaudeMensal", "Plano de Saúde");
  validateNumericField(dom.valorNotaPj, "valorNotaPj", "Valor NF PJ");
  validateNumericField(dom.taxaAgenciaTempPercent, "taxaAgenciaTempPercent", "Taxa da Agência");

  return {
    regimeTributario: dom.regimeTributario.value,
    faseEscala: dom.faseEscala.value,
    prazoMeses: dom.prazoMeses.value,
    salarioBaseClt: dom.salarioBaseClt.value,
    ratFapPercent: dom.ratFapPercent.value,
    terceirosPercent: dom.terceirosPercent.value,
    incluirProvisaoRescisao: dom.incluirProvisaoRescisao.checked,
    valeTransporteMensal: dom.valeTransporteMensal.value,
    valeRefeicaoMensal: dom.valeRefeicaoMensal.value,
    planoSaudeMensal: dom.planoSaudeMensal.value,
    valorNotaPj: dom.valorNotaPj.value,
    taxaAgenciaTempPercent: dom.taxaAgenciaTempPercent.value,
    checklistPj: {
      subordinacao: dom.checkSubordinacao.checked,
      habitualidadeHorarioFixo: dom.checkHabitualidade.checked,
      pessoalidade: dom.checkPessoalidade.checked,
      exclusividade: dom.checkExclusividade.checked,
      exFuncionarioMenos18Meses: dom.checkExFuncionario.checked,
    },
  };
}

function applyDefaultsToForm() {
  dom.regimeTributario.value = DEFAULT_INPUT.regimeTributario;
  dom.faseEscala.value = DEFAULT_INPUT.faseEscala;
  dom.prazoMeses.value = String(DEFAULT_INPUT.prazoMeses);
  dom.prazoMesesRange.value = String(DEFAULT_INPUT.prazoMeses);
  dom.salarioBaseClt.value = String(DEFAULT_INPUT.salarioBaseClt);
  dom.ratFapPercent.value = String(DEFAULT_INPUT.ratFapPercent);
  dom.terceirosPercent.value = String(DEFAULT_INPUT.terceirosPercent);
  dom.incluirProvisaoRescisao.checked = DEFAULT_INPUT.incluirProvisaoRescisao;
  dom.valeTransporteMensal.value = String(DEFAULT_INPUT.valeTransporteMensal);
  dom.valeRefeicaoMensal.value = String(DEFAULT_INPUT.valeRefeicaoMensal);
  dom.planoSaudeMensal.value = String(DEFAULT_INPUT.planoSaudeMensal);
  dom.valorNotaPj.value = String(DEFAULT_INPUT.valorNotaPj);
  dom.taxaAgenciaTempPercent.value = String(DEFAULT_INPUT.taxaAgenciaTempPercent);

  dom.checkSubordinacao.checked = DEFAULT_INPUT.checklistPj.subordinacao;
  dom.checkHabitualidade.checked = DEFAULT_INPUT.checklistPj.habitualidadeHorarioFixo;
  dom.checkPessoalidade.checked = DEFAULT_INPUT.checklistPj.pessoalidade;
  dom.checkExclusividade.checked = DEFAULT_INPUT.checklistPj.exclusividade;
  dom.checkExFuncionario.checked = DEFAULT_INPUT.checklistPj.exFuncionarioMenos18Meses;
}

function createBadge(text, className) {
  const span = document.createElement("span");
  span.className = `badge ${className}`;
  span.textContent = text;
  return span;
}

function renderModelCard(key, breakdown, decisao, alertasCompliance) {
  document.getElementById(`${key}-mensal`).textContent = formatBRL.format(breakdown.custoMensalMedio);
  document.getElementById(`${key}-total`).textContent = formatBRL.format(breakdown.custoTotalPeriodo);
  document.getElementById(`${key}-hora-produtiva`).textContent = formatBRL.format(breakdown.custoHoraProdutiva);
  document.getElementById(`${key}-hora-nominal`).textContent = formatBRL.format(breakdown.custoHoraNominal);

  const cardEl = document.getElementById(`card-${key}`);
  const badgesEl = document.getElementById(`badges-${key}`);
  badgesEl.replaceChildren();

  const temCritico = alertasCompliance.some(
    (a) => a.modelo === key && a.severidade === "critico"
  );

  if (decisao.maisBaratoNoPrazo === key) {
    badgesEl.appendChild(createBadge("Menor Custo", "badge-best"));
  }
  if (decisao.melhorOpcaoSegura === key) {
    badgesEl.appendChild(createBadge("Opção Segura", "badge-safe"));
  }
  if (temCritico) {
    badgesEl.appendChild(createBadge("Risco Crítico", "badge-danger"));
  }

  cardEl.classList.toggle("is-recommended", decisao.melhorOpcaoSegura === key);
}

function renderDecisionPanel(result, prazoMeses, faseKey) {
  const { decisao } = result;
  const fase = FASES_ESCALA_5X2[faseKey];

  dom.escalaActivePill.textContent = `${fase.jornadaSemanal}h/sem · ${formatPercent.format(
    fase.horasProdutivasMes
  )}h produtivas/mês`;

  dom.decisaoMaisBarato.textContent = MODEL_LABELS[decisao.maisBaratoNoPrazo];
  dom.decisaoEconomia.textContent = `Economia de ${formatBRL.format(
    decisao.economiaVsSegundoLugar
  )} (${formatPercent.format(decisao.economiaPercentual)}%) em ${prazoMeses} ${
    prazoMeses === 1 ? "mês" : "meses"
  } frente ao 2º colocado.`;

  if (decisao.mesBreakEvenCltVsTemp !== null) {
    dom.decisaoBreakEven.textContent = `Mês ${decisao.mesBreakEvenCltVsTemp}`;
    dom.decisaoBreakEvenDetalhe.textContent = `A partir do ${decisao.mesBreakEvenCltVsTemp}º mês, o custo acumulado CLT (incluindo rescisão) fica menor ou igual ao Temporário.`;
  } else {
    dom.decisaoBreakEven.textContent = "Acima de 36 meses";
    dom.decisaoBreakEvenDetalhe.textContent =
      "Com as alíquotas atuais, o Temporário permanece mais barato que a CLT com rescisão nos primeiros 36 meses.";
  }

  dom.decisaoOpcaoSegura.textContent = MODEL_LABELS[decisao.melhorOpcaoSegura];
  dom.decisionSafetyCard.classList.toggle("is-warning", decisao.alertaSegurancaAtivo);

  if (decisao.alertaSegurancaAtivo) {
    dom.decisaoSegurancaDetalhe.textContent = `Alerta: ${MODEL_LABELS[decisao.maisBaratoNoPrazo]} possui risco jurídico crítico no cenário atual. Recomendação segura ajustada para ${MODEL_LABELS[decisao.melhorOpcaoSegura]}.`;
  } else {
    dom.decisaoSegurancaDetalhe.textContent = `${MODEL_LABELS[decisao.melhorOpcaoSegura]} combina o menor custo no prazo sem alertas críticos de compliance.`;
  }
}

function renderComplianceAlerts(alertas) {
  const ordem = { critico: 0, atencao: 1, info: 2 };
  const ordenados = [...alertas].sort((a, b) => ordem[a.severidade] - ordem[b.severidade]);

  dom.complianceCount.textContent = `${ordenados.length} ${
    ordenados.length === 1 ? "alerta" : "alertas"
  }`;

  const severidadeLabel = {
    critico: "Crítico",
    atencao: "Atenção",
    info: "Informativo",
  };

  const modeloLabel = {
    clt: "CLT",
    temporario: "Temporário",
    pj: "PJ",
    escala_5x2: "Escala 5x2",
  };

  const fragment = document.createDocumentFragment();
  for (const alerta of ordenados) {
    const card = document.createElement("article");
    card.className = `alert-card alert-${alerta.severidade}`;

    const header = document.createElement("div");
    header.className = "alert-header";

    const sevTag = document.createElement("span");
    sevTag.className = "alert-tag";
    sevTag.textContent = severidadeLabel[alerta.severidade] || alerta.severidade;

    const modTag = document.createElement("span");
    modTag.className = "alert-tag";
    modTag.textContent = modeloLabel[alerta.modelo] || alerta.modelo;

    const title = document.createElement("h3");
    title.className = "alert-title";
    title.textContent = alerta.titulo;

    header.append(sevTag, modTag, title);

    const desc = document.createElement("p");
    desc.className = "alert-desc";
    desc.textContent = alerta.descricao;

    card.append(header, desc);
    fragment.appendChild(card);
  }

  dom.complianceAlertsList.replaceChildren(fragment);
}

function renderMemoryTable() {
  if (!state.lastResult) return;

  const breakdown = state.lastResult[state.activeMemoryTab];
  const prazo = state.lastPrazo;

  const bodyFragment = document.createDocumentFragment();
  for (const linha of breakdown.linhasMemoria) {
    const tr = document.createElement("tr");

    const tdGrupo = document.createElement("td");
    tdGrupo.textContent = linha.grupo;

    const tdItem = document.createElement("td");
    tdItem.textContent = linha.item;

    const tdPercent = document.createElement("td");
    tdPercent.className = "num-col";
    tdPercent.textContent =
      linha.percentual !== null ? `${formatPercent.format(linha.percentual)}%` : "—";

    const tdMensal = document.createElement("td");
    tdMensal.className = "num-col";
    tdMensal.textContent = formatBRL.format(linha.valorMensal);

    const tdTotal = document.createElement("td");
    tdTotal.className = "num-col";
    tdTotal.textContent = formatBRL.format(linha.valorMensal * prazo);

    tr.append(tdGrupo, tdItem, tdPercent, tdMensal, tdTotal);
    bodyFragment.appendChild(tr);
  }
  dom.memoryTableBody.replaceChildren(bodyFragment);

  const footTr = document.createElement("tr");
  const tdLabel = document.createElement("td");
  tdLabel.colSpan = 3;
  tdLabel.textContent = `Total Auditado — ${MODEL_LABELS[state.activeMemoryTab]} (${prazo} ${
    prazo === 1 ? "mês" : "meses"
  })`;

  const tdSumMensal = document.createElement("td");
  tdSumMensal.className = "num-col";
  tdSumMensal.textContent = formatBRL.format(breakdown.custoMensalMedio);

  const tdSumTotal = document.createElement("td");
  tdSumTotal.className = "num-col";
  tdSumTotal.textContent = formatBRL.format(breakdown.custoTotalPeriodo);

  footTr.append(tdLabel, tdSumMensal, tdSumTotal);
  dom.memoryTableFoot.replaceChildren(footTr);
}

function updateRegimeHint(regimeKey) {
  const regime = REGIMES_TRIBUTARIOS[regimeKey];
  if (!regime) return;

  if (regime.incideEncargosPatronais) {
    dom.regimeHint.textContent = "Incide INSS Patronal (20%) + RAT/FAP + Terceiros na CLT.";
  } else {
    dom.regimeHint.textContent =
      "Isento de INSS Patronal, RAT/FAP e Terceiros na CLT (incide apenas FGTS 8%).";
  }
}

function updateSimulation() {
  const rawInput = readFormInput();
  const result = runSimulation(rawInput);

  const prazo = Math.min(
    INPUT_LIMITS.prazoMeses.max,
    Math.max(INPUT_LIMITS.prazoMeses.min, Math.round(Number(rawInput.prazoMeses) || DEFAULT_INPUT.prazoMeses))
  );

  state.lastResult = result;
  state.lastPrazo = prazo;

  dom.prazoMesesBadge.textContent = `${prazo} ${prazo === 1 ? "mês" : "meses"}`;
  updateRegimeHint(rawInput.regimeTributario);

  renderDecisionPanel(result, prazo, rawInput.faseEscala);
  renderModelCard("clt", result.clt, result.decisao, result.alertasCompliance);
  renderModelCard("temporario", result.temporario, result.decisao, result.alertasCompliance);
  renderModelCard("pj", result.pj, result.decisao, result.alertasCompliance);
  renderComplianceAlerts(result.alertasCompliance);
  renderMemoryTable();
  renderAccumulatedChart(dom.chartCanvas, dom.chartFallback, result.curvaAcumulada);
}

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  dom.themeIcon.textContent = next === "dark" ? "☀️" : "🌙";
  dom.themeLabel.textContent = next === "dark" ? "Tema Claro" : "Tema Escuro";
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignora indisponibilidade de localStorage em contextos restritos
  }
  if (state.lastResult) {
    renderAccumulatedChart(dom.chartCanvas, dom.chartFallback, state.lastResult.curvaAcumulada);
  }
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    saved = null;
  }

  if (saved === "dark" || saved === "light") {
    applyTheme(saved);
  } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    applyTheme("dark");
  } else {
    applyTheme("light");
  }
}

function bindEvents() {
  dom.prazoMesesRange.addEventListener("input", () => {
    dom.prazoMeses.value = dom.prazoMesesRange.value;
    updateSimulation();
  });

  dom.prazoMeses.addEventListener("input", () => {
    const val = Number(dom.prazoMeses.value);
    if (Number.isFinite(val) && val >= 1 && val <= 36) {
      dom.prazoMesesRange.value = String(Math.round(val));
    }
    updateSimulation();
  });

  dom.form.addEventListener("input", (event) => {
    if (event.target === dom.prazoMeses || event.target === dom.prazoMesesRange) return;
    updateSimulation();
  });

  dom.form.addEventListener("change", () => {
    updateSimulation();
  });

  dom.resetBtn.addEventListener("click", () => {
    applyDefaultsToForm();
    updateSimulation();
  });

  dom.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  dom.memoryTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeMemoryTab = btn.dataset.memoryTab;
      dom.memoryTabs.forEach((tab) => {
        const active = tab === btn;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      renderMemoryTable();
    });
  });
}

function init() {
  initTheme();
  applyDefaultsToForm();
  bindEvents();
  updateSimulation();

  // Caso Chart.js (defer) termine de carregar logo após o módulo
  window.addEventListener("load", () => {
    if (state.lastResult) {
      renderAccumulatedChart(dom.chartCanvas, dom.chartFallback, state.lastResult.curvaAcumulada);
    }
  });
}

init();
