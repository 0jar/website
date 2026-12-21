import { author, services } from "@/lib/constants";
import { httpUrl, httpsUrl } from "./url";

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
const cjkDashRe =
  /(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])-|-(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])/u;
const artworkCache = new Map<string, Promise<string | undefined>>();

function splitArtistField(artist: string): [string, string] | null {
  const match = artist.match(/\s+-\s+/) ?? artist.match(cjkDashRe);
  if (match?.index === undefined) return null;
  const left = artist.slice(0, match.index).trim();
  const right = artist.slice(match.index + match[0].length).trim();
  return left && right ? [left, right] : null;
}

async function fetchListen(path: string): Promise<Listen | null> {
  const res = await fetch(`${services.listenBrainz.apiUrl}${path}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  return ((await res.json()) as { payload?: { listens?: Listen[] } }).payload?.listens?.[0] ?? null;
}

async function searchArtwork(term: string) {
  const params = new URLSearchParams({ term, media: "music", entity: "song", limit: "1" });
  const res = await fetch(`${services.listenBrainz.artworkSearchUrl}?${params}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return undefined;
  const json = (await res.json()) as { results?: Array<{ artworkUrl100?: string }> };
  return httpsUrl(json.results?.[0]?.artworkUrl100);
}

function fetchArtwork(artist: string, title: string, artistParts: [string, string] | null, liveLyrics: boolean) {
  const key = liveLyrics ? artist : `${artist}\0${title}`;
  const cached = artworkCache.get(key);
  if (cached) return cached;

  const request = (async () => {
    const direct = await searchArtwork(`${artist} ${title}`).catch(() => undefined);
    if (direct || !artistParts) return direct;
    return searchArtwork(`${artistParts[0]} ${artistParts[1]}`).catch(() => undefined);
  })();

  if (artworkCache.size >= 30) artworkCache.delete(artworkCache.keys().next().value!);
  artworkCache.set(key, request);
  request.then((val) => {
    if (!val && artworkCache.get(key) === request) artworkCache.delete(key);
  });
  return request;
}

export async function recentTrack() {
  if (/(^|\.)neocities\.org$/i.test(location.hostname)) return;
  const user = encodeURIComponent(author.listenBrainzUsername);
  const playing = await fetchListen(`/user/${user}/playing-now`).catch(() => null);
  const listen = playing ?? (await fetchListen(`/user/${user}/listens?count=1`).catch(() => null));
  const meta = listen?.track_metadata;
  const title = meta?.track_name?.trim();
  const artist = meta?.artist_name?.trim();
  if (!listen || !title || !artist) return;

  const live = Boolean(playing || listen.playing_now);
  const date = live ? new Date() : new Date(Number(listen.listened_at) * 1000);
  if (!live && !Number.isFinite(date.getTime())) return;

  const artistParts = splitArtistField(artist);
  const liveLyrics = live && Boolean(artistParts);
  const recordingMbid = meta?.mbid_mapping?.recording_mbid;
  const artwork = fetchArtwork(artist, title, artistParts, liveLyrics);
  const url =
    httpUrl(meta?.additional_info?.origin_url) ??
    (recordingMbid && uuidRe.test(recordingMbid) ? `https://musicbrainz.org/recording/${recordingMbid}` : `${services.listenBrainz.profileUrl}/${user}/`);

  return { title, artist, artistParts, live, liveLyrics, date, url, artwork };
}
