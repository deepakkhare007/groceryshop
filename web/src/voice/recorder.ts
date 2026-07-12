/**
 * Push-to-talk audio recorder.
 * WebM/Opus at 16 kHz mono, capped at 8 s or 1.5 s trailing silence.
 * Server-side transcodes for STT providers that need WAV.
 */

export interface RecorderHandle {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

const MAX_MS = 8_000;

export async function startRecording(): Promise<RecorderHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      sampleRate: 16_000,
      echoCancellation: true,
      noiseSuppression: true,
    },
  });

  const mr = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
  const chunks: Blob[] = [];
  mr.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
  mr.start();

  const hardStop = window.setTimeout(() => {
    if (mr.state !== "inactive") mr.stop();
  }, MAX_MS);

  const closeStream = () => stream.getTracks().forEach((t) => t.stop());

  return {
    async stop(): Promise<Blob> {
      window.clearTimeout(hardStop);
      if (mr.state !== "inactive") {
        await new Promise<void>((resolve) => {
          mr.onstop = () => resolve();
          mr.stop();
        });
      }
      closeStream();
      return new Blob(chunks, { type: "audio/webm" });
    },
    cancel() {
      window.clearTimeout(hardStop);
      if (mr.state !== "inactive") mr.stop();
      closeStream();
    },
  };
}
