import type { HeatmapColumn } from "@/components/charts/heatmap";
import type { FunnelStage } from "@/components/charts/funnel-chart";
import type { RadarData, RadarMetric } from "@/components/charts/radar-context";
import type { RingData } from "@/components/charts/ring-context";
import type { SankeyData } from "@/components/charts/sankey";

export type PeriodKey = "7d" | "30d" | "90d";

export interface SparklinePoint {
  label: string;
  value: number;
}

export interface KpiCardConfig {
  id: string;
  title: string;
  subtitle: string;
  unit: string;
  delta: string;
  deltaPositive: boolean;
  variant: "area" | "line" | "bar";
  color: string;
  data: SparklinePoint[];
}

export interface TrafficPoint {
  date: Date;
  requests: number;
  conversions: number;
  [key: string]: unknown;
}

export interface ChannelBarPoint {
  month: string;
  web: number;
  mobile: number;
  [key: string]: unknown;
}

export interface ComposedPoint {
  date: Date;
  throughput: number;
  latencyMs: number;
  [key: string]: unknown;
}

// Deterministic pseudo-random helper so charts are stable across renders
function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function getKpiCards(period: PeriodKey): KpiCardConfig[] {
  const factor = period === "7d" ? 1 : period === "30d" ? 1.18 : 1.34;
  const labels = Array.from({ length: 16 }, (_, i) =>
    period === "7d" ? `Dia ${i + 1}` : `Sem ${i + 1}`
  );

  return [
    {
      id: "requests",
      title: "Requisições / min",
      subtitle: "Média ponderada do cluster",
      unit: "k",
      delta: "+14.2%",
      deltaPositive: true,
      variant: "area",
      color: "var(--chart-1)",
      data: labels.map((label, i) => ({
        label,
        value: Math.round((42 + Math.sin(i * 0.55) * 9 + seeded(i + 1) * 8) * factor * 10) / 10,
      })),
    },
    {
      id: "latency",
      title: "Latência p95",
      subtitle: "Edge + API Gateway",
      unit: "ms",
      delta: "-8.6%",
      deltaPositive: true,
      variant: "line",
      color: "var(--chart-3)",
      data: labels.map((label, i) => ({
        label,
        value: Math.round((38 - i * 0.4 + Math.cos(i * 0.7) * 5 + seeded(i + 20) * 4) / (factor * 0.92)),
      })),
    },
    {
      id: "availability",
      title: "Taxa de Sucesso",
      subtitle: "Respostas HTTP 2xx",
      unit: "%",
      delta: "+0.34%",
      deltaPositive: true,
      variant: "bar",
      color: "var(--chart-2)",
      data: labels.map((label, i) => ({
        label,
        value: Math.round((98.4 + seeded(i + 40) * 1.45) * 100) / 100,
      })),
    },
    {
      id: "active-users",
      title: "Sessões Ativas",
      subtitle: "Conexões simultâneas",
      unit: "",
      delta: "+21.8%",
      deltaPositive: true,
      variant: "area",
      color: "var(--chart-1)",
      data: labels.map((label, i) => ({
        label,
        value: Math.round((1280 + i * 48 + Math.sin(i * 0.8) * 180 + seeded(i + 60) * 140) * factor),
      })),
    },
  ];
}

export function getTrafficSeries(period: PeriodKey): TrafficPoint[] {
  const count = period === "7d" ? 21 : period === "30d" ? 36 : 54;
  const baseDate = new Date("2026-10-15T00:00:00");
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(baseDate);
    date.setDate(baseDate.getDate() + i);
    const wave = Math.sin(i * 0.38) * 420 + Math.cos(i * 0.19) * 260;
    const requests = Math.round(2400 + i * 38 + wave + seeded(i + 100) * 320);
    const conversions = Math.round(requests * (0.34 + Math.sin(i * 0.25) * 0.04) + seeded(i + 200) * 120);
    return { date, requests, conversions };
  });
}

export function getChannelBars(period: PeriodKey): ChannelBarPoint[] {
  const mult = period === "7d" ? 0.72 : period === "30d" ? 1 : 1.35;
  const months = ["Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const baseWeb = [320, 410, 385, 520, 490, 610];
  const baseMobile = [260, 340, 420, 460, 540, 650];

  return months.map((month, i) => ({
    month,
    web: Math.round(baseWeb[i] * mult),
    mobile: Math.round(baseMobile[i] * mult),
  }));
}

export function getComposedSeries(period: PeriodKey): ComposedPoint[] {
  const count = period === "7d" ? 10 : 14;
  const start = new Date("2026-11-01T00:00:00");
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i * 2);
    const throughput = Math.round(1400 + Math.sin(i * 0.6) * 450 + seeded(i + 300) * 350);
    const latencyMs = Math.round(28 + Math.cos(i * 0.5) * 9 + seeded(i + 400) * 7);
    return { date, throughput, latencyMs };
  });
}

export const RADAR_METRICS: RadarMetric[] = [
  { key: "throughput", label: "Vazão" },
  { key: "latency", label: "Baixa Latência" },
  { key: "cache", label: "Cache Hit" },
  { key: "uptime", label: "Uptime" },
  { key: "security", label: "WAF / TLS" },
  { key: "cost", label: "Eficiência" },
];

export const RADAR_DATA: RadarData[] = [
  {
    label: "Cluster Primário",
    color: "var(--chart-1)",
    values: {
      throughput: 92,
      latency: 84,
      cache: 88,
      uptime: 98,
      security: 95,
      cost: 76,
    },
  },
  {
    label: "Edge CDN",
    color: "var(--chart-3)",
    values: {
      throughput: 78,
      latency: 96,
      cache: 94,
      uptime: 95,
      security: 88,
      cost: 91,
    },
  },
];

export const RING_DATA: RingData[] = [
  { label: "API REST", value: 8420, maxValue: 10000, color: "var(--chart-1)" },
  { label: "GraphQL", value: 5890, maxValue: 10000, color: "var(--chart-2)" },
  { label: "WebSockets", value: 4120, maxValue: 10000, color: "var(--chart-3)" },
];

export function getHeatmapColumns(): HeatmapColumn[] {
  const weeks = 20;
  const start = new Date("2026-07-26T00:00:00");
  return Array.from({ length: weeks }, (_, w) => {
    const bins = Array.from({ length: 7 }, (_, d) => {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const isWeekend = d === 0 || d === 6;
      const raw = seeded(w * 7 + d + 500);
      const count = isWeekend
        ? raw > 0.65
          ? Math.round(raw * 6)
          : 0
        : Math.round(raw * 14);
      return { bin: d, count, date };
    });
    return { bin: w, bins };
  });
}

export const FUNNEL_DATA: FunnelStage[] = [
  { label: "Visitantes", value: 48200, color: "var(--chart-1)" },
  { label: "Cadastro", value: 21400, color: "var(--chart-2)" },
  { label: "Ativação", value: 12800, color: "var(--chart-3)" },
  { label: "Assinatura", value: 5940, color: "var(--chart-1)" },
];

export const SANKEY_DATA: SankeyData = {
  nodes: [
    { name: "Orgânico", category: "source" },
    { name: "Direto", category: "source" },
    { name: "API / SDK", category: "source" },
    { name: "Landing", category: "landing" },
    { name: "Docs", category: "landing" },
    { name: "Checkout", category: "outcome" },
    { name: "Retenção", category: "outcome" },
  ],
  links: [
    { source: 0, target: 3, value: 42 },
    { source: 0, target: 4, value: 24 },
    { source: 1, target: 3, value: 28 },
    { source: 2, target: 4, value: 36 },
    { source: 3, target: 5, value: 46 },
    { source: 3, target: 6, value: 24 },
    { source: 4, target: 5, value: 22 },
    { source: 4, target: 6, value: 38 },
  ],
};
