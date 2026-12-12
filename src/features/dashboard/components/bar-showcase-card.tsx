"use client";

import { useId, useState } from "react";
import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import {
  BarDepthBack,
  BarDepthFront,
  BarPulse,
} from "@/components/charts/bar-depth";
import { BarLollipop } from "@/components/charts/bar-lollipop";
import { BarColumnTrack, BarSquares } from "@/components/charts/bar-squares";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { BarYAxis } from "@/components/charts/bar-y-axis";
import { Grid } from "@/components/charts/grid";
import { PatternPreset } from "@/components/charts/pattern-preset";
import { ChartTooltip } from "@/components/charts/tooltip";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChannelBarPoint } from "../data/dashboard-data";

interface BarShowcaseCardProps {
  data: ChannelBarPoint[];
  isLoading: boolean;
  revealSignature: string;
}

type BarMode = "glass3d" | "squircle" | "lollipop";

export function BarShowcaseCard({
  data,
  isLoading,
  revealSignature,
}: BarShowcaseCardProps) {
  const [mode, setMode] = useState<BarMode>("glass3d");
  const uid = useId().replace(/:/g, "");

  return (
    <Card className="flex flex-col border-border/80">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold">
              Engajamento por Canal
            </CardTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              BarChart
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Alterne entre barras 3D Glass, colunas segmentadas Squircle e Lollipop.
          </CardDescription>
        </div>

        <Tabs
          value={mode}
          onValueChange={(v) => setMode(v as BarMode)}
          className="w-fit"
        >
          <TabsList className="h-8">
            <TabsTrigger value="glass3d" className="px-2.5 text-xs">
              3D Glass
            </TabsTrigger>
            <TabsTrigger value="squircle" className="px-2.5 text-xs">
              Squircle
            </TabsTrigger>
            <TabsTrigger value="lollipop" className="px-2.5 text-xs">
              Lollipop
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        {mode === "glass3d" && (
          <div className="h-72 w-full">
            <BarChart
              data={data}
              xDataKey="month"
              status={isLoading ? "loading" : "ready"}
              revealSignature={`${revealSignature}-glass`}
              aspectRatio="auto"
              className="h-full w-full"
              margin={{ top: 16, right: 12, bottom: 36, left: 42 }}
            >
              <Grid horizontal numTicksRows={4} />
              <BarDepthBack color="var(--chart-1)" dataKey="mobile" />
              <Bar
                dataKey="mobile"
                fill="var(--chart-1)"
                lineCap={4}
                perspective
              />
              <BarDepthFront dataKey="mobile" />
              <BarPulse
                dataKey="mobile"
                activeIndex={Math.max(0, data.length - 1)}
              />
              <BarYAxis />
              <BarXAxis />
              <ChartTooltip
                showCrosshair={false}
                showDots={false}
                rows={(point) => [
                  {
                    color: "var(--chart-1)",
                    label: "Mobile",
                    value: `${point.mobile ?? 0}k`,
                  },
                ]}
              />
            </BarChart>
          </div>
        )}

        {mode === "squircle" && (
          <div className="h-72 w-full">
            <BarChart
              data={data}
              xDataKey="month"
              status={isLoading ? "loading" : "ready"}
              revealSignature={`${revealSignature}-squircle`}
              squareSnap={{ squareGap: 3, groupGap: 4 }}
              aspectRatio="auto"
              className="h-full w-full"
              margin={{ top: 16, right: 12, bottom: 36, left: 42 }}
            >
              <PatternPreset
                color="var(--chart-grid)"
                id={`${uid}-track`}
                preset="diagonal-up"
              />
              <BarColumnTrack
                fill={`url(#${uid}-track)`}
                groupGap={4}
                opacity={0.65}
                squareGap={3}
                squareRadius={0.25}
              />
              <PatternPreset
                color="var(--chart-3)"
                id={`${uid}-web`}
                preset="diagonal-up"
              />
              <BarSquares
                dataKey="web"
                fill={`url(#${uid}-web)`}
                stroke="var(--chart-3)"
                groupGap={4}
                squareGap={3}
                squareRadius={0.25}
              />
              <BarSquares
                dataKey="mobile"
                fill="var(--chart-1)"
                groupGap={4}
                squareGap={3}
                squareRadius={0.25}
              />
              <BarYAxis />
              <BarXAxis />
              <ChartTooltip
                dotColor="color-mix(in oklch, var(--chart-tooltip-foreground) 75%, transparent)"
                dotRadiusFraction={0.25}
                dotStrokeWidth={1}
                dotVariant="ring"
                showCrosshair={false}
                rows={(point) => [
                  {
                    color: "var(--chart-3)",
                    label: "Web",
                    value: `${point.web ?? 0}k`,
                  },
                  {
                    color: "var(--chart-1)",
                    label: "Mobile",
                    value: `${point.mobile ?? 0}k`,
                  },
                ]}
              />
            </BarChart>
          </div>
        )}

        {mode === "lollipop" && (
          <div className="h-72 w-full">
            <BarChart
              data={data}
              xDataKey="month"
              status={isLoading ? "loading" : "ready"}
              revealSignature={`${revealSignature}-lollipop`}
              aspectRatio="auto"
              className="h-full w-full"
              margin={{ top: 16, right: 12, bottom: 36, left: 42 }}
            >
              <Grid horizontal numTicksRows={4} />
              <BarLollipop
                dataKey="web"
                fill="var(--chart-3)"
              />
              <BarLollipop
                dataKey="mobile"
                fill="var(--chart-1)"
              />
              <BarYAxis />
              <BarXAxis />
              <ChartTooltip
                showCrosshair={false}
                rows={(point) => [
                  {
                    color: "var(--chart-3)",
                    label: "Web",
                    value: `${point.web ?? 0}k`,
                  },
                  {
                    color: "var(--chart-1)",
                    label: "Mobile",
                    value: `${point.mobile ?? 0}k`,
                  },
                ]}
              />
            </BarChart>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
