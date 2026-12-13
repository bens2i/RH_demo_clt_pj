import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { avaliarCompliance } from "../js/compliance.js";
import { runSimulation } from "../js/calculator.js";
import { DEFAULT_INPUT } from "../js/constants.js";

describe("Motor de Compliance e Riscos (compliance.js)", () => {
  it("não gera alertas quando checklist PJ está limpo e escala é 44h", () => {
    const alertas = avaliarCompliance({
      ...DEFAULT_INPUT,
      faseEscala: "antiga_44h",
      checklistPj: {
        subordinacao: false,
        habitualidadeHorarioFixo: false,
        pessoalidade: false,
        exclusividade: false,
        exFuncionarioMenos18Meses: false,
      },
    });
    assert.equal(alertas.length, 0);
  });

  it("dispara alerta crítico de quarentena de 18 meses para ex-funcionário CLT", () => {
    const alertas = avaliarCompliance({
      ...DEFAULT_INPUT,
      checklistPj: {
        ...DEFAULT_INPUT.checklistPj,
        exFuncionarioMenos18Meses: true,
      },
    });
    const alerta = alertas.find((a) => a.modelo === "pj" && a.severidade === "critico");
    assert.ok(alerta, "Deve retornar alerta crítico para quarentena de 18 meses");
    assert.ok(alerta.titulo.includes("18 meses"));
  });

  it("dispara alerta de atenção com 1 item de pejotização e crítico com 2 ou mais", () => {
    const umItem = avaliarCompliance({
      ...DEFAULT_INPUT,
      checklistPj: {
        ...DEFAULT_INPUT.checklistPj,
        subordinacao: true,
      },
    });
    assert.equal(umItem.length, 1);
    assert.equal(umItem[0].severidade, "atencao");

    const doisItens = avaliarCompliance({
      ...DEFAULT_INPUT,
      checklistPj: {
        ...DEFAULT_INPUT.checklistPj,
        subordinacao: true,
        habitualidadeHorarioFixo: true,
      },
    });
    assert.equal(doisItens.length, 1);
    assert.equal(doisItens[0].severidade, "critico");
    assert.ok(doisItens[0].titulo.includes("Alto risco"));
  });

  it("exibe lembrete info de Escala 5x2 nas fases 42h e 40h", () => {
    const a42 = avaliarCompliance({ ...DEFAULT_INPUT, faseEscala: "transicao_42h" });
    const a40 = avaliarCompliance({ ...DEFAULT_INPUT, faseEscala: "definitiva_40h" });

    assert.ok(a42.some((a) => a.modelo === "escala_5x2" && a.severidade === "info"));
    assert.ok(a40.some((a) => a.modelo === "escala_5x2" && a.severidade === "info"));
  });

  it("integra com o filtro de segurança do Card Resumo recomendando CLT quando PJ tem alerta crítico", () => {
    const input = {
      ...DEFAULT_INPUT,
      valorNotaPj: 5000, // Mais barato que CLT
      checklistPj: {
        ...DEFAULT_INPUT.checklistPj,
        exFuncionarioMenos18Meses: true,
      },
    };
    const alertas = avaliarCompliance(input);
    const result = runSimulation(input, alertas);

    assert.equal(result.decisao.maisBaratoNoPrazo, "pj");
    assert.equal(result.decisao.alertaSegurancaAtivo, true);
    assert.equal(result.decisao.melhorOpcaoSegura, "clt");
  });
});
