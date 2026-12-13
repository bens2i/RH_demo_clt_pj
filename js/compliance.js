/**
 * Motor puro de regras de Compliance e Alertas Trabalhistas (Lei 6.019/74, CLT e EC 141/2026).
 * Sem qualquer referência a window, document ou DOM.
 */

import { PARAMETROS_LEGAIS } from "./constants.js";

const PEJOTIZACAO_LABELS = Object.freeze({
  subordinacao: "Subordinação",
  habitualidadeHorarioFixo: "Habitualidade / Horário fixo",
  pessoalidade: "Pessoalidade",
  exclusividade: "Exclusividade",
});

/**
 * Avalia todas as regras de compliance e retorna a lista de alertas dinâmicos (Seção 5.5).
 * @param {object} input - SimulationInput sanitizado
 * @returns {Array<{ modelo: "clt"|"temporario"|"pj"|"escala_5x2", severidade: "info"|"atencao"|"critico", titulo: string, descricao: string }>}
 */
export function evaluateCompliance(input) {
  const alertas = [];
  const prazoMeses = Number(input.prazoMeses) || 0;
  const checklist = input.checklistPj || {};

  // 1. Temporário > 9 meses (270 dias: 180 + 90 dias)
  if (prazoMeses > PARAMETROS_LEGAIS.limiteMesesTemporario) {
    alertas.push({
      modelo: "temporario",
      severidade: "critico",
      titulo: "Limite legal do Contrato Temporário excedido",
      descricao:
        "Prazo excede o limite legal de 270 dias (180 + 90 dias, Lei 6.019/74). Risco de reconhecimento automático de vínculo CLT.",
    });
  }

  // 2. Temporário — lembrete obrigatório (sempre exibir info)
  alertas.push({
    modelo: "temporario",
    severidade: "info",
    titulo: "Quarentena de 90 dias e Agência MTE (Temporário)",
    descricao:
      "A Lei 6.019/74 exige quarentena obrigatória de 90 dias para recontratar o mesmo trabalhador temporário e contratação exclusiva por meio de agência registrada no MTE.",
  });

  // 3. PJ — Ex-funcionário (< 18 meses)
  if (checklist.exFuncionarioMenos18Meses) {
    alertas.push({
      modelo: "pj",
      severidade: "critico",
      titulo: "Quarentena de 18 meses para ex-funcionário (PJ)",
      descricao:
        "Violação da quarentena de 18 meses (Art. 5º-C/5º-D da Lei 6.019/74) para contratação de ex-empregado CLT como PJ.",
    });
  }

  // 4. PJ — Checklist de Pejotização
  const itensAtivos = Object.keys(PEJOTIZACAO_LABELS).filter((chave) =>
    Boolean(checklist[chave])
  );

  if (itensAtivos.length >= 2) {
    const nomes = itensAtivos.map((k) => PEJOTIZACAO_LABELS[k]).join(", ");
    alertas.push({
      modelo: "pj",
      severidade: "critico",
      titulo: "Alto risco de reconhecimento de vínculo empregatício",
      descricao: `Foram marcados ${itensAtivos.length} indícios de pejotização (${nomes}). A presença combinada desses elementos caracteriza vínculo CLT (Art. 3º da CLT) com alto passivo trabalhista.`,
    });
  } else if (itensAtivos.length === 1) {
    const nome = PEJOTIZACAO_LABELS[itensAtivos[0]];
    alertas.push({
      modelo: "pj",
      severidade: "atencao",
      titulo: "Atenção: indício isolado de vínculo na contratação PJ",
      descricao: `O critério "${nome}" foi marcado. Revise o contrato e a rotina operacional para preservar a autonomia real do prestador PJ.`,
    });
  }

  // 5. Escala 5x2 (EC 141/2026) — transição 42h ou definitiva 40h
  if (input.faseEscala === "transicao_42h" || input.faseEscala === "definitiva_40h") {
    alertas.push({
      modelo: "escala_5x2",
      severidade: "info",
      titulo: "Regras da Transição Escala 5x2 (EC 141/2026)",
      descricao:
        "A redução de jornada preserva integralmente o salário mensal (irredutibilidade salarial). Observe também as regras de escala dominical: folga aos domingos ao menos 1x a cada 3 semanas no comércio e escala quinzenal para mulheres (Art. 386 da CLT).",
    });
  }

  return alertas;
}
