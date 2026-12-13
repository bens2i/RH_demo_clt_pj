/**
 * Renderização e atualização do gráfico comparativo de custo acumulado (CLT vs. PJ)
 * utilizando Chart.js 4.4.x via CDN.
 */

let chartInstance = null;

function formatCurrencyShort(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

function getThemeColors() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    text: isDark ? "#cbd5e1" : "#475569",
    grid: isDark ? "rgba(148, 163, 184, 0.16)" : "rgba(148, 163, 184, 0.25)",
    cltLine: isDark ? "#60a5fa" : "#2563eb",
    cltFill: isDark ? "rgba(96, 165, 250, 0.15)" : "rgba(37, 99, 235, 0.10)",
    pjLine: isDark ? "#2dd4bf" : "#0f766e",
    pjFill: isDark ? "rgba(45, 212, 191, 0.15)" : "rgba(15, 118, 110, 0.10)",
  };
}

/**
 * Cria ou atualiza o gráfico de linha comparativo de custo acumulado.
 * @param {HTMLCanvasElement} canvas
 * @param {Array<{ mes: number, clt: number, pj: number }>} curvaAcumulada
 */
export function renderCostChart(canvas, curvaAcumulada) {
  if (!canvas || typeof window.Chart === "undefined") {
    return;
  }

  const colors = getThemeColors();
  const labels = curvaAcumulada.map((ponto) => `Mês ${ponto.mes}`);
  const dadosClt = curvaAcumulada.map((ponto) => Number(ponto.clt.toFixed(2)));
  const dadosPj = curvaAcumulada.map((ponto) => Number(ponto.pj.toFixed(2)));

  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = dadosClt;
    chartInstance.data.datasets[0].borderColor = colors.cltLine;
    chartInstance.data.datasets[0].backgroundColor = colors.cltFill;
    chartInstance.data.datasets[1].data = dadosPj;
    chartInstance.data.datasets[1].borderColor = colors.pjLine;
    chartInstance.data.datasets[1].backgroundColor = colors.pjFill;
    chartInstance.options.plugins.legend.labels.color = colors.text;
    chartInstance.options.scales.x.ticks.color = colors.text;
    chartInstance.options.scales.x.grid.color = colors.grid;
    chartInstance.options.scales.y.ticks.color = colors.text;
    chartInstance.options.scales.y.grid.color = colors.grid;
    chartInstance.update();
    return;
  }

  chartInstance = new window.Chart(canvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Custo Acumulado CLT",
          data: dadosClt,
          borderColor: colors.cltLine,
          backgroundColor: colors.cltFill,
          borderWidth: 2.5,
          tension: 0.2,
          fill: true,
        },
        {
          label: "Custo Acumulado PJ",
          data: dadosPj,
          borderColor: colors.pjLine,
          backgroundColor: colors.pjFill,
          borderWidth: 2.5,
          tension: 0.2,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          position: "top",
          labels: {
            color: colors.text,
            usePointStyle: true,
          },
        },
        tooltip: {
          callbacks: {
            label(context) {
              const val = new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(context.parsed.y);
              return `${context.dataset.label}: ${val}`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: colors.text },
          grid: { color: colors.grid },
        },
        y: {
          ticks: {
            color: colors.text,
            callback: (value) => formatCurrencyShort(value),
          },
          grid: { color: colors.grid },
        },
      },
    },
  });
}
