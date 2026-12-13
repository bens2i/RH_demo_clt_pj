import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runSimulation, sanitizeInput } from "../js/calculator.js";
import { DEFAULT_INPUT } from "../js/constants.js";

function assertAllFiniteNumbers(obj, path = "root") {
  if (typeof obj === "number") {
    assert.ok(Number.isFinite(obj), `Valor não finito em ${path}: ${obj}`);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertAllFiniteNumbers(item, `${path}[${idx}]`));
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [key, val] of Object.entries(obj)) {
      if (val !== null && typeof val !== "string" && typeof val !== "boolean") {
        assertAllFiniteNumbers(val, `${path}.${key}`);
      }
    }
  }
}

describe("Motor de Cálculo CLT vs. PJ (calculator.js)", () => {
  it("mantém invariantes de auditoria: soma das linhas CLT === custoMensalMedio e valorNotaPjEquivalente === clt.custoMensalMedio", () => {
    const result = runSimulation(DEFAULT_INPUT);

    const somaLinhasClt = result.clt.linhasMemoria.reduce(
      (acc, linha) => acc + linha.valorMensal,
      0
    );

    assert.ok(
      Math.abs(somaLinhasClt - result.clt.custoMensalMedio) < 0.01,
      `Soma das linhas (${somaLinhasClt}) difere do custoMensalMedio (${result.clt.custoMensalMedio})`
    );

    assert.ok(
      Math.abs(result.pontoEquilibrio.valorNotaPjEquivalente - result.clt.custoMensalMedio) < 0.01,
      "valorNotaPjEquivalente deve ser idêntico ao clt.custoMensalMedio"
    );

    assertAllFiniteNumbers(result);
  });

  it("calcula corretamente Simples Nacional (Anexos I-III/V) vs. Lucro Presumido/Real com efeito cascata", () => {
    const base = {
      ...DEFAULT_INPUT,
      salarioBaseClt: 4000,
      ratFapPercent: 2.0,
      terceirosPercent: 5.8,
      incluirProvisaoRescisao: false,
      valeTransporteMensal: 0,
      valeRefeicaoMensal: 0,
      planoSaudeMensal: 0,
    };

    const simples = runSimulation({ ...base, regimeTributario: "simples_i_ii_iii_v" });
    const presumido = runSimulation({ ...base, regimeTributario: "lucro_presumido_real" });

    // Simples: encargosPatronais = 0%; FGTS = 320; 13º = 333.3333; Férias+1/3 = 444.4444; Cascata = 777.7778 * 0.08 = 62.2222
    const esperadoSimples = 4000 + 320 + 4000 / 12 + (4000 / 12) * (4 / 3) + (4000 / 12 + (4000 / 12) * (4 / 3)) * 0.08;
    assert.ok(Math.abs(simples.clt.custoMensalMedio - esperadoSimples) < 0.01);

    // Lucro Presumido/Real: encargosPatronais = 27.8%; INSS+RAT+Terc = 1112; Cascata = 777.7778 * 0.358 = 278.4444
    const esperadoPresumido =
      4000 +
      320 +
      4000 * 0.278 +
      4000 / 12 +
      (4000 / 12) * (4 / 3) +
      (4000 / 12 + (4000 / 12) * (4 / 3)) * 0.358;
    assert.ok(Math.abs(presumido.clt.custoMensalMedio - esperadoPresumido) < 0.01);
    assert.ok(presumido.clt.custoMensalMedio > simples.clt.custoMensalMedio);
  });

  it("aplica teto legal de 6% no Vale-Transporte (caso abaixo e acima de 6% do salário)", () => {
    // Salário 4000 -> teto 6% = 240
    const abaixo = runSimulation({
      ...DEFAULT_INPUT,
      salarioBaseClt: 4000,
      valeTransporteMensal: 200,
    });
    const linhaVtAbaixo = abaixo.clt.linhasMemoria.find((l) => l.item.includes("Vale-Transporte"));
    assert.equal(linhaVtAbaixo.valorMensal, 0);

    const acima = runSimulation({
      ...DEFAULT_INPUT,
      salarioBaseClt: 4000,
      valeTransporteMensal: 350,
    });
    const linhaVtAcima = acima.clt.linhasMemoria.find((l) => l.item.includes("Vale-Transporte"));
    assert.ok(Math.abs(linhaVtAcima.valorMensal - 110) < 0.01);
  });

  it("reflete aumento exato de +4,76% (42h) e +10,00% (40h) no custo/hora nominal frente a 44h", () => {
    const r44 = runSimulation({ ...DEFAULT_INPUT, faseEscala: "antiga_44h" });
    const r42 = runSimulation({ ...DEFAULT_INPUT, faseEscala: "transicao_42h" });
    const r40 = runSimulation({ ...DEFAULT_INPUT, faseEscala: "definitiva_40h" });

    const variacao42 = ((r42.clt.custoHoraNominal / r44.clt.custoHoraNominal) - 1) * 100;
    const variacao40 = ((r40.clt.custoHoraNominal / r44.clt.custoHoraNominal) - 1) * 100;

    assert.ok(Math.abs(variacao42 - 4.7619) < 0.01, `Esperado ~4.76%, obtido ${variacao42}`);
    assert.ok(Math.abs(variacao40 - 10.0) < 0.01, `Esperado 10.00%, obtido ${variacao40}`);
  });

  it("classifica Ponto de Equilíbrio corretamente (no_equilibrio, abaixo_equilibrio, acima_equilibrio)", () => {
    const base = runSimulation(DEFAULT_INPUT);
    const custoClt = base.clt.custoMensalMedio;

    const noEq = runSimulation({ ...DEFAULT_INPUT, valorNotaPj: custoClt });
    assert.equal(noEq.pontoEquilibrio.statusPjAtual, "no_equilibrio");

    const abaixoEq = runSimulation({ ...DEFAULT_INPUT, valorNotaPj: custoClt - 500 });
    assert.equal(abaixoEq.pontoEquilibrio.statusPjAtual, "abaixo_equilibrio");
    assert.ok(abaixoEq.pontoEquilibrio.diferencaMensalPjAtual < 0);

    const acimaEq = runSimulation({ ...DEFAULT_INPUT, valorNotaPj: custoClt + 500 });
    assert.equal(acimaEq.pontoEquilibrio.statusPjAtual, "acima_equilibrio");
    assert.ok(acimaEq.pontoEquilibrio.diferencaMensalPjAtual > 0);
  });

  it("aciona filtro de segurança recomendando CLT quando PJ é mais barato mas possui alerta crítico", () => {
    const alertasCriticosPj = [
      {
        modelo: "pj",
        severidade: "critico",
        titulo: "Alto risco de pejotização",
        descricao: "2 ou mais indícios marcados.",
      },
    ];

    const result = runSimulation(
      { ...DEFAULT_INPUT, valorNotaPj: 5000 },
      alertasCriticosPj
    );

    assert.equal(result.decisao.maisBaratoNoPrazo, "pj");
    assert.equal(result.decisao.alertaSegurancaAtivo, true);
    assert.equal(result.decisao.melhorOpcaoSegura, "clt");
  });

  it("sanitiza entradas inválidas (negativos, NaN, fora da faixa) sem gerar NaN/Infinity", () => {
    const sanitized = sanitizeInput({
      regimeTributario: "invalido",
      faseEscala: "invalida",
      prazoMeses: 99,
      salarioBaseClt: -500,
      ratFapPercent: NaN,
      terceirosPercent: -10,
      valeTransporteMensal: -100,
      valeRefeicaoMensal: "",
      planoSaudeMensal: undefined,
      valorNotaPj: -200,
    });

    assert.equal(sanitized.prazoMeses, 36);
    assert.equal(sanitized.salarioBaseClt, 1);
    assert.equal(sanitized.valeTransporteMensal, 0);
    assert.equal(sanitized.valorNotaPj, 0);

    const result = runSimulation(sanitized);
    assertAllFiniteNumbers(result);
  });
});
