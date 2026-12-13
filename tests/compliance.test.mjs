import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCompliance } from "../js/compliance.js";
import { runSimulation } from "../js/calculator.js";
import { DEFAULT_INPUT } from "../js/constants.js";

test("Temporário: dispara alerta crítico quando prazoMeses = 10 e sem alerta crítico quando prazoMeses = 9", () => {
  const alertas9m = evaluateCompliance({ ...DEFAULT_INPUT, prazoMeses: 9 });
  const criticoTemp9m = alertas9m.find(
    (a) => a.modelo === "temporario" && a.severidade === "critico"
  );
  assert.equal(criticoTemp9m, undefined);

  // Deve sempre exibir info de quarentena de 90 dias e MTE
  const infoTemp9m = alertas9m.find(
    (a) => a.modelo === "temporario" && a.severidade === "info"
  );
  assert.ok(infoTemp9m);
  assert.match(infoTemp9m.descricao, /90 dias/);
  assert.match(infoTemp9m.descricao, /MTE/);

  const alertas10m = evaluateCompliance({ ...DEFAULT_INPUT, prazoMeses: 10 });
  const criticoTemp10m = alertas10m.find(
    (a) => a.modelo === "temporario" && a.severidade === "critico"
  );
  assert.ok(criticoTemp10m);
  assert.match(criticoTemp10m.descricao, /270 dias/);
});

test("PJ: ex-funcionário (< 18 meses) dispara alerta crítico da Lei 6.019/74", () => {
  const alertas = evaluateCompliance({
    ...DEFAULT_INPUT,
    checklistPj: {
      ...DEFAULT_INPUT.checklistPj,
      exFuncionarioMenos18Meses: true,
    },
  });

  const critico = alertas.find(
    (a) => a.modelo === "pj" && a.severidade === "critico" && a.descricao.includes("18 meses")
  );
  assert.ok(critico);
});

test("PJ: checklist de pejotização dispara 'atencao' com 1 item e 'critico' com 2+ itens", () => {
  // 0 itens -> nenhum alerta PJ
  const alertas0 = evaluateCompliance({
    ...DEFAULT_INPUT,
    checklistPj: {
      subordinacao: false,
      habitualidadeHorarioFixo: false,
      pessoalidade: false,
      exclusividade: false,
      exFuncionarioMenos18Meses: false,
    },
  });
  assert.equal(alertas0.filter((a) => a.modelo === "pj").length, 0);

  // 1 item -> atencao
  const alertas1 = evaluateCompliance({
    ...DEFAULT_INPUT,
    checklistPj: {
      subordinacao: true,
      habitualidadeHorarioFixo: false,
      pessoalidade: false,
      exclusividade: false,
      exFuncionarioMenos18Meses: false,
    },
  });
  const pj1 = alertas1.filter((a) => a.modelo === "pj");
  assert.equal(pj1.length, 1);
  assert.equal(pj1[0].severidade, "atencao");

  // 2 itens -> critico
  const alertas2 = evaluateCompliance({
    ...DEFAULT_INPUT,
    checklistPj: {
      subordinacao: true,
      habitualidadeHorarioFixo: true,
      pessoalidade: false,
      exclusividade: false,
      exFuncionarioMenos18Meses: false,
    },
  });
  const pj2 = alertas2.filter((a) => a.modelo === "pj");
  assert.equal(pj2.length, 1);
  assert.equal(pj2[0].severidade, "critico");
  assert.match(pj2[0].titulo, /Alto risco/i);
});

test("Escala 5x2: exibe alerta info nas fases transicao_42h e definitiva_40h, mas não em antiga_44h", () => {
  const alertas44 = evaluateCompliance({ ...DEFAULT_INPUT, faseEscala: "antiga_44h" });
  assert.equal(alertas44.filter((a) => a.modelo === "escala_5x2").length, 0);

  const alertas42 = evaluateCompliance({ ...DEFAULT_INPUT, faseEscala: "transicao_42h" });
  const info42 = alertas42.find((a) => a.modelo === "escala_5x2" && a.severidade === "info");
  assert.ok(info42);
  assert.match(info42.descricao, /Art\. 386/);

  const alertas40 = evaluateCompliance({ ...DEFAULT_INPUT, faseEscala: "definitiva_40h" });
  const info40 = alertas40.find((a) => a.modelo === "escala_5x2" && a.severidade === "info");
  assert.ok(info40);
});

test("Integração runSimulation + compliance: filtro de segurança troca recomendação quando PJ tem pejotização crítica", () => {
  const result = runSimulation({
    ...DEFAULT_INPUT,
    valorNotaPj: 3000, // PJ é o mais barato
    prazoMeses: 6,
    checklistPj: {
      subordinacao: true,
      habitualidadeHorarioFixo: true,
      pessoalidade: false,
      exclusividade: false,
      exFuncionarioMenos18Meses: false,
    },
  });

  assert.equal(result.decisao.maisBaratoNoPrazo, "pj");
  assert.equal(result.decisao.alertaSegurancaAtivo, true);
  assert.notEqual(result.decisao.melhorOpcaoSegura, "pj");
});
