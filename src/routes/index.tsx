import { createFileRoute } from "@tanstack/react-router";
import { Loader2, RotateCcw, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { AdvancedVizRow } from "@/features/dashboard/components/advanced-viz-row";
import { BarShowcaseCard } from "@/features/dashboard/components/bar-showcase-card";
import { ComposedCard } from "@/features/dashboard/components/composed-card";
import {
  getChannelBars,
  getComposedSeries,
  getKpiCards,
  getTrafficSeries,
  type PeriodKey,
} from "@/features/dashboard/data/dashboard-data";
import { KpiSparklines } from "@/features/dashboard/components/kpi-sparklines";
import { LiveTelemetryCard } from "@/features/dashboard/components/live-telemetry-card";
import { PolarGaugeRow } from "@/features/dashboard/components/polar-gauge-row";
import { TrafficOverviewCard } from "@/features/dashboard/components/traffic-overview-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [isLoading, setIsLoading] = useState(false);
  const [replayCount, setReplayCount] = useState(0);

  const revealSignature = `${period}-${replayCount}`;

  const kpiCards = useMemo(() => getKpiCards(period), [period]);
  const trafficData = useMemo(() => getTrafficSeries(period), [period]);
  const channelBars = useMemo(() => getChannelBars(period), [period]);
  const composedData = useMemo(() => getComposedSeries(period), [period]);

  return (
    <div className="flex w-full flex-1 flex-col gap-4 p-4">
      {/* Header & Global Showcase Controls */}
      <header className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1 text-xs font-medium">
              <Sparkles className="size-3" />
              Bklit UI Showcase
            </Badge>
            <span className="text-xs text-muted-foreground">
              openicm-web · Telemetria &amp; Analytics
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Capacidades Visuais &amp; Interativas
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Demonstração completa com Sparklines, Área com Brush Zoom, Streaming em Tempo Real,
            Barras 3D Glass / Squircle / Lollipop, Eixo Duplo, Gauge, Radar, Ring, Heatmap, Funil e Sankey.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={period}
            onValueChange={(v) => setPeriod(v as PeriodKey)}
          >
            <TabsList className="h-9">
              <TabsTrigger value="7d" className="px-3 text-xs">
                7 dias
              </TabsTrigger>
              <TabsTrigger value="30d" className="px-3 text-xs">
                30 dias
              </TabsTrigger>
              <TabsTrigger value="90d" className="px-3 text-xs">
                90 dias
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            variant={isLoading ? "default" : "outline"}
            size="sm"
            onClick={() => setIsLoading((prev) => !prev)}
            className="h-9 gap-1.5 text-xs"
          >
            <Loader2 className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
            {isLoading ? "Carregando..." : "Simular Loading"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setReplayCount((c) => c + 1)}
            className="h-9 gap-1.5 text-xs"
          >
            <RotateCcw className="size-3.5" />
            Replay Animações
          </Button>
        </div>
      </header>

      {/* Row 1: Sparkline KPI Cards */}
      <KpiSparklines cards={kpiCards} />

      {/* Row 2: Hero Area + Brush Zoom (8 cols) & Live Streaming (4 cols) */}
      <section
        aria-label="Visão temporal e telemetria ao vivo"
        className="grid gap-4 xl:grid-cols-12"
      >
        <div className="xl:col-span-8">
          <TrafficOverviewCard
            data={trafficData}
            isLoading={isLoading}
            revealSignature={revealSignature}
          />
        </div>
        <div className="xl:col-span-4">
          <LiveTelemetryCard />
        </div>
      </section>

      {/* Row 3: Bar Showcase (3D Glass / Squircle / Lollipop) & Composed Dual Axis */}
      <section
        aria-label="Comparativos em barra e eixo composto"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-6">
          <BarShowcaseCard
            data={channelBars}
            isLoading={isLoading}
            revealSignature={revealSignature}
          />
        </div>
        <div className="lg:col-span-6">
          <ComposedCard
            data={composedData}
            isLoading={isLoading}
            revealSignature={revealSignature}
          />
        </div>
      </section>

      {/* Row 4: Gauge, Radar & Ring */}
      <PolarGaugeRow revealSignature={revealSignature} />

      {/* Row 5: Heatmap & Funnel / Sankey */}
      <AdvancedVizRow
        isLoading={isLoading}
        revealSignature={revealSignature}
      />
    </div>
  );
}
