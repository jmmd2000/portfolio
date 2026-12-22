import { z } from "zod";

export const musicSearchSchema = z.object({ query: z.string().trim().min(1).max(200) });

const musicResultSchema = z.object({
  /** In the words Spotify's links and an article's tags use. A track is a song */
  kind: z.enum(["album", "track"]),
  id: z.string(),
  name: z.string(),
  artists: z.array(z.string()),
  /** The album a song is on, or null for an album */
  albumName: z.string().nullable(),
  releaseYear: z.number(),
  coverURL: z.url().nullable(),
});

export type MusicResult = z.infer<typeof musicResultSchema>;

export const musicResultsSchema = z.array(musicResultSchema);
