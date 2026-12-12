"use client";

import { ArrowUpRight } from "lucide-react";
import {
  AreaSparkline,
  BarSparkline,
  LineSparkline,
  useSparklineHover,
} from "@/components/charts/sparkline";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { KpiCardConfig, SparklinePoint } from "../data/dashboard-data";

function formatMetricValue(val: number, unit: string): string {
  if (unit === "%") {
    return `${val.toFixed(2)}%`;
  }
  if (unit === "k") {
    return `${val.toFixed(1)}k`;
  }
  if (unit === "ms") {
    return `${Math.round(val)} ms`;
  }
  return Math.round(val).toLocaleString("pt-BR");
}

function KpiSparklineCard({ card }: { card: KpiCardConfig }) {
  const hover = useSparklineHover<SparklinePoint>();
  const latest = card.data[card.data.length - 1];
  const active = hover.datum ?? latest;

  return (
    <Card className="overflow-hidden border-border/80 transition-colors hover:border-border">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardDescription className="text-xs font-medium uppercase tracking-wider">
              {card.title}
            </CardDescription>
            <CardTitle className="mt-1.5 flex items-baseline gap-2 text-2xl font-semibold tabular-nums tracking-tight">
              <span>{active ? formatMetricValue(active.value, card.unit) : "—"}</span>
              {hover.datum && (
                <span className="text-xs font-normal text-muted-foreground">
                  {hover.datum.label}
                </span>
              )}
            </CardTitle>
          </div>
          <Badge variant="secondary" className="gap-0.5 font-mono text-[11px]">
            <ArrowUpRight className="size-3" />
            {card.delta}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-1">
        <div className="h-11 w-full">
          {card.variant === "area" && (
            <AreaSparkline
              data={card.data}
              dataKey="value"
              height={44}
              color={card.color}
              fill="gradient"
              fillOpacity={0.28}
              strokeWidth={2}
              endDot
              {...hover.sparklineProps}
            />
          )}
          {card.variant === "line" && (
            <LineSparkline
              data={card.data}
              dataKey="value"
              height={44}
              color={card.color}
              strokeWidth={2}
              endDot
              {...hover.sparklineProps}
            />
          )}
          {card.variant === "bar" && (
            <BarSparkline
              data={card.data}
              dataKey="value"
              height={44}
              color={card.color}
              barGap={2}
              barRadius={3}
              {...hover.sparklineProps}
            />
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{card.subtitle}</p>
      </CardContent>
    </Card>
  );
}

export function KpiSparklines({ cards }: { cards: KpiCardConfig[] }) {
  return (
    <section
      aria-label="Indicadores com sparklines interativos"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => (
        <KpiSparklineCard key={card.id} card={card} />
      ))}
    </section>
  );
}
