/**
 * Motor puro de regras de Compliance e Riscos Trabalhistas
 * (Pejotização, Quarentena de 18 meses e Escala 5x2 — EC 141/2026).
 * Sem dependências de DOM (window/document).
 */

/**
 * Avalia os alertas de compliance a partir do SimulationInput.
 * @param {object} input - SimulationInput sanitizado
 * @returns {Array<{ modelo: "clt" | "pj" | "escala_5x2", severidade: "info" | "atencao" | "critico", titulo: string, descricao: string }>}
 */
export function avaliarCompliance(input) {
  const alertas = [];
  const checklist = input?.checklistPj ?? {};

  // 1. Quarentena de 18 meses para ex-funcionário CLT
  if (checklist.exFuncionarioMenos18Meses) {
    alertas.push({
      modelo: "pj",
      severidade: "critico",
      titulo: "Violação da quarentena de 18 meses (Art. 5º-C/5º-D da Lei 6.019/74).",
      descricao:
        "A legislação proíbe contratar como PJ (ou sócio de PJ prestadora) ex-empregado CLT desligado há menos de 18 meses, sob risco de nulidade do contrato e reconhecimento imediato de vínculo.",
    });
  }

  // 2. Checklist de Pejotização (4 requisitos caracterizadores de vínculo)
  const itensPejotizacao = [
    { chave: "subordinacao", rotulo: "Subordinação direta" },
    { chave: "habitualidadeHorarioFixo", rotulo: "Habitualidade / horário fixo" },
    { chave: "pessoalidade", rotulo: "Pessoalidade (sem substituição)" },
    { chave: "exclusividade", rotulo: "Exclusividade" },
  ];

  const marcados = itensPejotizacao.filter((item) => Boolean(checklist[item.chave]));

  if (marcados.length >= 2) {
    const listaRotulos = marcados.map((m) => m.rotulo).join(", ");
    alertas.push({
      modelo: "pj",
      severidade: "critico",
      titulo: "Alto risco de reconhecimento de vínculo empregatício",
      descricao: `Foram marcados ${marcados.length} indícios de pejotização (${listaRotulos}). A combinação desses fatores eleva severamente o passivo trabalhista (férias, 13º, FGTS + 40% e INSS retroativos).`,
    });
  } else if (marcados.length === 1) {
    alertas.push({
      modelo: "pj",
      severidade: "atencao",
      titulo: "Indício isolado de vínculo empregatício (atenção à pejotização)",
      descricao: `Foi marcado 1 indício (${marcados[0].rotulo}). Garanta autonomia operacional, entrega por escopo e ausência de controle de jornada para mitigar riscos.`,
    });
  }

  // 3. Escala 5x2 (EC 141/2026) — fases de transição 42h ou definitiva 40h
  if (input?.faseEscala === "transicao_42h" || input?.faseEscala === "definitiva_40h") {
    const labelFase =
      input.faseEscala === "transicao_42h"
        ? "Transição 5x2 (42h/semana)"
        : "Definitiva 5x2 (40h/semana)";
    alertas.push({
      modelo: "escala_5x2",
      severidade: "info",
      titulo: `Diretrizes da Escala 5x2 — ${labelFase} (EC 141/2026)`,
      descricao:
        "A redução de jornada exige preservação salarial (irredutibilidade). Observe também as regras de folga dominical: ao menos 1 domingo a cada 3 semanas no comércio e escala quinzenal para mulheres (Art. 386 da CLT).",
    });
  }

  return alertas;
}
