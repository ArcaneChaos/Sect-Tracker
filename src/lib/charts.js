import { ChartJSNodeCanvas } from 'chartjs-node-canvas';
import { PATH_COLORS } from './constants.js';

// All charts render locally in-process to a PNG buffer. Nothing is sent to
// any third-party charting API, so member data never leaves your host.

const width = 800;
const height = 450;
const backgroundColour = '#09090b';

const chartJSNodeCanvas = new ChartJSNodeCanvas({
  width,
  height,
  backgroundColour,
  chartCallback: (ChartJS) => {
    ChartJS.defaults.color = '#e4e4e7';
    ChartJS.defaults.borderColor = '#27272a';
    ChartJS.defaults.font.family = 'sans-serif';
  },
});

export async function renderLeaderboardChart(members) {
  const top = members.slice(0, 15);
  const config = {
    type: 'bar',
    data: {
      labels: top.map((m) => m.ign),
      datasets: [{
        label: 'BR',
        data: top.map((m) => m.br),
        backgroundColor: top.map((m) => PATH_COLORS[m.path] || '#3b82f6'),
        borderRadius: 6,
      }],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false }, title: { display: true, text: 'BR Leaderboard', color: '#fff', font: { size: 18 } } },
      scales: {
        x: { grid: { color: '#27272a' } },
        y: { grid: { display: false } },
      },
    },
  };
  return chartJSNodeCanvas.renderToBuffer(config);
}

export async function renderGrowthChart(ign, history) {
  const config = {
    type: 'line',
    data: {
      labels: history.map((h) => new Date(h.recorded_at).toLocaleDateString()),
      datasets: [{
        label: `${ign} BR over time`,
        data: history.map((h) => h.br),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16,185,129,0.15)',
        fill: true,
        tension: 0.3,
        pointRadius: 3,
      }],
    },
    options: {
      plugins: { title: { display: true, text: `${ign} — Growth Over Time`, color: '#fff', font: { size: 18 } } },
      scales: {
        x: { grid: { color: '#27272a' } },
        y: { grid: { color: '#27272a' } },
      },
    },
  };
  return chartJSNodeCanvas.renderToBuffer(config);
}

export async function renderPathDistributionChart(members) {
  const counts = {};
  for (const m of members) {
    counts[m.path || 'Unknown'] = (counts[m.path || 'Unknown'] || 0) + 1;
  }
  const labels = Object.keys(counts);
  const config = {
    type: 'pie',
    data: {
      labels,
      datasets: [{
        data: labels.map((l) => counts[l]),
        backgroundColor: labels.map((l) => PATH_COLORS[l] || '#71717a'),
        borderColor: backgroundColour,
        borderWidth: 2,
      }],
    },
    options: {
      plugins: {
        title: { display: true, text: 'Path Distribution', color: '#fff', font: { size: 18 } },
        legend: { position: 'right' },
      },
    },
  };
  return chartJSNodeCanvas.renderToBuffer(config);
}

export async function renderRealmDistributionChart(members) {
  const counts = {};
  for (const m of members) {
    counts[m.realm || 'Unknown'] = (counts[m.realm || 'Unknown'] || 0) + 1;
  }
  const labels = Object.keys(counts);
  const config = {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Members',
        data: labels.map((l) => counts[l]),
        backgroundColor: '#8b5cf6',
        borderRadius: 6,
      }],
    },
    options: {
      plugins: { legend: { display: false }, title: { display: true, text: 'Realm Distribution', color: '#fff', font: { size: 18 } } },
      scales: {
        x: { grid: { display: false } },
        y: { grid: { color: '#27272a' }, beginAtZero: true, ticks: { precision: 0 } },
      },
    },
  };
  return chartJSNodeCanvas.renderToBuffer(config);
}
