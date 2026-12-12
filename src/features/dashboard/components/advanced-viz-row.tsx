"use client";

import { useMemo, useState } from "react";
import { FunnelChart } from "@/components/charts/funnel-chart";
import {
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
} from "@/components/charts/heatmap";
import {
  SankeyChart,
  SankeyLink,
  SankeyNode,
  SankeyTooltip,
} from "@/components/charts/sankey";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FUNNEL_DATA,
  getHeatmapColumns,
  SANKEY_DATA,
} from "../data/dashboard-data";

export function AdvancedVizRow({
  isLoading,
  revealSignature,
}: {
  isLoading: boolean;
  revealSignature: string;
}) {
  const [flowMode, setFlowMode] = useState<"funnel" | "sankey">("funnel");
  const heatmapData = useMemo(() => getHeatmapColumns(), []);

  return (
    <section
      aria-label="Visualizações avançadas de intensidade e fluxo"
      className="grid gap-4 lg:grid-cols-12"
    >
      {/* Heatmap */}
      <Card className="flex flex-col border-border/80 lg:col-span-6">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">
              Atividade de Deploys &amp; Eventos
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              HeatmapChart
            </Badge>
          </div>
          <CardDescription>
            Grade calendário de 20 semanas com legenda interativa e tooltip por célula.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
          <HeatmapInteractionProvider>
            <HeatmapInteractionBoundary className="flex flex-col gap-3">
              <div className="w-full overflow-x-auto">
                <HeatmapChart
                  data={heatmapData}
                  layout="fluid"
                  status={isLoading ? "loading" : "ready"}
                  revealSignature={revealSignature}
                  margin={{ top: 24, right: 8, bottom: 8, left: 32 }}
                  className="w-full"
                >
                  <HeatmapXAxis />
                  <HeatmapYAxis />
                  <HeatmapCells />
                  <HeatmapTooltip />
                </HeatmapChart>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">
                  Passe o mouse nos níveis para destacar
                </span>
                <HeatmapLegend />
              </div>
            </HeatmapInteractionBoundary>
          </HeatmapInteractionProvider>
        </CardContent>
      </Card>

      {/* Funnel & Sankey */}
      <Card className="flex flex-col border-border/80 lg:col-span-6">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold">
                Conversão &amp; Fluxo de Rotas
              </CardTitle>
              <Badge variant="outline" className="text-[11px] font-normal">
                {flowMode === "funnel" ? "FunnelChart" : "SankeyChart"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              {flowMode === "funnel"
                ? "Funil em camadas com transições suaves e percentuais automáticos."
                : "Diagrama Sankey mapeando origem, rotas e destino dos usuários."}
            </CardDescription>
          </div>

          <Tabs
            value={flowMode}
            onValueChange={(v) => setFlowMode(v as "funnel" | "sankey")}
            className="w-fit"
          >
            <TabsList className="h-8">
              <TabsTrigger value="funnel" className="px-2.5 text-xs">
                Funil
              </TabsTrigger>
              <TabsTrigger value="sankey" className="px-2.5 text-xs">
                Sankey
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="flex flex-1 items-center pt-0">
          {flowMode === "funnel" ? (
            <div className="h-64 w-full">
              <FunnelChart
                key={`funnel-${revealSignature}`}
                data={FUNNEL_DATA}
                orientation="horizontal"
                edges="curved"
                layers={3}
                showLabels
                showPercentage
                showValues
                className="h-full w-full"
              />
            </div>
          ) : (
            <div className="h-64 w-full">
              <SankeyChart
                data={SANKEY_DATA}
                revealSignature={revealSignature}
                aspectRatio="auto"
                margin={{ top: 16, right: 92, bottom: 16, left: 92 }}
                className="h-full w-full"
              >
                <SankeyLink />
                <SankeyNode />
                <SankeyTooltip />
              </SankeyChart>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
