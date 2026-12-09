// Provider ports deliberately have no live or simulated success implementation yet.
export interface ObjectStorage {
  putImmutable(
    key: string,
    bytes: Uint8Array,
    contentType: string,
  ): Promise<{ checksum: string }>;
}
export interface SpeechProvider {
  synthesize(input: {
    text: string;
    voiceId: string;
    modelId: string;
  }): Promise<{ audio: Uint8Array; alignment: unknown }>;
}
export interface StoryboardProvider {
  plan(input: { topic: string }): Promise<unknown>;
}
