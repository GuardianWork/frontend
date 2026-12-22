import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/services/api";
import {
  getLatestJobScan,
  requestSharedJobScan,
  scanProcessing,
  scanReadError,
  type ScanView,
} from "@/services/jobScans";

interface Analysis {
  scope: string;
  scan: ScanView | null;
  sequence: number;
  loading: boolean;
  error: string;
}

export function useJobScan(
  jobId: number | undefined,
  revisionId: number | undefined,
  version: number | undefined,
  onConflict: (id: number, signal: AbortSignal) => Promise<unknown>,
  editSequence = 0,
) {
  const [asOfDate, setAsOfDate] = useState<string>();
  const scope = `${jobId}:${revisionId}:${version}:${asOfDate ?? "today"}`;
  const [state, setState] = useState<Analysis>();
  const action = useRef<((request: boolean) => void) | undefined>(undefined);
  const latest = useRef({ onConflict, editSequence });
  latest.current = { onConflict, editSequence };
  const saved = Boolean(jobId && revisionId && version !== undefined);

  useEffect(() => {
    if (!jobId || !revisionId || version === undefined) return;
    let active: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let empty = false;
    let readOnly = true;
    let sequence = latest.current.editSequence;

    // Only a user action can switch from observing shared work to requesting it.
    const load = async (request: boolean, background = false) => {
      active?.abort();
      active = new AbortController();
      const { signal } = active;
      clearTimeout(timer);
      empty = false;
      if (!background) {
        setState({ scope, scan: null, sequence, loading: true, error: "" });
      }
      try {
        const read = request ? requestSharedJobScan : getLatestJobScan;
        const scan = await read(jobId, revisionId, version, signal, asOfDate);
        if (signal.aborted) return;
        setState({ scope, scan, sequence, loading: false, error: "" });
        readOnly = scan?.status === "COMPLETED";
        if (scanProcessing(scan)) {
          timer = setTimeout(() => void load(request, true), 2000);
        } else if (!scan) {
          empty = true;
          timer = setTimeout(refreshEmpty, 10000);
        }
      } catch (cause) {
        if (signal.aborted) return;
        readOnly = !request;
        setState({ scope, scan: null, sequence, loading: false, error: scanReadError(cause) });
        if (cause instanceof ApiError && cause.status === 409) {
          await latest.current.onConflict(jobId, signal).catch(() => {});
        }
      }
    };
    function refreshEmpty() {
      if (empty && !document.hidden) void load(false, true);
    }
    action.current = (request) => {
      sequence = latest.current.editSequence;
      void load(request || !readOnly);
    };
    void load(false);
    document.addEventListener("visibilitychange", refreshEmpty);
    return () => {
      action.current = undefined;
      clearTimeout(timer);
      active?.abort();
      document.removeEventListener("visibilitychange", refreshEmpty);
    };
  }, [jobId, revisionId, version, scope, asOfDate]);

  const current = saved && state?.scope === scope ? state : undefined;
  return {
    asOfDate,
    setAsOfDate,
    scan: current?.scan ?? null,
    error: current?.error ?? "",
    requesting: current?.loading ?? saved,
    analyzedSequence: current?.sequence,
    start: () => action.current?.(false),
    rerun: () => action.current?.(true),
  };
}
