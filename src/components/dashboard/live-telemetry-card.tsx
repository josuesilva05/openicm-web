"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Grid } from "@/components/charts/grid";
import { LiveLine } from "@/components/charts/live-line";
import {
  LiveLineChart,
  type LiveLinePoint,
} from "@/components/charts/live-line-chart";
import { LiveXAxis } from "@/components/charts/live-x-axis";
import { LiveYAxis } from "@/components/charts/live-y-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function buildInitialStream(): LiveLinePoint[] {
  const now = Math.floor(Date.now() / 1000);
  return Array.from({ length: 28 }, (_, i) => {
    const time = now - (28 - i);
    const value = Math.round(52 + Math.sin(i * 0.45) * 18 + Math.cos(i * 0.25) * 8);
    return { time, value };
  });
}

export function LiveTelemetryCard() {
  const [paused, setPaused] = useState(false);
  const [stream, setStream] = useState<LiveLinePoint[]>(() => buildInitialStream());
  const latest = stream[stream.length - 1]?.value ?? 52;

  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = window.setInterval(() => {
      setStream((prev) => {
        const last = prev[prev.length - 1];
        const now = Math.floor(Date.now() / 1000);
        const nextTime = last && now <= last.time ? last.time + 1 : now;
        const drift = (Math.random() - 0.48) * 14;
        const base = last ? last.value : 55;
        const nextVal = Math.max(18, Math.min(94, Math.round(base + drift)));
        return [...prev.slice(-120), { time: nextTime, value: nextVal }];
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <Card className="flex flex-col border-border/80">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold">
              Telemetria em Tempo Real
            </CardTitle>
            <Badge
              variant={paused ? "secondary" : "default"}
              className="gap-1.5 text-[11px]"
            >
              <span
                className={`size-1.5 rounded-full ${
                  paused ? "bg-muted-foreground" : "animate-pulse bg-emerald-400"
                }`}
              />
              {paused ? "Pausado" : "Live"}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Streaming contínuo de CPU / vazão via <code className="text-xs">LiveLineChart</code>.
          </CardDescription>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setPaused((p) => !p)}
          className="h-8 gap-1.5 px-2.5 text-xs"
        >
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          {paused ? "Retomar" : "Pausar"}
        </Button>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between pt-0">
        <div className="mb-2 flex items-baseline gap-2">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">
            {latest}%
          </span>
          <span className="text-xs text-muted-foreground">carga instantânea</span>
        </div>

        <div className="h-64 w-full">
          <LiveLineChart
            data={stream}
            value={latest}
            window={28}
            paused={paused}
            exaggerate
            margin={{ top: 12, right: 12, bottom: 28, left: 38 }}
            className="h-full w-full"
          >
            <Grid horizontal numTicksRows={3} />
            <LiveLine
              dataKey="value"
              stroke="var(--chart-3)"
              strokeWidth={2.2}
              fill
            />
            <LiveXAxis />
            <LiveYAxis />
            <ChartTooltip />
          </LiveLineChart>
        </div>
      </CardContent>
    </Card>
  );
}
