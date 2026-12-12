"use client";

import { useState } from "react";
import { Area, AreaChart } from "@/components/charts/area-chart";
import { Background } from "@/components/charts/background";
import { ChartBrush } from "@/components/charts/chart-brush";
import { ChartBrushLayout } from "@/components/charts/chart-brush-layout";
import {
  Legend,
  LegendItem,
  LegendLabel,
  LegendMarker,
  LegendValue,
} from "@/components/charts/legend";
import { ChartTooltip } from "@/components/charts/tooltip";
import { TrendLine } from "@/components/charts/trend-line";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TrafficPoint } from "../data/dashboard-data";

interface TrafficOverviewCardProps {
  data: TrafficPoint[];
  isLoading: boolean;
  revealSignature: string;
}

export function TrafficOverviewCard({
  data,
  isLoading,
  revealSignature,
}: TrafficOverviewCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const latest = data[data.length - 1];
  const legendItems = [
    {
      label: "Requisições",
      value: latest?.requests ?? 0,
      color: "var(--chart-1)",
    },
    {
      label: "Conversões",
      value: latest?.conversions ?? 0,
      color: "var(--chart-3)",
    },
  ];

  return (
    <Card className="flex flex-col border-border/80">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold">
              Tráfego &amp; Conversões com Brush Zoom
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              AreaChart + TrendLine + Brush
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Arraste a faixa inferior para dar zoom no intervalo temporal. Inclui linha de tendência linear.
          </CardDescription>
        </div>

        <Legend
          items={legendItems}
          hoveredIndex={hoveredIndex}
          onHoverChange={setHoveredIndex}
          className="flex flex-row flex-wrap items-center gap-4 border-0 bg-transparent p-0 shadow-none"
        >
          <LegendItem className="flex items-center gap-2 text-xs">
            <LegendMarker />
            <LegendLabel className="text-muted-foreground" />
            <LegendValue className="font-mono font-medium tabular-nums" />
          </LegendItem>
        </Legend>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        <ChartBrushLayout
          data={data}
          xDataKey="date"
          enabled={!isLoading}
          height={48}
          className="flex flex-col gap-3"
          brushStrip={(layout) => (
            <div className="h-12 w-full overflow-hidden rounded-lg border bg-muted/30">
              <AreaChart
                data={data}
                aspectRatio="auto"
                className="h-full w-full"
                margin={{ top: 6, right: 8, bottom: 6, left: 8 }}
                animationDuration={500}
              >
                <Area
                  dataKey="requests"
                  fill="var(--chart-1)"
                  stroke="var(--chart-1)"
                  fillOpacity={0.22}
                  strokeWidth={1.5}
                  showHighlight={false}
                />
                <ChartBrush
                  selection={layout.brushSelection}
                  onSelectionChange={layout.onBrushSelectionChange}
                />
              </AreaChart>
            </div>
          )}
        >
          {(layout) => (
            <div className="h-72 w-full">
              <AreaChart
                data={data}
                xDomain={layout.xDomain}
                xDomainSlotCount={layout.xDomainSlotCount}
                status={isLoading ? "loading" : "ready"}
                revealSignature={revealSignature}
                aspectRatio="auto"
                className="h-full w-full"
                margin={{ top: 16, right: 16, bottom: 32, left: 48 }}
              >
                <Background pattern="dots" opacity={0.75} />
                <Area
                  dataKey="requests"
                  fill="var(--chart-1)"
                  stroke="var(--chart-1)"
                  fillOpacity={0.28}
                  strokeWidth={2}
                />
                <Area
                  dataKey="conversions"
                  fill="var(--chart-3)"
                  stroke="var(--chart-3)"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <TrendLine
                  dataKey="requests"
                  stroke="var(--chart-2)"
                  strokeStyle="dashed"
                  strokeWidth={1.75}
                />
                <YAxis numTicks={4} />
                <XAxis numTicks={5} />
                <ChartTooltip
                  rows={(point) => [
                    {
                      color: "var(--chart-1)",
                      label: "Requisições",
                      value: Number(point.requests ?? 0).toLocaleString("pt-BR"),
                    },
                    {
                      color: "var(--chart-3)",
                      label: "Conversões",
                      value: Number(point.conversions ?? 0).toLocaleString("pt-BR"),
                    },
                  ]}
                />
              </AreaChart>
            </div>
          )}
        </ChartBrushLayout>
      </CardContent>
    </Card>
  );
}
