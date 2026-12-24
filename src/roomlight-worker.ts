// Works out the light in the rooms next to the page, so that nothing stutters (roomlight-trace.ts).
import { Tracer, type TraceJob } from './roomlight-trace';

const self_ = self as unknown as { onmessage: (e: MessageEvent<TraceJob>) => void; postMessage(m: unknown, t: Transferable[]): void };
self_.onmessage = ({ data }) => {
  const t = new Tracer(data);
  t.run((grid, done) => self_.postMessage({ id: data.id, grid, away: t.away, across: t.across, done }, [grid.buffer]));
};
