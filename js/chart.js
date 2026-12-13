/**
 * Renderização e atualização do gráfico comparativo de custo acumulado (1 a 24 meses) com Chart.js.
 */

let chartInstance = null;

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const currencyDetailedFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    clt: styles.getPropertyValue("--clt-accent").trim() || "#4c6ef5",
    temporario: styles.getPropertyValue("--temp-accent").trim() || "#d97706",
    pj: styles.getPropertyValue("--pj-accent").trim() || "#0d9488",
    text: styles.getPropertyValue("--text-secondary").trim() || "#4a5a70",
    grid: styles.getPropertyValue("--border-color").trim() || "#dbe3ee",
  };
}

/**
 * Renderiza ou atualiza o gráfico de linha comparativo de custo acumulado.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} fallbackEl
 * @param {Array<{ mes: number, clt: number, temporario: number, pj: number }>} curvaAcumulada
 */
export function renderAccumulatedChart(canvas, fallbackEl, curvaAcumulada) {
  if (!canvas) return;

  if (typeof window === "undefined" || typeof window.Chart !== "function") {
    canvas.hidden = true;
    if (fallbackEl) fallbackEl.hidden = false;
    return;
  }

  canvas.hidden = false;
  if (fallbackEl) fallbackEl.hidden = true;

  const colors = getThemeColors();
  const labels = curvaAcumulada.map((p) => `Mês ${p.mes}`);
  const cltData = curvaAcumulada.map((p) => Number(p.clt.toFixed(2)));
  const tempData = curvaAcumulada.map((p) => Number(p.temporario.toFixed(2)));
  const pjData = curvaAcumulada.map((p) => Number(p.pj.toFixed(2)));

  const datasets = [
    {
      label: "CLT",
      data: cltData,
      borderColor: colors.clt,
      backgroundColor: colors.clt,
      borderWidth: 2.5,
      tension: 0.2,
      pointRadius: 2.5,
      pointHoverRadius: 5,
    },
    {
      label: "Temporário (Lei 6.019/74)",
      data: tempData,
      borderColor: colors.temporario,
      backgroundColor: colors.temporario,
      borderWidth: 2.5,
      tension: 0.2,
      pointRadius: 2.5,
      pointHoverRadius: 5,
    },
    {
      label: "PJ (Nota Fiscal)",
      data: pjData,
      borderColor: colors.pj,
      backgroundColor: colors.pj,
      borderWidth: 2.5,
      tension: 0.2,
      pointRadius: 2.5,
      pointHoverRadius: 5,
    },
  ];

  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets = datasets;
    chartInstance.options.scales.x.ticks.color = colors.text;
    chartInstance.options.scales.x.grid.color = colors.grid;
    chartInstance.options.scales.y.ticks.color = colors.text;
    chartInstance.options.scales.y.grid.color = colors.grid;
    chartInstance.options.plugins.legend.labels.color = colors.text;
    chartInstance.update("none");
    return;
  }

  chartInstance = new window.Chart(canvas.getContext("2d"), {
    type: "line",
    data: { labels, datasets },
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
            padding: 16,
            font: { size: 12, weight: "600" },
          },
        },
        tooltip: {
          callbacks: {
            label(context) {
              const label = context.dataset.label || "";
              const val = context.parsed.y ?? 0;
              return `${label}: ${currencyDetailedFormatter.format(val)}`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: colors.text,
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 8,
          },
          grid: {
            color: colors.grid,
            drawOnChartArea: false,
          },
        },
        y: {
          ticks: {
            color: colors.text,
            callback(value) {
              return currencyFormatter.format(value);
            },
          },
          grid: {
            color: colors.grid,
          },
        },
      },
    },
  });
}
