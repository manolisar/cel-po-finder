import { parseFileBuffers, type FileBufferInput } from './parseWorkbooks';

self.onmessage = (ev: MessageEvent<{ id: number; files: FileBufferInput[] }>) => {
  const { id, files } = ev.data;
  try {
    const result = parseFileBuffers(files);
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
