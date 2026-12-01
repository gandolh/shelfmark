export interface EmbedRequest {
  modelDir: string;
  texts: readonly string[];
}

export type EmbedReply =
  | { kind: "progress"; done: number }
  | { kind: "vectors"; vectors: Float32Array[] }
  | { kind: "error"; message: string };
