// Rabbi Avraham's own recordings (the parasha he chanted, the aliyah blessings). He gave Oran permission to use his
// voice for the family only, so the files live in the PRIVATE data repo (rabbi/<file>.mp3), never in the public app
// repo. The relay hands them only to a signed-in family member (the normal family code + sign-in check in worker.js),
// and keeps a copy in R2 after the first read so GitHub is asked once per file.
// The verse times that say which part of a file is which verse are in rabbi-audio.js in the app (no audio there).

export const FILE_RE = /^[a-z0-9][a-z0-9-]{0,60}\.mp3$/;

export async function audio(env, file) {
  file = String(file || '');
  if (!FILE_RE.test(file)) return { status: 400 };
  const key = 'rabbi/' + file;
  if (env.TTS) {
    const hit = await env.TTS.get(key);
    if (hit) return { body: await hit.arrayBuffer(), cached: true };
  }
  if (!env.GITHUB_TOKEN || !env.DATA_REPO) return { status: 503 };
  const r = await fetch('https://api.github.com/repos/' + env.DATA_REPO + '/contents/rabbi/' + file, {
    headers: { 'Authorization': 'Bearer ' + env.GITHUB_TOKEN, 'Accept': 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'papt-relay' },
  });
  if (r.status === 404) return { status: 404 };
  if (!r.ok) return { status: 502 };
  const body = await r.arrayBuffer();
  if (env.TTS) await env.TTS.put(key, body, { httpMetadata: { contentType: 'audio/mpeg' } });
  return { body, cached: false };
}
