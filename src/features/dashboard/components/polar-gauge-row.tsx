"use client";

import { useState } from "react";
import { Gauge } from "@/components/charts/gauge";
import {
  Legend,
  LegendItem,
  LegendLabel,
  LegendMarker,
  LegendProgress,
  LegendValue,
} from "@/components/charts/legend";
import { RadarArea } from "@/components/charts/radar-area";
import { RadarAxis } from "@/components/charts/radar-axis";
import { RadarChart } from "@/components/charts/radar-chart";
import { RadarGrid } from "@/components/charts/radar-grid";
import { RadarLabels } from "@/components/charts/radar-labels";
import { Ring } from "@/components/charts/ring";
import { RingCenter } from "@/components/charts/ring-center";
import { RingChart } from "@/components/charts/ring-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RADAR_DATA, RADAR_METRICS, RING_DATA } from "../data/dashboard-data";

export function PolarGaugeRow({ revealSignature }: { revealSignature: string }) {
  const [score, setScore] = useState(82);
  const [radarHover, setRadarHover] = useState<number | null>(null);
  const [ringHover, setRingHover] = useState<number | null>(null);

  return (
    <section
      aria-label="Visualizações polares e indicadores de capacidade"
      className="grid gap-4 lg:grid-cols-3"
    >
      {/* 1. Interactive Gauge */}
      <Card className="flex flex-col border-border/80">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">
              Saúde do Sistema
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              Gauge
            </Badge>
          </div>
          <CardDescription>
            Dial com zonas de alerta, brilho e ponteiro animado. Ajuste o valor abaixo.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col items-center justify-between gap-4 pt-0">
          <div className="h-52 w-full max-w-[260px]">
            <Gauge
              value={score}
              centerValue={score}
              defaultLabel="score"
              suffix="%"
              totalNotches={72}
              spacing={32}
              notchLengthPercent={52}
              glow
              zones={[
                { from: 0, to: 40, color: "var(--destructive)" },
                { from: 40, to: 75, color: "var(--chart-2)" },
                { from: 75, to: 100, color: "var(--chart-3)" },
              ]}
              zoneDisplay="fill"
              ruler={{
                position: "outside",
                ticks: 20,
                majorEvery: 5,
                highlightActive: true,
              }}
              needle={{ variant: "triangle", tip: "outer" }}
            />
          </div>

          <div className="flex w-full flex-col gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              aria-label="Ajustar pontuação do Gauge"
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
            <div className="flex justify-between gap-1.5">
              {[28, 64, 82, 96].map((preset) => (
                <Button
                  key={preset}
                  variant={score === preset ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setScore(preset)}
                  className="h-7 flex-1 font-mono text-xs"
                >
                  {preset}%
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Radar Chart */}
      <Card className="flex flex-col border-border/80">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">
              Benchmark de Infraestrutura
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              RadarChart
            </Badge>
          </div>
          <CardDescription>
            Comparação multidimensional entre Cluster Primário e Edge CDN.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col items-center justify-between gap-3 pt-0">
          <div className="flex h-56 w-full items-center justify-center">
            <RadarChart
              data={RADAR_DATA}
              metrics={RADAR_METRICS}
              size={224}
              margin={42}
              motionReplayKey={revealSignature}
              hoveredIndex={radarHover}
              onHoverChange={setRadarHover}
            >
              <RadarGrid />
              <RadarAxis />
              <RadarLabels />
              {RADAR_DATA.map((item, idx) => (
                <RadarArea key={item.label} index={idx} />
              ))}
            </RadarChart>
          </div>

          <div className="flex w-full flex-wrap items-center justify-center gap-3">
            {RADAR_DATA.map((item, idx) => {
              const active = radarHover === null || radarHover === idx;
              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setRadarHover(idx)}
                  onMouseLeave={() => setRadarHover(null)}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs transition-opacity ${
                    active ? "opacity-100" : "opacity-45"
                  }`}
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 3. Ring Chart + Linked Legend */}
      <Card className="flex flex-col border-border/80">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">
              Uso por Protocolo
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              RingChart
            </Badge>
          </div>
          <CardDescription>
            Anéis concêntricos sincronizados com a legenda interativa.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col items-center justify-between gap-3 pt-0">
          <div className="flex h-44 w-full items-center justify-center">
            <RingChart
              data={RING_DATA}
              size={176}
              strokeWidth={11}
              ringGap={6}
              baseInnerRadius={42}
              hoveredIndex={ringHover}
              onHoverChange={setRingHover}
            >
              {RING_DATA.map((item, idx) => (
                <Ring key={item.label} index={idx} />
              ))}
              <RingCenter defaultLabel="Requisições" />
            </RingChart>
          </div>

          <Legend
            items={RING_DATA.map((d) => ({
              label: d.label,
              value: d.value,
              maxValue: d.maxValue,
              color: d.color ?? "var(--chart-1)",
            }))}
            hoveredIndex={ringHover}
            onHoverChange={setRingHover}
            className="w-full gap-2 border-0 bg-transparent p-0 shadow-none"
          >
            <LegendItem className="flex flex-col gap-1 rounded-md px-2 py-1 transition-colors hover:bg-muted/50">
              <div className="flex items-center gap-2 text-xs">
                <LegendMarker />
                <LegendLabel className="flex-1 font-medium" />
                <LegendValue className="font-mono text-muted-foreground tabular-nums" />
              </div>
              <LegendProgress />
            </LegendItem>
          </Legend>
        </CardContent>
      </Card>
    </section>
  );
}
