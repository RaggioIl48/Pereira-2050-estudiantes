import { useEffect } from "react";
import { addAfterEffect, addEffect, useThree, type RootState } from "@react-three/fiber";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { useTrafficStore } from "../../state/trafficStore";
import { useWorldStore } from "../../state/worldStore";

/** True when the page was opened with `?perf=1` (measurement harness only). */
export function perfProbeEnabled(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("perf") === "1";
}

/** Per-frame samples while `recording` is on: main-thread time of the R3F loop and its GPU time. */
export interface FrameTiming {
  recording: boolean;
  cpu: number[];
  gpu: number[];
}

declare global {
  interface Window {
    __pereiraPerf?: {
      state: () => RootState;
      timing: FrameTiming;
      stores: {
        editor: typeof useEditorStore;
        project: typeof useProjectStore;
        traffic: typeof useTrafficStore;
        world: typeof useWorldStore;
      };
    };
  }
}

/**
 * Read access for `scripts/evidence/perf-2050.mjs`, the same in the dev server and in a production
 * build. Mounted only with `?perf=1`: it exposes the R3F state and the stores, and times each frame
 * of the R3F loop between its global before/after effects (CPU) and with a GPU timer query around
 * the same span when the browser has `EXT_disjoint_timer_query_webgl2`. It changes nothing in the scene.
 */
export const PerfProbe: React.FC = () => {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const timing: FrameTiming = { recording: false, cpu: [], gpu: [] };
    const gl = get().gl.getContext() as WebGL2RenderingContext;
    const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
    const pending: WebGLQuery[] = [];
    let start = 0;
    let open: WebGLQuery | null = null;

    const before = addEffect(() => {
      if (ext) {
        // Results arrive a few frames late.
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
          const query = pending.shift()!;
          const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
          const ns = gl.getQueryParameter(query, gl.QUERY_RESULT) as number;
          gl.deleteQuery(query);
          if (!disjoint && timing.recording) timing.gpu.push(ns / 1e6);
        }
        open = pending.length < 8 ? gl.createQuery() : null;
        if (open) gl.beginQuery(ext.TIME_ELAPSED_EXT, open);
      }
      start = performance.now();
    });
    const after = addAfterEffect(() => {
      if (timing.recording) timing.cpu.push(performance.now() - start);
      if (ext && open) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push(open);
        open = null;
      }
    });

    window.__pereiraPerf = {
      state: get,
      timing,
      stores: { editor: useEditorStore, project: useProjectStore, traffic: useTrafficStore, world: useWorldStore },
    };
    return () => {
      before();
      after();
      pending.forEach((query) => gl.deleteQuery(query));
      delete window.__pereiraPerf;
    };
  }, [get]);
  return null;
};
