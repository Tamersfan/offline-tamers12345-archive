import { ALL_FORMATS, EncodedPacketSink, Input, UrlSource } from './vendor/mediabunny/mediabunny-1.62.0.min.js';

const packetOptions = { metadataOnly: true };
const epsilon = 0.00001;

export async function openFrameIndex(url) {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new UrlSource(url, {
      maxCacheSize: 8 * 1024 * 1024,
      getRetryDelay: () => null,
    }),
  });

  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('The source has no video track.');
    const sink = new EncodedPacketSink(track);
    const packetAt = timestamp => sink.getPacket(timestamp, packetOptions);

    async function adjacentFrame(time, direction, duration) {
      const current = await packetAt(time + epsilon) || await sink.getFirstPacket(packetOptions);
      if (!current) return null;

      const start = current.timestamp;
      if (direction < 0) {
        const previous = await packetAt(start - epsilon);
        return previous?.timestamp ?? null;
      }

      // The next packet in decode order may be a later displayed frame.
      // Bracket the next presentation timestamp, then check for intervening frames.
      let distance = Math.max(current.duration || 0, 1 / 60);
      let candidate;
      for (;;) {
        const upper = Math.min(duration + epsilon, start + distance + epsilon);
        candidate = await packetAt(upper);
        if (candidate && candidate.timestamp > start + epsilon) break;
        if (upper >= duration) return null;
        distance *= 2;
      }

      const predecessor = await packetAt(candidate.timestamp - epsilon);
      if (!predecessor || predecessor.timestamp <= start + epsilon) return candidate.timestamp;

      let lower = start;
      let upper = candidate.timestamp;
      while (upper - lower > epsilon * 2) {
        const middle = (lower + upper) / 2;
        const packet = await packetAt(middle);
        if (packet && packet.timestamp > start + epsilon) {
          candidate = packet;
          upper = middle;
        } else {
          lower = middle;
        }
      }
      return candidate.timestamp;
    }

    return { adjacentFrame, dispose: () => input.dispose() };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
