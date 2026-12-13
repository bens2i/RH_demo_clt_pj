import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateBreakEvenCltVsTemp,
  calculateClt,
  calculateNetVt,
  calculatePj,
  calculateTemporario,
  runSimulation,
  sanitizeInput,
} from "../js/calculator.js";
import { DEFAULT_INPUT } from "../js/constants.js";

function assertFiniteNumber(value, label) {
  assert.equal(typeof value, "number", `${label} deve ser number`);
  assert.ok(Number.isFinite(value), `${label} deve ser finito (recebido: ${value})`);
}

function assertAuditInvariant(breakdown, label) {
  assertFiniteNumber(breakdown.custoMensalMedio, `${label}.custoMensalMedio`);
  assertFiniteNumber(breakdown.custoTotalPeriodo, `${label}.custoTotalPeriodo`);
  assertFiniteNumber(breakdown.custoHoraProdutiva, `${label}.custoHoraProdutiva`);
  assertFiniteNumber(breakdown.custoHoraNominal, `${label}.custoHoraNominal`);

  const somaLinhas = breakdown.linhasMemoria.reduce((acc, linha) => {
    assertFiniteNumber(linha.valorMensal, `${label}.${linha.item}`);
    return acc + linha.valorMensal;
  }, 0);

  assert.ok(
    Math.abs(somaLinhas - breakdown.custoMensalMedio) < 0.01,
    `${label}: soma das linhas (${somaLinhas}) difere de custoMensalMedio (${breakdown.custoMensalMedio})`
  );
}

test("Invariante de auditoria: soma das linhas igual ao custoMensalMedio e sem NaN/Infinity", () => {
  const cenarios = [
    DEFAULT_INPUT,
    { ...DEFAULT_INPUT, regimeTributario: "simples_i_ii_iii_v", prazoMeses: 12 },
    { ...DEFAULT_INPUT, regimeTributario: "simples_iv", prazoMeses: 24, incluirProvisaoRescisao: false },
    { ...DEFAULT_INPUT, faseEscala: "definitiva_40h", prazoMeses: 36, salarioBaseClt: 10000 },
  ];

  for (const cenario of cenarios) {
    const result = runSimulation(cenario);
    assertAuditInvariant(result.clt, "clt");
    assertAuditInvariant(result.temporario, "temporario");
    assertAuditInvariant(result.pj, "pj");

    assertFiniteNumber(result.decisao.economiaVsSegundoLugar, "economiaVsSegundoLugar");
    assertFiniteNumber(result.decisao.economiaPercentual, "economiaPercentual");
    assert.equal(result.curvaAcumulada.length, 24);
    for (const ponto of result.curvaAcumulada) {
      assertFiniteNumber(ponto.clt, `curva[${ponto.mes}].clt`);
      assertFiniteNumber(ponto.temporario, `curva[${ponto.mes}].temporario`);
      assertFiniteNumber(ponto.pj, `curva[${ponto.mes}].pj`);
    }
  }
});

test("CLT: Simples Nacional (Anexos I-III/V) vs Lucro Presumido/Real validando efeito cascata", () => {
  const base = {
    ...DEFAULT_INPUT,
    salarioBaseClt: 4000,
    ratFapPercent: 2.0,
    terceirosPercent: 5.8,
    prazoMeses: 12,
    incluirProvisaoRescisao: false,
    valeTransporteMensal: 0,
    valeRefeicaoMensal: 0,
    planoSaudeMensal: 0,
  };

  // Simples I-III/V: encargosPatronais = 0%, apenas FGTS 8% inclusive na cascata
  const cltSimples = calculateClt({ ...base, regimeTributario: "simples_i_ii_iii_v" });
  const prov13 = 4000 / 12;
  const provFerias = (4000 / 12) * (4 / 3);
  const esperadoSimples = 4000 + 4000 * 0.08 + prov13 + provFerias + (prov13 + provFerias) * 0.08;
  assert.ok(Math.abs(cltSimples.custoMensalMedio - esperadoSimples) < 0.01);

  // Lucro Presumido/Real: encargosPatronais = 20% + 2% + 5.8% = 27.8%
  const cltLucro = calculateClt({ ...base, regimeTributario: "lucro_presumido_real" });
  const patronal = 0.278;
  const esperadoLucro =
    4000 +
    4000 * 0.08 +
    4000 * patronal +
    prov13 +
    provFerias +
    (prov13 + provFerias) * (0.08 + patronal);
  assert.ok(Math.abs(cltLucro.custoMensalMedio - esperadoLucro) < 0.01);
  assert.ok(cltLucro.custoMensalMedio > cltSimples.custoMensalMedio);

  // Simples Anexo IV deve ter exatamente o mesmo custo que Lucro Presumido/Real
  const cltSimplesIV = calculateClt({ ...base, regimeTributario: "simples_iv" });
  assert.ok(Math.abs(cltSimplesIV.custoMensalMedio - cltLucro.custoMensalMedio) < 0.01);
});

test("CLT: Grupo C (Provisão Rescisória) inclui multa 40% sobre FGTS total e Lei 12.506/11 acima de 12 meses", () => {
  const base = {
    ...DEFAULT_INPUT,
    regimeTributario: "simples_i_ii_iii_v",
    salarioBaseClt: 3000,
    incluirProvisaoRescisao: true,
    valeTransporteMensal: 0,
    valeRefeicaoMensal: 0,
    planoSaudeMensal: 0,
  };

  // Prazo 6 meses -> 30 dias de aviso prévio diluído em 6 meses = 3000 / 6 = 500
  const clt6m = calculateClt({ ...base, prazoMeses: 6 });
  const aviso6m = clt6m.linhasMemoria.find((l) => l.item.includes("Aviso Prévio"));
  assert.ok(Math.abs(aviso6m.valorMensal - 500) < 0.01);

  // Prazo 24 meses -> 2 anos completos -> 30 + 6 = 36 dias -> (3000 * 36/30) / 24 = 3600 / 24 = 150
  const clt24m = calculateClt({ ...base, prazoMeses: 24 });
  const aviso24m = clt24m.linhasMemoria.find((l) => l.item.includes("Aviso Prévio"));
  assert.ok(Math.abs(aviso24m.valorMensal - 150) < 0.01);
});

test("Vale-Transporte: aplica teto legal de desconto de 6% (abaixo e acima do teto)", () => {
  // Salário 4000 -> 6% = 240
  // Abaixo de 6% (ex: VT = 200) -> empresa paga 0
  assert.equal(calculateNetVt(200, 4000), 0);
  // Exatamente 6% (VT = 240) -> empresa paga 0
  assert.equal(calculateNetVt(240, 4000), 0);
  // Acima de 6% (VT = 350) -> empresa paga 110
  assert.equal(calculateNetVt(350, 4000), 110);
});

test("Escala 5x2 (EC 141/2026): aumento exato de +4,76% (42h) e +10,00% (40h) no custo/hora nominal frente a 44h", () => {
  const clt44 = calculateClt({ ...DEFAULT_INPUT, faseEscala: "antiga_44h" });
  const clt42 = calculateClt({ ...DEFAULT_INPUT, faseEscala: "transicao_42h" });
  const clt40 = calculateClt({ ...DEFAULT_INPUT, faseEscala: "definitiva_40h" });

  // Custo mensal total não muda com a redução da jornada (irredutibilidade salarial)
  assert.ok(Math.abs(clt44.custoMensalMedio - clt42.custoMensalMedio) < 0.001);
  assert.ok(Math.abs(clt44.custoMensalMedio - clt40.custoMensalMedio) < 0.001);

  const aumento42Percent = ((clt42.custoHoraNominal / clt44.custoHoraNominal) - 1) * 100;
  const aumento40Percent = ((clt40.custoHoraNominal / clt44.custoHoraNominal) - 1) * 100;

  assert.equal(aumento42Percent.toFixed(2), "4.76");
  assert.equal(aumento40Percent.toFixed(2), "10.00");

  // Custo por hora produtiva = custoMensal / (divisor * 10/12) => 1.2x o custo por hora nominal
  assert.ok(Math.abs(clt40.custoHoraProdutiva - clt40.custoHoraNominal * 1.2) < 0.001);
});

test("Temporário: usa encargos de agência (Lucro Presumido/Real), taxa sobre salário+encargos e zero rescisão", () => {
  const input = {
    ...DEFAULT_INPUT,
    regimeTributario: "simples_i_ii_iii_v", // não isenta a agência
    salarioBaseClt: 4000,
    ratFapPercent: 2.0,
    terceirosPercent: 5.8,
    taxaAgenciaTempPercent: 20,
    valeTransporteMensal: 250, // líquido = 10
    valeRefeicaoMensal: 600,
    planoSaudeMensal: 400,
  };

  const temp = calculateTemporario(input);
  assertAuditInvariant(temp, "temporario");

  const patronal = 0.278;
  const totalEnc = 0.08 + patronal;
  const prov13 = 4000 / 12;
  const provFerias = (4000 / 12) * (4 / 3);
  const encargos =
    4000 * 0.08 +
    4000 * patronal +
    prov13 +
    provFerias +
    (prov13 + provFerias) * totalEnc;
  const taxa = (4000 + encargos) * 0.20;
  const beneficios = 10 + 600 + 400;
  const esperado = 4000 + encargos + taxa + beneficios;

  assert.ok(Math.abs(temp.custoMensalMedio - esperado) < 0.01);
});

test("Break-even (CLT vs Temporário): retorna primeiro mês em que CLT acumulado com rescisão <= Temporário", () => {
  const mesBreakEven = calculateBreakEvenCltVsTemp(DEFAULT_INPUT);
  assert.ok(mesBreakEven !== null && mesBreakEven >= 1 && mesBreakEven <= 36);

  // Confirma que no mês do break-even CLT <= Temp e no mês anterior CLT > Temp (se mes > 1)
  const cltNoMes = calculateClt({ ...DEFAULT_INPUT, incluirProvisaoRescisao: true }, mesBreakEven);
  const tempNoMes = calculateTemporario(DEFAULT_INPUT, mesBreakEven);
  assert.ok(cltNoMes.custoTotalPeriodo <= tempNoMes.custoTotalPeriodo);

  if (mesBreakEven > 1) {
    const cltAntes = calculateClt({ ...DEFAULT_INPUT, incluirProvisaoRescisao: true }, mesBreakEven - 1);
    const tempAntes = calculateTemporario(DEFAULT_INPUT, mesBreakEven - 1);
    assert.ok(cltAntes.custoTotalPeriodo > tempAntes.custoTotalPeriodo);
  }
});

test("Filtro de segurança do Card Resumo troca recomendação quando PJ mais barato tem alerta crítico", () => {
  const inputPjBarato = {
    ...DEFAULT_INPUT,
    valorNotaPj: 3000, // claramente mais barato que CLT e Temporário
    prazoMeses: 6,
  };

  const alertasComCriticoPj = [
    {
      modelo: "pj",
      severidade: "critico",
      titulo: "Alto risco de pejotização",
      descricao: "Vínculo empregatício caracterizado.",
    },
  ];

  const result = runSimulation(inputPjBarato, alertasComCriticoPj);
  assert.equal(result.decisao.maisBaratoNoPrazo, "pj");
  assert.equal(result.decisao.alertaSegurancaAtivo, true);
  assert.notEqual(result.decisao.melhorOpcaoSegura, "pj");
  assert.ok(["clt", "temporario"].includes(result.decisao.melhorOpcaoSegura));
});

test("Sanitização de inputs: normaliza valores negativos, vazios, NaN e limites de prazo/salário", () => {
  const sanitized = sanitizeInput({
    regimeTributario: "invalido",
    faseEscala: "invalida",
    prazoMeses: 99,
    salarioBaseClt: -500,
    ratFapPercent: NaN,
    terceirosPercent: -2,
    valeTransporteMensal: -100,
    valeRefeicaoMensal: "",
    planoSaudeMensal: undefined,
    valorNotaPj: -10,
    taxaAgenciaTempPercent: 120,
  });

  assert.equal(sanitized.regimeTributario, DEFAULT_INPUT.regimeTributario);
  assert.equal(sanitized.faseEscala, DEFAULT_INPUT.faseEscala);
  assert.equal(sanitized.prazoMeses, 36);
  assert.equal(sanitized.salarioBaseClt, 1);
  assert.equal(sanitized.ratFapPercent, DEFAULT_INPUT.ratFapPercent);
  assert.equal(sanitized.terceirosPercent, 0);
  assert.equal(sanitized.valeTransporteMensal, 0);
  assert.equal(sanitized.valeRefeicaoMensal, DEFAULT_INPUT.valeRefeicaoMensal);
  assert.equal(sanitized.planoSaudeMensal, DEFAULT_INPUT.planoSaudeMensal);
  assert.equal(sanitized.valorNotaPj, 0);
  assert.equal(sanitized.taxaAgenciaTempPercent, 50);

  const pj = calculatePj(sanitized);
  assert.equal(pj.custoMensalMedio, 0);
});
