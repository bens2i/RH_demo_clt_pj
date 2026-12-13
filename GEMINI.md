# GEMINI.md — Simulador de Contratação (CLT vs. PJ + Ponto de Equilíbrio e Escala 5x2)

## 1. Objetivo e Escopo do Projeto

Desenvolver uma aplicação web **100% estática (client-side)** para tomada de decisão de RH e diretoria financeira de PMEs brasileiras, comparando o custo real, o custo por hora produtiva e o risco trabalhista entre **CLT** e **PJ**, com cálculo automático do **Ponto de Equilíbrio** (valor da NF PJ que equivale ao custo total de contratação CLT) e parametrização para a transição da **Escala 5x2 (EC 141/2026)**.

### Dentro do Escopo
- Motor de cálculo auditável de CLT com efeito cascata de encargos (Grupo A, Grupo B e Grupo C/Rescisão) por regime tributário.
- Simulação das 3 fases da jornada de trabalho (44h/220h, 42h/210h e 40h/200h) com cálculo de **Custo por Hora Produtiva Efetiva**.
- **3 Cards Principais lado a lado:**
  1. **Card CLT:** Custo Mensal Médio Total, Custo Total no Período e Custo/Hora Produtiva.
  2. **Card PJ:** Valor Mensal da NF, Custo Total no Período e Custo/Hora Produtiva.
  3. **Card Ponto de Equilíbrio:** Valor exato da NF PJ mensal que iguala o custo total CLT, fator multiplicador sobre o salário-base CLT (ex: `1,68x`) e distância da NF PJ atual em relação ao equilíbrio (R$ e %).
- **Card Resumo de Decisão:** Síntese direta mostrando qual modelo custa menos no prazo, economia em R$ e %, e **Filtro de Segurança (Compliance)** caso o PJ acione alertas críticos.
- **Memória de Cálculo Auditável** expansível linha a linha para conferência por RH/Contabilidade.
- **Painel de Compliance & Riscos** com alertas dinâmicos (quarentena de 18 meses para ex-CLT, checklist de pejotização e regras de folga dominical na 5x2).
- Gráfico comparativo de custo acumulado mês a mês (CLT vs. PJ) ao longo do prazo simulado.
- Suporte a tema claro/escuro (paleta pastel limpa) e layout **Mobile-First**.

### Fora do Escopo
- Contratação de trabalho temporário, fechamento de folha de pagamento, geração de holerites, eventos do eSocial ou regras específicas de Convenções Coletivas (CCT) por sindicato.
- Backend, banco de dados, autenticação de usuários ou chamadas a APIs externas.
- Exportação de documentos jurídicos ou contratos.

### Critério Objetivo de Sucesso
- Todos os testes unitários do motor de cálculo (`tests/calculator.test.mjs`) e de compliance (`tests/compliance.test.mjs`) passando com 100% de aprovação no PowerShell.
- Soma das linhas da Memória de Cálculo idêntica ao Custo Mensal Total da CLT (diferença estritamente menor que `R$ 0,01`).
- `pontoEquilibrio.valorNotaPjEquivalente` idêntico a `clt.custoMensalMedio` (diferença `< 0.01`).
- Interface 100% funcional offline em navegador desktop e mobile (viewport 375px) sem rolagem horizontal e sem erros no console.

---

## 2. Ambiente, Agente e Stack Técnica

- **Sistema Operacional / Shell:** Windows (PowerShell).
- **Agente Executor:** O próprio **Antigravity** atua como agente executor padrão para planejamento, codificação, execução de testes e versionamento Git. **Não** utilizar API do Gemini, **não** exigir `GEMINI_API_KEY` e **não** instalar SDKs de IA.
- **Stack Web (Zero Build Step):** HTML5 semântico, CSS3 moderno (Custom Properties, Flexbox, Grid) e JavaScript ES Modules (`type="module"`), pronto para deploy direto no GitHub Pages.
- **Gráficos:** Chart.js via CDN (versão fixada `4.4.x`) com `responsive: true` e `maintainAspectRatio: false`.
- **Testes Automatizados:** Node.js (v20+) usando o test runner nativo (`node --test`).
- **Bibliotecas Proibidas:** Frameworks pesados (React, Angular, Vue), bundlers (Webpack, Vite), jQuery ou qualquer biblioteca que exija etapa de build para rodar o `index.html`.

---

## 3. Arquitetura de Pastas e Módulos

```text
simulador-clt-pj-rh/
├── GEMINI.md                  # Este arquivo de especificação
├── .gitignore                 # Ignora .env, node_modules/, .DS_Store, logs
├── index.html                 # Estrutura semântica da aplicação (Mobile-First)
├── css/
│   └── styles.css             # Design system (light/dark pastel), grid responsivo e cards
├── js/
│   ├── constants.js           # Listas fechadas, alíquotas padrão e parâmetros legais (EC 141/2026)
│   ├── calculator.js          # Motor puro de cálculo (CLT, PJ, Ponto de Equilíbrio, Resumo)
│   ├── compliance.js          # Motor puro de regras e alertas legais (pejotização, 18 meses, 5x2)
│   ├── chart.js               # Renderização e atualização do gráfico comparativo CLT vs. PJ
│   └── app.js                 # Controle de estado, leitura de inputs, binding de DOM e eventos
└── tests/
    ├── calculator.test.mjs    # Testes unitários do motor financeiro, cascata e ponto de equilíbrio
    └── compliance.test.mjs    # Testes unitários das travas legais e alertas
Regra de Separação: js/calculator.js e js/compliance.js devem ser funções puras, sem qualquer referência a window, document ou DOM, para permitir execução direta via node --test no PowerShell.4. Contratos de Entrada e Saída (Schemas)4.1. Contrato de Entrada (SimulationInput)Todos os valores monetários são number em BRL (>= 0). Encoding padrão: UTF-8.JavaScript{
  regimeTributario: "simples_i_ii_iii_v" | "simples_iv" | "lucro_presumido_real",
  faseEscala: "antiga_44h" | "transicao_42h" | "definitiva_40h",
  prazoMeses: number,               // Inteiro entre 1 e 36 (padrão: 12)
  salarioBaseClt: number,           // > 0 (padrão: 4000)
  ratFapPercent: number,            // 0.5 a 6.0 (padrão: 2.0; ignorado no simples_i_ii_iii_v)
  terceirosPercent: number,         // 0.0 a 10.0 (padrão: 5.8; ignorado no simples_i_ii_iii_v)
  incluirProvisaoRescisao: boolean, // padrão: true
  valeTransporteMensal: number,     // Custo total da passagem/mês (padrão: 250)
  valeRefeicaoMensal: number,       // Custo empresa/mês (padrão: 600)
  planoSaudeMensal: number,         // Custo empresa/mês (padrão: 400)
  valorNotaPj: number,              // Valor mensal NF PJ (padrão: 6500)
  checklistPj: {
    subordinacao: boolean,
    habitualidadeHorarioFixo: boolean,
    pessoalidade: boolean,
    exclusividade: boolean,
    exFuncionarioMenos18Meses: boolean
  }
}
4.2. Contrato de Saída (SimulationResult)JavaScript{
  clt: ModelBreakdown,
  pj: ModelBreakdown,
  pontoEquilibrio: {
    valorNotaPjEquivalente: number,       // NF PJ mensal que iguala clt.custoMensalMedio
    fatorMultiplicadorClt: number,        // clt.custoMensalMedio / salarioBaseClt
    diferencaMensalPjAtual: number,       // valorNotaPj - valorNotaPjEquivalente (negativo = PJ mais barato)
    diferencaPercentualPjAtual: number,   // (diferencaMensalPjAtual / valorNotaPjEquivalente) * 100
    statusPjAtual: "abaixo_equilibrio" | "no_equilibrio" | "acima_equilibrio"
  },
  decisao: {
    maisBaratoNoPrazo: "clt" | "pj" | "empate",
    economiaNoPeriodo: number,
    economiaPercentual: number,
    melhorOpcaoSegura: "clt" | "pj",
    alertaSegurancaAtivo: boolean
  },
  curvaAcumulada: Array<{ mes: number, clt: number, pj: number }>,
  alertasCompliance: Array<{
    modelo: "clt" | "pj" | "escala_5x2",
    severidade: "info" | "atencao" | "critico",
    titulo: string,
    descricao: string
  }>
}
Onde ModelBreakdown contém: custoMensalMedio, custoTotalPeriodo, custoHoraProdutiva, custoHoraNominal, linhasMemoria: Array<{ grupo: string, item: string, percentual: number | null, valorMensal: number }>.4.3. Otimização Obrigatória de HTML para Celulares (Mobile-First)<meta name="viewport" content="width=device-width, initial-scale=1.0"> obrigatório no <head>.CSS estruturado em Mobile-First (base para < 768px em coluna única com Flexbox/Grid; media queries @media (min-width: 768px) e @media (min-width: 1024px) para expandir os 3 cards principais lado a lado).Proibição de rolagem horizontal: overflow-x: hidden aplicado ao body e html; nenhum elemento pode exceder 100vw.Tabelas responsivas: A Memória de Cálculo Auditável deve ficar dentro de container com overflow-x: auto; -webkit-overflow-scrolling: touch; ou se reorganizar em layout de cards empilhados em telas < 768px.Gráfico responsivo: Container do <canvas> com altura fixa controlada por media query (280px no mobile, 360px no desktop) e width: 100%.Área de toque: Todos os botões, abas, checkboxes, toggles e inputs devem ter altura mínima de 44px para uso confortável em telas touch.5. Regras de Negócio e Listas Fechadas5.1. Fases da Escala 5x2 (EC 141/2026) — Lista FechadaChaveRótuloJornada SemanalDivisor Mensal NominalHoras Produtivas Efetivas/Mês*antiga_44hRegra Antiga (até 15/12/2026)44h220h183,33htransicao_42hTransição 5x2 (16/12/2026 a 15/12/2027)42h210h175,00hdefinitiva_40hDefinitiva 5x2 (a partir de 16/12/2027)40h200h166,67h*Fórmula de Horas Produtivas Efetivas/Mês: divisorMensal * (10 / 12) (descontando proporcionalmente 1 mês de férias + ~1 mês equivalente em feriados por ano, exibindo essa premissa claramente na legenda da interface).5.2. Motor de Cálculo — CLTAlíquota Patronal Base (encargosPatronais):simples_i_ii_iii_v: 0% (isento de INSS Patronal, RAT/FAP e Terceiros).simples_iv ou lucro_presumido_real: 20% (INSS Patronal) + ratFapPercent + terceirosPercent.Grupo A — Encargos Diretos sobre Salário:FGTS = salarioBaseClt * 0.08INSS_RAT_Terceiros = salarioBaseClt * encargosPatronaisGrupo B — Provisões com Efeito Cascata (Obrigatório):provisao13oBase = salarioBaseClt / 12provisaoFeriasBase = (salarioBaseClt / 12) * (4 / 3) (férias + 1/3 constitucional)encargosSobreProvisoes = (provisao13oBase + provisaoFeriasBase) * (0.08 + encargosPatronais)Grupo C — Provisão Rescisória (quando incluirProvisaoRescisao === true):baseFgtsMensalTotal = FGTS + ((provisao13oBase + provisaoFeriasBase) * 0.08)provisaoMulta40Fgts = baseFgtsMensalTotal * 0.40diasAvisoPrevio = 30 + (Math.floor(prazoMeses / 12) * 3) (limitado a 90 dias, Lei 12.506/11)provisaoAvisoPrevio = ((salarioBaseClt / 30) * diasAvisoPrevio) / prazoMesesBenefícios (sem incidência de encargos):custoLiquidoVT = Math.max(0, valeTransporteMensal - (salarioBaseClt * 0.06)) (teto legal de desconto de 6%).beneficios = custoLiquidoVT + valeRefeicaoMensal + planoSaudeMensal.5.3. Motor de Cálculo — PJ e Ponto de EquilíbrioPJ: custoMensalMedio = valorNotaPj, custoTotalPeriodo = valorNotaPj * prazoMeses.Ponto de Equilíbrio:valorNotaPjEquivalente = clt.custoMensalMediofatorMultiplicadorClt = clt.custoMensalMedio / salarioBaseCltdiferencaMensalPjAtual = valorNotaPj - valorNotaPjEquivalenteSe Math.abs(diferencaMensalPjAtual) < 0.01, statusPjAtual = "no_equilibrio"; se < 0, "abaixo_equilibrio"; se > 0, "acima_equilibrio".5.4. Regras de Compliance (Alertas Dinâmicos)PJ — Ex-funcionário (exFuncionarioMenos18Meses === true): Severidade critico — "Violação da quarentena de 18 meses (Art. 5º-C/5º-D da Lei 6.019/74)."PJ — Checklist de Pejotização: Se 2 ou mais itens (subordinacao, habitualidadeHorarioFixo, pessoalidade, exclusividade) forem true, disparar severidade critico ("Alto risco de reconhecimento de vínculo empregatício"); se exatamente 1 item for true, disparar atencao.Escala 5x2 (transicao_42h ou definitiva_40h): Exibir lembrete info sobre preservação salarial (irredutibilidade) e regras de escala dominical (folga aos domingos ao menos 1x a cada 3 semanas no comércio e quinzenal para mulheres — Art. 386 CLT).5.5. Card Resumo de DecisãoMais Barato no Prazo: Compara clt.custoTotalPeriodo vs. pj.custoTotalPeriodo (empate se diferença < 0.01) e exibe economia em R$ e %.Filtro de Segurança (Compliance): Se maisBaratoNoPrazo === "pj" e houver qualquer alerta de severidade critico para pj, definir alertaSegurancaAtivo = true e melhorOpcaoSegura = "clt".6. Validações Obrigatórias e Tratamento de ErrosSanitização de Inputs: Valores negativos, vazios ou NaN devem ser bloqueados ou normalizados para 0 (exceto salarioBaseClt >= 1 e prazoMeses entre 1 e 36), exibindo mensagem inline clara no campo inválido.Invariantes de Auditoria (Testadas em tests/calculator.test.mjs):Math.abs(somaLinhasClt - clt.custoMensalMedio) < 0.01Math.abs(pontoEquilibrio.valorNotaPjEquivalente - clt.custoMensalMedio) < 0.01Nenhum campo numérico de saída pode retornar NaN, Infinity ou undefined.Testes Obrigatórios Mínimos:Cálculo CLT no Simples Nacional (Anexos I-III/V) vs. Lucro Presumido/Real validando efeito cascata.Teto de 6% do Vale-Transporte (caso abaixo e acima de 6% do salário).Aumento exato de +4,76% (42h) e +10,00% (40h) no custo/hora nominal frente a 44h.Ponto de Equilíbrio retornando statusPjAtual = "no_equilibrio" quando valorNotaPj === clt.custoMensalMedio, "abaixo_equilibrio" quando menor e "acima_equilibrio" quando maior.Filtro de segurança do Card Resumo recomendando clt quando pj é mais barato mas possui alerta crítico de pejotização ou quarentena de 18 meses.7. Guardrails, Git e Proibições para o AgenteSem Credenciais: Nunca hardcodar chaves, tokens ou URLs privadas. Manter .gitignore ativo.Escopo Rígido: Não criar arquivos, telas ou funcionalidades fora da seção 3 e seção 5 sem confirmação explícita.Validação Incremental e Commit Automático:Implementar um módulo por vez seguindo a ordem: estrutura inicial -> constants.js -> calculator.js + testes -> compliance.js + testes -> index.html + styles.css -> chart.js + app.js.Após cada módulo de lógica, executar node --test no PowerShell.Assim que os testes passarem com 100% de sucesso, executar imediatamente git add e git commit com mensagem descritiva (ex: feat: implement CLT vs PJ engine and break-even calculation) antes de iniciar o próximo módulo.Proibido Inventar Dados ou Ignorar Falhas: Se algum teste falhar, corrigir o código antes de commitar ou avançar.