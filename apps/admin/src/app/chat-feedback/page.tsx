"use client";

import { useState } from "react";
import { useChatFeedback } from "@/hooks/use-chat-feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/common/loading-skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const RANGES = [7, 30, 90];

export default function ChatFeedbackPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useChatFeedback(days);

  if (isLoading || !data) return <PageSkeleton />;

  const total = data.totals.up + data.totals.down;
  const downPct = total ? Math.round((data.totals.down / total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Chat feedback</h1>
        <div className="flex gap-2">
          {RANGES.map((d) => (
            <Button key={d} size="sm" variant={d === days ? "default" : "outline"} onClick={() => setDays(d)}>
              {d}d
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Thumbs up</CardTitle></CardHeader>
          <CardContent className="text-3xl font-bold">{data.totals.up}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Thumbs down</CardTitle></CardHeader>
          <CardContent className="text-3xl font-bold">{data.totals.down}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Down-vote share</CardTitle></CardHeader>
          <CardContent className="text-3xl font-bold">{downPct}%</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>By tool (most down-votes first)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Tool</TableHead><TableHead>Down</TableHead><TableHead>Up</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {data.byTool.map((r) => (
                  <TableRow key={r.tool}>
                    <TableCell className="font-mono text-xs">{r.tool}</TableCell>
                    <TableCell>{r.down}</TableCell>
                    <TableCell>{r.up}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Down-votes by reason</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Reason</TableHead><TableHead>Count</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {data.byReason.map((r) => (
                  <TableRow key={r.reason}>
                    <TableCell>{r.reason}</TableCell>
                    <TableCell>{r.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent down-votes</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead><TableHead>Tool</TableHead><TableHead>Reason</TableHead>
                <TableHead>Comment</TableHead><TableHead>Locale</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recent.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{new Date(r.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="font-mono text-xs">{r.tools.join(", ") || "-"}</TableCell>
                  <TableCell>{r.reason ?? "-"}</TableCell>
                  <TableCell className="max-w-md truncate">{r.comment ?? ""}</TableCell>
                  <TableCell>{r.locale ?? ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
