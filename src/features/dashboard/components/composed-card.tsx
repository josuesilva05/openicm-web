"use client";

import { ComposedChart } from "@/components/charts/composed-chart";
import { Grid } from "@/components/charts/grid";
import { Line } from "@/components/charts/line";
import { SeriesBar } from "@/components/charts/series-bar";
import { ChartTooltip } from "@/components/charts/tooltip";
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
import type { ComposedPoint } from "../data/dashboard-data";

interface ComposedCardProps {
  data: ComposedPoint[];
  isLoading: boolean;
  revealSignature: string;
}

export function ComposedCard({
  data,
  isLoading,
  revealSignature,
}: ComposedCardProps) {
  return (
    <Card className="flex flex-col border-border/80">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle className="text-base font-semibold">
            Vazão vs Latência (Eixo Duplo)
          </CardTitle>
          <Badge variant="outline" className="text-[11px] font-normal">
            ComposedChart
          </Badge>
        </div>
        <CardDescription>
          Combina <code className="text-xs">SeriesBar</code> (req/s) e{" "}
          <code className="text-xs">Line</code> (latência ms) na mesma linha do tempo.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        <div className="h-72 w-full">
          <ComposedChart
            data={data}
            status={isLoading ? "loading" : "ready"}
            revealSignature={revealSignature}
            aspectRatio="auto"
            className="h-full w-full"
            margin={{ top: 16, right: 44, bottom: 36, left: 48 }}
          >
            <Grid horizontal numTicksRows={4} />
            <SeriesBar
              dataKey="throughput"
              yAxisId="left"
              fill="var(--chart-1)"
            />
            <Line
              dataKey="latencyMs"
              yAxisId="right"
              stroke="var(--chart-3)"
              strokeWidth={2.5}
              fadeEdges={false}
            />
            <YAxis yAxisId="left" numTicks={4} />
            <YAxis
              yAxisId="right"
              orientation="right"
              numTicks={4}
              formatValue={(v) => `${Math.round(v)}ms`}
            />
            <XAxis numTicks={5} />
            <ChartTooltip
              rows={(point) => [
                {
                  color: "var(--chart-1)",
                  label: "Vazão",
                  value: `${Number(point.throughput ?? 0).toLocaleString("pt-BR")} req/s`,
                },
                {
                  color: "var(--chart-3)",
                  label: "Latência",
                  value: `${point.latencyMs ?? 0} ms`,
                },
              ]}
            />
          </ComposedChart>
        </div>
      </CardContent>
    </Card>
  );
}
