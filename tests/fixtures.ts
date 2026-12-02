import type { JikanAnime, JikanListResponse } from '../src/lib/jikan'

export const FRIEREN_S1: JikanAnime = {
  mal_id: 52991,
  url: 'https://myanimelist.net/anime/52991/Sousou_no_Frieren',
  images: {
    jpg: {
      image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006.jpg',
      large_image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006l.jpg',
    },
    webp: {
      image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006.webp',
      large_image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006l.webp',
    },
  },
  title: 'Sousou no Frieren',
  title_english: "Frieren: Beyond Journey's End",
  title_japanese: '葬送のフリーレン',
  title_synonyms: ['Frieren'],
  type: 'TV',
  episodes: 28,
  status: 'Finished Airing',
  score: 9.31,
  synopsis:
    'Depois de derrotar o Rei Demônio, a maga élfica Frieren parte em uma nova jornada para compreender os humanos.\n\n[Written by MAL Rewrite]',
  season: 'fall',
  year: 2023,
  genres: [
    { mal_id: 2, name: 'Adventure' },
    { mal_id: 10, name: 'Fantasy' },
  ],
  studios: [{ mal_id: 11, name: 'Madhouse' }],
}

export const FRIEREN_S2: JikanAnime = {
  mal_id: 59978,
  url: 'https://myanimelist.net/anime/59978/Sousou_no_Frieren_2nd_Season',
  images: {
    jpg: {
      large_image_url: 'https://cdn.myanimelist.net/images/anime/1900/148000l.jpg',
    },
  },
  title: 'Sousou no Frieren 2nd Season',
  title_english: "Frieren: Beyond Journey's End Season 2",
  title_japanese: '葬送のフリーレン 第2期',
  title_synonyms: ['Frieren 2'],
  type: 'TV',
  episodes: 24,
  status: 'Currently Airing',
  score: 9.18,
  synopsis: 'Continuação da viagem de Frieren, Fern e Stark rumo ao norte.',
  season: 'winter',
  year: 2026,
  genres: [
    { mal_id: 2, name: 'Adventure' },
    { mal_id: 10, name: 'Fantasy' },
  ],
  studios: [{ mal_id: 11, name: 'Madhouse' }],
}

export const APOTHECARY: JikanAnime = {
  mal_id: 54492,
  url: 'https://myanimelist.net/anime/54492/Kusuriya_no_Hitorigoto',
  images: {
    webp: {
      large_image_url: 'https://cdn.myanimelist.net/images/anime/1708/138033l.webp',
    },
  },
  title: 'Kusuriya no Hitorigoto',
  title_english: 'The Apothecary Diaries',
  title_japanese: '薬屋のひとりごと',
  type: 'TV',
  episodes: 24,
  status: 'Currently Airing',
  score: 8.89,
  synopsis: 'Maomao resolve mistérios no palácio imperial usando seus conhecimentos de boticária.',
  season: 'fall',
  year: 2026,
  genres: [{ mal_id: 7, name: 'Mystery' }],
  studios: [{ mal_id: 28, name: 'OLM' }],
}

export const SOLO_LEVELING: JikanAnime = {
  mal_id: 52299,
  url: 'https://myanimelist.net/anime/52299/Ore_dake_Level_Up_na_Ken',
  images: {
    jpg: {
      large_image_url: 'https://cdn.myanimelist.net/images/anime/1801/142390l.jpg',
    },
  },
  title: 'Ore dake Level Up na Ken',
  title_english: 'Solo Leveling',
  type: 'TV',
  episodes: 12,
  status: 'Currently Airing',
  score: 8.32,
  synopsis: 'Sung Jinwoo desperta um sistema único que permite subir de nível sem limite.',
  season: 'fall',
  year: 2026,
  genres: [{ mal_id: 1, name: 'Action' }],
  studios: [{ mal_id: 56, name: 'A-1 Pictures' }],
}

export function jikanResponse(
  items: JikanAnime[],
  hasNextPage = false,
  currentPage = 1,
): JikanListResponse<JikanAnime> {
  return {
    data: items,
    pagination: {
      last_visible_page: hasNextPage ? currentPage + 1 : currentPage,
      has_next_page: hasNextPage,
      current_page: currentPage,
      items: {
        count: items.length,
        total: items.length,
        per_page: 24,
      },
    },
  }
}

export function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}
