/**
 * Fetches a file for the rooms and doesn't give up on a weak connection: a dropped, stalled or
 * refused file is asked for again, sooner at first and then every quarter of a minute, for as long
 * as the page is open. A visitor never has to refresh to get the 3D.
 */
const STALL = 20_000;
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const end = () => { clearTimeout(t); removeEventListener("online", end); signal.removeEventListener("abort", end); done(); };
    const t = setTimeout(end, ms);
    // Back online: no need to sit out the pause.
    addEventListener("online", end);
    signal.addEventListener("abort", end);
  });

export async function load<T>(url: string, signal: AbortSignal, turn: (file: Response) => Promise<T>): Promise<T> {
  let broken = 0;
  for (let go = 0; ; go++) {
    signal.throwIfAborted?.();
    const one = new AbortController(), stop = () => one.abort();
    signal.addEventListener("abort", stop);
    let alive = setTimeout(stop, STALL);
    let arrived = false;
    try {
      // After a file that came broken, skip the copy the browser kept.
      const res = await fetch(url, { signal: one.signal, cache: broken ? "reload" : "default" });
      if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
      const parts: Uint8Array<ArrayBuffer>[] = [];
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        clearTimeout(alive);
        if (done) break;
        parts.push(value);
        alive = setTimeout(stop, STALL);
      }
      arrived = true;
      return await turn(new Response(new Blob(parts, { type: res.headers.get("content-type") ?? "" })));
    } catch (e) {
      if (signal.aborted) throw e;
      // It arrived whole and still can't be read: a few tries, then it really is broken.
      if (arrived && ++broken > 3) throw e;
    } finally {
      clearTimeout(alive);
      signal.removeEventListener("abort", stop);
    }
    await wait(Math.min(15_000, 400 * 2 ** go), signal);
  }
}
