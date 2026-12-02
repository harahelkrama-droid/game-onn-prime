import { describe, expect, it, vi } from 'vitest'
import {
  cleanSynopsis,
  createJikanClient,
  jikanToAnimeInput,
  pickCoverUrl,
} from '../src/lib/jikan'
import {
  fallbackQueries,
  getSuggestions,
  hasExactTitle,
  normalizeText,
  similarity,
} from '../src/lib/suggestions'
import { topByCrowd, topByRequests } from '../src/lib/ranking'
import { parseFirebaseSnippet, type AnimeListItem } from '../src/data'
import { FRIEREN_S1, FRIEREN_S2, jikanResponse, jsonResponse } from './fixtures'

describe('Jikan mapping & client', () => {
  it('mapeia capa oficial, título completo, sinopse limpa, episódios e ano/temporada', () => {
    const input = jikanToAnimeInput(FRIEREN_S1)
    expect(input.malId).toBe(52991)
    expect(input.title).toBe('Sousou no Frieren')
    expect(input.titleEnglish).toBe("Frieren: Beyond Journey's End")
    expect(input.coverUrl).toBe('https://cdn.myanimelist.net/images/anime/1015/138006l.webp')
    expect(input.episodes).toBe(28)
    expect(input.year).toBe(2023)
    expect(input.season).toBe('fall')
    expect(input.malScore).toBe(9.31)
    expect(input.synopsis).not.toContain('[Written by MAL Rewrite]')
    expect(input.synopsis).toContain('maga élfica Frieren')
  })

  it('escolhe a melhor URL de capa disponível e limpa notas editoriais da sinopse', () => {
    expect(pickCoverUrl(FRIEREN_S2.images)).toBe(
      'https://cdn.myanimelist.net/images/anime/1900/148000l.jpg',
    )
    expect(cleanSynopsis('Texto principal.\n\n[Written by MAL Rewrite]')).toBe('Texto principal.')
  })

  it('consulta /anime e /seasons/now sem chave de API, faz cache e respeita rate-limit 429', async () => {
    const fetchMock = vi
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(jsonResponse({ message: 'Too Many Requests' }, 429, { 'Retry-After': '0.01' }))
      .mockResolvedValueOnce(jsonResponse(jikanResponse([FRIEREN_S1, FRIEREN_S2])))
      .mockResolvedValueOnce(jsonResponse(jikanResponse([FRIEREN_S2])))

    const client = createJikanClient({
      fetchImpl: fetchMock,
      minIntervalMs: 0,
      cache: true,
    })

    const search = await client.searchAnime('Frieren')
    expect(search.items).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const calledUrl = new URL(fetchMock.mock.calls[0][0])
    expect(calledUrl.pathname).toBe('/v4/anime')
    expect(calledUrl.searchParams.get('q')).toBe('Frieren')
    expect(calledUrl.searchParams.get('api_key')).toBeNull()

    // segunda chamada igual vem do cache sem novo fetch
    const cached = await client.searchAnime('Frieren')
    expect(cached.items).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const season = await client.getSeasonAnime(1, 'tv')
    expect(season.items[0].title).toBe('Sousou no Frieren 2nd Season')
    expect(new URL(fetchMock.mock.calls[2][0]).pathname).toBe('/v4/seasons/now')
  })
})

describe('Sugestões de nomes digitados errados', () => {
  it('sugere nomes corretos quando o admin erra a grafia', () => {
    const frierenTypo = getSuggestions('Freiren')
    expect(frierenTypo.some((s) => normalizeText(s.label).includes('frieren'))).toBe(true)

    const jujutsuTypo = getSuggestions('Jujutso Kaizen')
    expect(jujutsuTypo[0]?.label).toBe('Jujutsu Kaisen')

    const aotPt = getSuggestions('Ataque dos Titas')
    expect(aotPt.some((s) => s.label === 'Attack on Titan')).toBe(true)
  })

  it('identifica título exato e gera recortes de fallback', () => {
    expect(hasExactTitle([FRIEREN_S1, FRIEREN_S2], 'Frieren')).toBe(true)
    expect(hasExactTitle([FRIEREN_S1], 'Freiren')).toBe(false)
    expect(similarity('Frieren', 'Freiren')).toBeGreaterThan(0.7)
    expect(fallbackQueries('Sousou no Freiren')).toContain('sousou no')
  })
})

describe('Ranking Top 10 da galera e pedidos de vídeo', () => {
  function makeItem(
    id: string,
    ratingAvg: number | null,
    ratingCount: number,
    requestCount = 0,
    ownerRating: number | null = 8,
  ): AnimeListItem {
    return {
      id,
      malId: Number(id),
      title: `Anime ${id}`,
      titleEnglish: null,
      titleJapanese: null,
      coverUrl: '',
      episodes: 12,
      year: 2026,
      season: 'fall',
      airStatus: null,
      type: 'TV',
      malScore: 8,
      malUrl: null,
      genres: [],
      studios: [],
      ownerRating,
      createdAt: '2026-01-01T00:00:00.000Z',
      stats: { ratingAvg, ratingCount, requestCount },
      myRating: null,
      myRequest: false,
    }
  }

  it('ordena Top 10 pela média da galera, desempatando por quantidade de votos, e ignora sem votos', () => {
    const items = Array.from({ length: 13 }, (_, idx) => {
      const n = idx + 1
      return makeItem(String(n), n === 13 ? null : 7 + (n % 4) * 0.5, n * 2, n)
    })
    const top = topByCrowd(items, 10)
    expect(top).toHaveLength(10)
    expect(top.every((i) => i.stats.ratingCount > 0)).toBe(true)
    for (let i = 1; i < top.length; i++) {
      const prev = top[i - 1].stats
      const curr = top[i].stats
      expect((prev.ratingAvg ?? 0) >= (curr.ratingAvg ?? 0)).toBe(true)
      if (prev.ratingAvg === curr.ratingAvg) {
        expect(prev.ratingCount >= curr.ratingCount).toBe(true)
      }
    }

    const reqTop = topByRequests(items, 3)
    expect(reqTop.map((i) => i.id)).toEqual(['13', '12', '11'])
  })

  it('interpreta snippet colado direto do console do Firebase Authentication', () => {
    const parsed = parseFirebaseSnippet(`
      const firebaseConfig = {
        apiKey: "AIzaSyTeste123",
        authDomain: "meu-diario.firebaseapp.com",
        projectId: "meu-diario",
        storageBucket: "meu-diario.firebasestorage.app",
        messagingSenderId: "998877",
        appId: "1:998877:web:abc123"
      };
    `)
    expect(parsed).toEqual({
      apiKey: 'AIzaSyTeste123',
      authDomain: 'meu-diario.firebaseapp.com',
      projectId: 'meu-diario',
      storageBucket: 'meu-diario.firebasestorage.app',
      messagingSenderId: '998877',
      appId: '1:998877:web:abc123',
    })
  })
})
