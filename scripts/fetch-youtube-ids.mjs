/**
 * Busca os IDs oficiais do YouTube para as músicas em src/data/songs2026.ts
 * usando a YouTube Data API v3 e salva em src/data/youtubeIds.json.
 *
 * Uso (PowerShell):
 *   $env:YOUTUBE_API_KEY="SUA_CHAVE_AQUI"
 *   node scripts/fetch-youtube-ids.mjs
 *
 * Dica: o script é retomável. Se a cota diária acabar (100 buscas/dia grátis),
 * rode novamente no dia seguinte que ele só busca as músicas que faltam.
 */
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.YOUTUBE_API_KEY;
if (!API_KEY) {
  console.error('Erro: defina a variável de ambiente YOUTUBE_API_KEY.');
  console.error('Exemplo (PowerShell): $env:YOUTUBE_API_KEY="sua-chave"; node scripts/fetch-youtube-ids.mjs');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '..');
const songsFile = path.join(root, 'src', 'data', 'songs2026.ts');
const outFile = path.join(root, 'src', 'data', 'youtubeIds.json');

const songsSource = fs.readFileSync(songsFile, 'utf8');
const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};

// Extrai { id, title, artist } de cada linha do array DEFAULT_SONGS_2026
const songRegex = /\{\s*id:\s*'([^']+)',\s*title:\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"),\s*artist:\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)")/g;
const songs = [];
for (const m of songsSource.matchAll(songRegex)) {
  songs.push({
    id: m[1],
    title: (m[2] ?? m[3]).replace(/\\'/g, "'").replace(/\\"/g, '"'),
    artist: (m[4] ?? m[5]).replace(/\\'/g, "'").replace(/\\"/g, '"'),
  });
}

const missing = songs.filter((s) => !existing[s.id]);
console.log(`Total de músicas: ${songs.length} | Já salvas: ${songs.length - missing.length} | Faltam: ${missing.length}`);

if (missing.length === 0) {
  console.log('Tudo preenchido!');
  process.exit(0);
}

for (const song of missing) {
  const q = encodeURIComponent(`${song.artist} ${song.title} official video`);
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=1&q=${q}&key=${API_KEY}`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.error) {
      console.error(`\nErro da API em "${song.title}":`, data.error.message);
      console.error('Progresso salvo em src/data/youtubeIds.json. Rode novamente depois.');
      break;
    }

    const videoId = data.items?.[0]?.id?.videoId;
    if (videoId) {
      existing[song.id] = videoId;
      console.log(`✓ [${song.id}] ${song.artist} - ${song.title} -> ${videoId}`);
      fs.writeFileSync(outFile, JSON.stringify(existing, null, 2) + '\n', 'utf8');
    } else {
      console.log(`- [${song.id}] não encontrado: ${song.artist} - ${song.title}`);
    }
  } catch (err) {
    console.error(`Falha em [${song.id}]:`, err.message);
    break;
  }

  // Pequena pausa para evitar rate limit
  await new Promise((r) => setTimeout(r, 120));
}

console.log(`\nConcluído. Salvos em ${outFile}`);
