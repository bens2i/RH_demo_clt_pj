/**
 * Controle de estado, leitura e validação inline de inputs, binding de DOM e eventos.
 */

import {
  DEFAULT_INPUT,
  FASES_ESCALA,
  INPUT_LIMITS,
  REGIMES_TRIBUTARIOS,
} from "./constants.js";
import { runSimulation, sanitizeInput } from "./calculator.js";
import { avaliarCompliance } from "./compliance.js";
import { renderCostChart } from "./chart.js";

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const pct = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const el = {
  form: document.getElementById("simForm"),
  btnReset: document.getElementById("btnReset"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  themeLabel: document.getElementById("themeLabel"),

  regimeTributario: document.getElementById("regimeTributario"),
  faseEscala: document.getElementById("faseEscala"),
  escalaInfo: document.getElementById("escalaInfo"),
  prazoMeses: document.getElementById("prazoMeses"),
  salarioBaseClt: document.getElementById("salarioBaseClt"),
  valorNotaPj: document.getElementById("valorNotaPj"),
  ratFapPercent: document.getElementById("ratFapPercent"),
  terceirosPercent: document.getElementById("terceirosPercent"),
  groupRatFap: document.getElementById("groupRatFap"),
  groupTerceiros: document.getElementById("groupTerceiros"),
  valeTransporteMensal: document.getElementById("valeTransporteMensal"),
  valeRefeicaoMensal: document.getElementById("valeRefeicaoMensal"),
  planoSaudeMensal: document.getElementById("planoSaudeMensal"),
  incluirProvisaoRescisao: document.getElementById("incluirProvisaoRescisao"),

  chkSubordinacao: document.getElementById("chkSubordinacao"),
  chkHabitualidade: document.getElementById("chkHabitualidade"),
  chkPessoalidade: document.getElementById("chkPessoalidade"),
  chkExclusividade: document.getElementById("chkExclusividade"),
  chkExFuncionario: document.getElementById("chkExFuncionario"),

  decisionHeadline: document.getElementById("decisionHeadline"),
  decisionDetails: document.getElementById("decisionDetails"),
  decisionSecurityAlert: document.getElementById("decisionSecurityAlert"),

  cltMensal: document.getElementById("cltMensal"),
  cltTotal: document.getElementById("cltTotal"),
  cltHoraProd: document.getElementById("cltHoraProd"),
  cltHoraNom: document.getElementById("cltHoraNom"),

  pjMensal: document.getElementById("pjMensal"),
  pjTotal: document.getElementById("pjTotal"),
  pjHoraProd: document.getElementById("pjHoraProd"),
  pjHoraNom: document.getElementById("pjHoraNom"),

  eqFator: document.getElementById("eqFator"),
  eqDistancia: document.getElementById("eqDistancia"),
  eqDistanciaPct: document.getElementById("eqDistanciaPct"),
  eqBeneficiosClt: document.getElementById("eqBeneficiosClt"),
  eqStatus: document.getElementById("eqStatus"),

  complianceList: document.getElementById("complianceList"),
  auditTableBody: document.getElementById("auditTableBody"),
  auditTableTotal: document.getElementById("auditTableTotal"),
  costChart: document.getElementById("costChart"),
};

function setFieldError(fieldId, message) {
  const inputEl = document.getElementById(fieldId);
  const errEl = document.getElementById(`err-${fieldId}`);
  if (errEl) errEl.textContent = message || "";
  if (inputEl) inputEl.classList.toggle("input-invalid", Boolean(message));
}

function validateNumericField(fieldId, min, max = Infinity, label = "Valor") {
  const inputEl = document.getElementById(fieldId);
  const raw = inputEl.value.trim();
  const num = Number(raw);

  if (raw === "" || !Number.isFinite(num)) {
    setFieldError(fieldId, `${label} inválido — normalizado automaticamente.`);
    return;
  }
  if (num < min) {
    setFieldError(fieldId, `${label} mínimo permitido: ${min}.`);
    return;
  }
  if (num > max) {
    setFieldError(fieldId, `${label} máximo permitido: ${max}.`);
    return;
  }
  setFieldError(fieldId, "");
}

function readRawInputFromDom() {
  validateNumericField("prazoMeses", INPUT_LIMITS.prazoMeses.min, INPUT_LIMITS.prazoMeses.max, "Prazo");
  validateNumericField("salarioBaseClt", INPUT_LIMITS.salarioBaseClt.min, Infinity, "Salário-base");
  validateNumericField("valorNotaPj", 0, Infinity, "Valor NF PJ");
  validateNumericField("ratFapPercent", INPUT_LIMITS.ratFapPercent.min, INPUT_LIMITS.ratFapPercent.max, "RAT/FAP");
  validateNumericField("terceirosPercent", INPUT_LIMITS.terceirosPercent.min, INPUT_LIMITS.terceirosPercent.max, "Terceiros");
  validateNumericField("valeTransporteMensal", 0, Infinity, "Vale-Transporte");
  validateNumericField("valeRefeicaoMensal", 0, Infinity, "Vale-Refeição");
  validateNumericField("planoSaudeMensal", 0, Infinity, "Plano de Saúde");

  return {
    regimeTributario: el.regimeTributario.value,
    faseEscala: el.faseEscala.value,
    prazoMeses: el.prazoMeses.value,
    salarioBaseClt: el.salarioBaseClt.value,
    ratFapPercent: el.ratFapPercent.value,
    terceirosPercent: el.terceirosPercent.value,
    incluirProvisaoRescisao: el.incluirProvisaoRescisao.checked,
    valeTransporteMensal: el.valeTransporteMensal.value,
    valeRefeicaoMensal: el.valeRefeicaoMensal.value,
    planoSaudeMensal: el.planoSaudeMensal.value,
    valorNotaPj: el.valorNotaPj.value,
    checklistPj: {
      subordinacao: el.chkSubordinacao.checked,
      habitualidadeHorarioFixo: el.chkHabitualidade.checked,
      pessoalidade: el.chkPessoalidade.checked,
      exclusividade: el.chkExclusividade.checked,
      exFuncionarioMenos18Meses: el.chkExFuncionario.checked,
    },
  };
}

function updateRegimeUi(regimeKey) {
  const isento = REGIMES_TRIBUTARIOS[regimeKey]?.isentoPatronal ?? false;
  el.ratFapPercent.disabled = isento;
  el.terceirosPercent.disabled = isento;
  el.groupRatFap.classList.toggle("is-disabled", isento);
  el.groupTerceiros.classList.toggle("is-disabled", isento);
}

function updateEscalaUi(faseKey) {
  const fase = FASES_ESCALA[faseKey];
  if (!fase) return;
  el.escalaInfo.textContent = `Jornada ${fase.jornadaSemanal}h/sem · Divisor ${fase.divisorMensal}h/mês · Produtivas: ${fase.horasProdutivasMensais.toFixed(2).replace(".", ",")}h/mês`;
}

function renderDecision(decisao, prazoMeses) {
  if (decisao.maisBaratoNoPrazo === "empate") {
    el.decisionHeadline.textContent = "Empate financeiro entre CLT e PJ no prazo simulado";
    el.decisionDetails.textContent = `Ambos os modelos apresentam custo equivalente em ${prazoMeses} ${prazoMeses === 1 ? "mês" : "meses"}.`;
  } else {
    const vencedor = decisao.maisBaratoNoPrazo === "pj" ? "PJ" : "CLT";
    el.decisionHeadline.textContent = `${vencedor} custa menos no prazo de ${prazoMeses} ${prazoMeses === 1 ? "mês" : "meses"}`;
    el.decisionDetails.textContent = `Economia estimada de ${brl.format(decisao.economiaNoPeriodo)} (${pct.format(decisao.economiaPercentual)}%) no período.`;
  }

  if (decisao.alertaSegurancaAtivo) {
    el.decisionSecurityAlert.hidden = false;
    el.decisionSecurityAlert.textContent =
      "Filtro de Segurança (Compliance): Embora o PJ seja financeiramente mais barato, há alerta CRÍTICO de risco trabalhista. Melhor opção segura recomendada: CLT.";
  } else {
    el.decisionSecurityAlert.hidden = true;
    el.decisionSecurityAlert.textContent = "";
  }
}

function renderKpiCards(result) {
  const { clt, pj, pontoEquilibrio } = result;

  el.cltMensal.textContent = brl.format(clt.custoMensalMedio);
  el.cltTotal.textContent = brl.format(clt.custoTotalPeriodo);
  el.cltHoraProd.textContent = brl.format(clt.custoHoraProdutiva);
  el.cltHoraNom.textContent = brl.format(clt.custoHoraNominal);

  el.pjMensal.textContent = brl.format(pj.custoMensalMedio);
  el.pjTotal.textContent = brl.format(pj.custoTotalPeriodo);
  el.pjHoraProd.textContent = brl.format(pj.custoHoraProdutiva);
  el.pjHoraNom.textContent = brl.format(pj.custoHoraNominal);

  el.eqFator.textContent = `${pontoEquilibrio.fatorMultiplicadorClt.toFixed(2).replace(".", ",")}x sobre o salário`;

  const sinal = pontoEquilibrio.diferencaMensalPjAtual > 0 ? "+" : "";
  el.eqDistancia.textContent = `${sinal}${brl.format(pontoEquilibrio.diferencaMensalPjAtual)}/mês`;
  el.eqDistanciaPct.textContent = `${sinal}${pct.format(pontoEquilibrio.diferencaPercentualPjAtual)}% vs. equilíbrio`;

  const totalBeneficiosClt = clt.linhasMemoria
    .filter((l) => l.grupo.startsWith("Benefícios"))
    .reduce((acc, l) => acc + l.valorMensal, 0);
  el.eqBeneficiosClt.textContent = `${brl.format(totalBeneficiosClt)}/mês`;

  const statusLabels = {
    abaixo_equilibrio: "NF PJ abaixo do equilíbrio (PJ mais barato)",
    no_equilibrio: "NF PJ exatamente no ponto de equilíbrio",
    acima_equilibrio: "NF PJ acima do equilíbrio (CLT mais barato)",
  };
  el.eqStatus.textContent = statusLabels[pontoEquilibrio.statusPjAtual] || "—";
}

function renderCompliance(alertas) {
  el.complianceList.innerHTML = "";
  if (alertas.length === 0) {
    const okDiv = document.createElement("div");
    okDiv.className = "alert-item alert-ok";
    okDiv.innerHTML =
      "<strong>Sem alertas críticos ou de atenção</strong><p>Nenhum indício de pejotização ou violação de quarentena foi marcado para o cenário atual.</p>";
    el.complianceList.appendChild(okDiv);
    return;
  }

  for (const alerta of alertas) {
    const div = document.createElement("div");
    div.className = `alert-item alert-${alerta.severidade}`;
    const strong = document.createElement("strong");
    strong.textContent = alerta.titulo;
    const p = document.createElement("p");
    p.textContent = alerta.descricao;
    div.append(strong, p);
    el.complianceList.appendChild(div);
  }
}

function renderAuditTable(clt) {
  el.auditTableBody.innerHTML = "";
  for (const linha of clt.linhasMemoria) {
    const tr = document.createElement("tr");
    const tdGrupo = document.createElement("td");
    tdGrupo.textContent = linha.grupo;
    const tdItem = document.createElement("td");
    tdItem.textContent = linha.item;
    const tdPct = document.createElement("td");
    tdPct.className = "num";
    tdPct.textContent = linha.percentual !== null ? `${pct.format(linha.percentual)}%` : "—";
    const tdVal = document.createElement("td");
    tdVal.className = "num";
    tdVal.textContent = brl.format(linha.valorMensal);

    tr.append(tdGrupo, tdItem, tdPct, tdVal);
    el.auditTableBody.appendChild(tr);
  }
  el.auditTableTotal.textContent = brl.format(clt.custoMensalMedio);
}

function updateSimulation() {
  const rawInput = readRawInputFromDom();
  const sanitized = sanitizeInput(rawInput);

  updateRegimeUi(sanitized.regimeTributario);
  updateEscalaUi(sanitized.faseEscala);

  const alertas = avaliarCompliance(sanitized);
  const result = runSimulation(sanitized, alertas);

  renderDecision(result.decisao, sanitized.prazoMeses);
  renderKpiCards(result);
  renderCompliance(result.alertasCompliance);
  renderAuditTable(result.clt);
  renderCostChart(el.costChart, result.curvaAcumulada);
}

function resetToDefaults() {
  el.regimeTributario.value = DEFAULT_INPUT.regimeTributario;
  el.faseEscala.value = DEFAULT_INPUT.faseEscala;
  el.prazoMeses.value = DEFAULT_INPUT.prazoMeses;
  el.salarioBaseClt.value = DEFAULT_INPUT.salarioBaseClt;
  el.ratFapPercent.value = DEFAULT_INPUT.ratFapPercent;
  el.terceirosPercent.value = DEFAULT_INPUT.terceirosPercent;
  el.incluirProvisaoRescisao.checked = DEFAULT_INPUT.incluirProvisaoRescisao;
  el.valeTransporteMensal.value = DEFAULT_INPUT.valeTransporteMensal;
  el.valeRefeicaoMensal.value = DEFAULT_INPUT.valeRefeicaoMensal;
  el.planoSaudeMensal.value = DEFAULT_INPUT.planoSaudeMensal;
  el.valorNotaPj.value = DEFAULT_INPUT.valorNotaPj;

  el.chkSubordinacao.checked = false;
  el.chkHabitualidade.checked = false;
  el.chkPessoalidade.checked = false;
  el.chkExclusividade.checked = false;
  el.chkExFuncionario.checked = false;

  updateSimulation();
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  el.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  el.themeLabel.textContent = theme === "dark" ? "Claro" : "Escuro";
  try {
    localStorage.setItem("simulador-theme", theme);
  } catch {
    // Ignora se localStorage estiver indisponível
  }
}

function initTheme() {
  let saved = "light";
  try {
    saved = localStorage.getItem("simulador-theme") || "light";
  } catch {
    saved = "light";
  }
  applyTheme(saved);
}

function init() {
  initTheme();
  el.form.addEventListener("input", updateSimulation);
  el.form.addEventListener("change", updateSimulation);
  el.btnReset.addEventListener("click", resetToDefaults);
  el.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
    updateSimulation();
  });

  updateSimulation();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
