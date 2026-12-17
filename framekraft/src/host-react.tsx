/**
 * @jsxImportSource react
 *
 * framekraft/host-react — the React bridge.
 *
 * React is a HOST for Framekraft stages, not the framework's renderer: this
 * component mounts a StageRuntime into any React tree, so an existing React
 * app can adopt Framekraft one panel-stage at a time (the ecosystem
 * cold-start strategy from the framework redesign). React owns the outer
 * tree; the kernel still decides what the stage shows, where, and why.
 *
 *   import { FramekraftStage } from "framekraft/host-react";
 *   <FramekraftStage stage={consoleStage} height={640} />
 */

import { useEffect, useRef } from "react";
import { mountStage, type StageDefinition, type StageHandle } from "./runtime/stage";

export interface FramekraftStageProps {
  stage: StageDefinition;
  height?: number;
  onReady?: (handle: StageHandle) => void;
}

export function FramekraftStage({ stage, height = 640, onReady }: FramekraftStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    const handle = mountStage(host, stage);
    onReady?.(handle);
    return () => {
      host.replaceChildren();
    };
  }, [stage, onReady]);

  return <div ref={hostRef} style={{ position: "relative", width: "100%", height }} />;
}

export default FramekraftStage;
