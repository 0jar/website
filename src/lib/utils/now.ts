import { author, services } from "@/lib/constants";
import { httpUrl } from "./url";

interface Listen {
  listened_at?: number;
  playing_now?: boolean;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    additional_info?: { origin_url?: string };
    mbid_mapping?: { recording_mbid?: string };
  };
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function fetchListen(path: string): Promise<Listen | null> {
  const res = await fetch(`${services.listenBrainz.apiUrl}${path}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  return ((await res.json()) as { payload?: { listens?: Listen[] } }).payload?.listens?.[0] ?? null;
}

async function fetchArtwork(artist: string, title: string) {
  const params = new URLSearchParams({ term: `${artist} ${title}`, media: "music", entity: "song", limit: "1" });
  const res = await fetch(`${services.listenBrainz.artworkSearchUrl}?${params}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return undefined;
  const json = (await res.json()) as { results?: Array<{ artworkUrl100?: string }> };
  return httpUrl(json.results?.[0]?.artworkUrl100);
}

export async function recentTrack() {
  if (/(^|\.)neocities\.org$/.test(location.hostname)) return;
  const user = encodeURIComponent(author.listenBrainzUsername);
  const playing = await fetchListen(`/user/${user}/playing-now`).catch(() => null);
  const listen = playing ?? (await fetchListen(`/user/${user}/listens?count=1`));
  const meta = listen?.track_metadata;
  const title = meta?.track_name?.trim();
  const artist = meta?.artist_name?.trim();
  if (!listen || !title || !artist) return;

  const live = Boolean(playing || listen.playing_now);
  const date = live ? new Date() : new Date(Number(listen.listened_at) * 1000);
  if (!live && !Number.isFinite(date.getTime())) return;

  const recordingMbid = meta?.mbid_mapping?.recording_mbid;
  const artwork = fetchArtwork(artist, title).catch(() => undefined);
  const url =
    httpUrl(meta?.additional_info?.origin_url) ??
    (recordingMbid && uuidRe.test(recordingMbid) ? `https://musicbrainz.org/recording/${recordingMbid}` : `${services.listenBrainz.profileUrl}/${user}/`);

  return { title, artist, live, date, url, artwork };
}
