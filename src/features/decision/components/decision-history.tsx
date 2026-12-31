"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  History,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

type HistoryAction =
  | "CREATED"
  | "UPDATED"
  | "NOTES_UPDATED"
  | "SCORES_UPDATED"
  | "STATUS_CHANGED"
  | string;

type HistoryEntry = {
  id: string;
  action: HistoryAction;
  description: string;
  metadata: unknown;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
  };
};

type DecisionHistoryProps = {
  decisionId: string;
};

type HistoryResponse = {
  history: HistoryEntry[];
  total: number;
};

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getArrayCount(
  metadata: Record<string, unknown>,
  key: string
): number {
  const value = metadata[key];

  return Array.isArray(value) ? value.length : 0;
}

function getMetadataDetails(
  action: HistoryAction,
  metadata: unknown
): string[] {
  if (!isRecord(metadata)) return [];

  if (action === "CREATED") {
    const details: string[] = [];

    if (typeof metadata.optionsCount === "number") {
      details.push(`${metadata.optionsCount} options`);
    }

    if (typeof metadata.criteriaCount === "number") {
      details.push(`${metadata.criteriaCount} criteria`);
    }

    return details;
  }

  if (action === "STATUS_CHANGED") {
    if (
      typeof metadata.from === "string" &&
      typeof metadata.to === "string"
    ) {
      return [
        `Status changed from ${metadata.from.replaceAll("_", " ").toLowerCase()} to ${metadata.to.replaceAll("_", " ").toLowerCase()}.`,
      ];
    }

    return [];
  }

  if (action === "SCORES_UPDATED") {
    if (typeof metadata.changedCount === "number") {
      return [
        `${metadata.changedCount} score${metadata.changedCount === 1 ? "" : "s"} changed.`,
      ];
    }

    return [];
  }

  if (action === "UPDATED") {
    const details: string[] = [];

    if (
      typeof metadata.title === "object" &&
      metadata.title !== null
    ) {
      details.push("Decision title changed");
    }

    const changes = [
      ["optionsAdded", "options added"],
      ["optionsRemoved", "options removed"],
      ["optionsRenamed", "options renamed"],
      ["criteriaAdded", "criteria added"],
      ["criteriaRemoved", "criteria removed"],
      ["criteriaRenamed", "criteria renamed"],
      ["weightChanged", "criterion weights changed"],
    ] as const;

    for (const [key, label] of changes) {
      const count = getArrayCount(metadata, key);

      if (count > 0) {
        details.push(`${count} ${label}`);
      }
    }

    return details;
  }

  return [];
}

function getActionIcon(action: HistoryAction) {
  switch (action) {
    case "CREATED":
      return Sparkles;
    case "UPDATED":
      return Activity;
    case "NOTES_UPDATED":
      return FileText;
    case "SCORES_UPDATED":
      return SlidersHorizontal;
    case "STATUS_CHANGED":
      return CheckCircle2;
    default:
      return History;
  }
}

function getActionLabel(action: HistoryAction): string {
  switch (action) {
    case "CREATED":
      return "Decision created";
    case "UPDATED":
      return "Decision updated";
    case "NOTES_UPDATED":
      return "Notes updated";
    case "SCORES_UPDATED":
      return "Scores updated";
    case "STATUS_CHANGED":
      return "Status changed";
    default:
      return "Activity";
  }
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function DecisionHistory({
  decisionId,
}: DecisionHistoryProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [status, setStatus] = useState<
    "loading" | "success" | "error"
  >("loading");

  const fetchHistory = useCallback(async () => {
    setStatus("loading");

    try {
      const response = await fetch(
        `/api/decision/${decisionId}/history`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data: HistoryResponse | null =
        await response.json().catch(() => null);

      if (!response.ok || !Array.isArray(data?.history)) {
        throw new Error("Failed to load decision history.");
      }

      setHistory(data.history);
      setStatus("success");
    } catch (error) {
      console.error("Failed to load decision history:", error);
      setStatus("error");
    }
  }, [decisionId]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <History
              className="size-5 text-primary"
              aria-hidden="true"
            />
            Decision History
          </CardTitle>

          <p className="mt-1 text-sm text-muted-foreground">
            A timeline of changes made to this decision.
          </p>
        </div>

        {status !== "loading" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchHistory()}
            aria-label="Refresh decision history"
          >
            <RefreshCw className="size-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {status === "loading" && (
          <div
            className="flex items-center justify-center gap-3 py-10 text-sm text-muted-foreground"
            aria-live="polite"
          >
            <Loader2 className="size-5 animate-spin" />
            Loading decision history...
          </div>
        )}

        {status === "error" && (
          <div
            className="flex flex-col items-center rounded-xl border border-destructive/20 bg-destructive/5 px-5 py-8 text-center"
            role="alert"
          >
            <AlertCircle className="size-8 text-destructive" />

            <p className="mt-3 font-medium text-foreground">
              Unable to load history
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Something went wrong while loading the activity timeline.
            </p>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => void fetchHistory()}
            >
              <RefreshCw className="mr-2 size-4" />
              Try again
            </Button>
          </div>
        )}

        {status === "success" && history.length === 0 && (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-muted/20 px-5 py-10 text-center">
            <Clock3 className="size-8 text-muted-foreground" />

            <p className="mt-3 font-medium text-foreground">
              No activity yet
            </p>

            <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
              Changes made to this decision will appear here.
            </p>
          </div>
        )}

        {status === "success" && history.length > 0 && (
          <ol className="relative space-y-0">
            {history.map((entry, index) => {
              const Icon = getActionIcon(entry.action);
              const details = getMetadataDetails(
                entry.action,
                entry.metadata
              );

              return (
                <li
                  key={entry.id}
                  className="relative flex gap-4 pb-7 last:pb-0"
                >
                  {index !== history.length - 1 && (
                    <span
                      className="absolute left-[15px] top-9 h-[calc(100%-1.5rem)] w-px bg-border"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-primary">
                    <Icon
                      className="size-4"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="font-semibold text-foreground">
                        {getActionLabel(entry.action)}
                      </h3>

                      <time
                        dateTime={entry.createdAt}
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        {formatDate(entry.createdAt)}
                      </time>
                    </div>

                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {entry.description}
                    </p>

                    {details.length > 0 && (
                      <ul className="mt-3 space-y-1.5 rounded-lg bg-muted/40 px-3 py-2.5">
                        {details.map((detail) => (
                          <li
                            key={detail}
                            className="text-xs text-muted-foreground"
                          >
                            {detail}
                          </li>
                        ))}
                      </ul>
                    )}

                    <p className="mt-2 text-xs text-muted-foreground">
                      By{" "}
                      <span className="font-medium text-foreground">
                        {entry.user?.name?.trim() || "Account user"}
                      </span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {status === "success" && history.length === 100 && (
          <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            Showing the 100 most recent activities.
          </p>
        )}
      </CardContent>
    </Card>
  );
}