// @ts-nocheck
/**
 * Logos and color utilities for RPL teams and tournaments
 */

export const OFFICIAL_SERVER_LOGOS: Record<string, string> = {
  'зенит': '/assets/aistudio/russia_zenit.football-logos.cc_c93ec0ee.svg',
  'спартак': '/assets/aistudio/russia_spartak-moskva.football-logos.cc_cd7a4eb7.svg',
  'спартак москва': '/assets/aistudio/russia_spartak-moskva.football-logos.cc_cd7a4eb7.svg',
  'спартак кострома': '/assets/aistudio/russia_spartak-kostroma.football-logos.cc_4f38dbc1.svg',
  'спартак-нальчик': '/assets/aistudio/spartak-nalchik-big_b44c2e71.png',
  'спартак нальчик': '/assets/aistudio/spartak-nalchik-big_b44c2e71.png',
  'цска': '/assets/aistudio/PFC_CSKA_9a6b044d.svg',
  'локомотив': '/assets/aistudio/russia_lokomotiv-moskva.football-logos.cc_af3d5476.svg',
  'локомотив москва': '/assets/aistudio/russia_lokomotiv-moskva.football-logos.cc_af3d5476.svg',
  'динамо москва': '/assets/aistudio/russia_dynamo-moscow.football-logos.cc_00d01b39.svg',
  'динамо-2': '/assets/aistudio/russia_dynamo-moscow.football-logos.cc_00d01b39.svg',
  'динамо-брянск': '/assets/aistudio/russia_fc-dynamo-bryansk.football-logos.cc_50cc0bb4.svg',
  'динамо брянск': '/assets/aistudio/russia_fc-dynamo-bryansk.football-logos.cc_50cc0bb4.svg',
  'краснодар': '/assets/aistudio/russia_krasnodar.football-logos.cc_3eb2641e.svg',
  'ростов': '/assets/aistudio/russia_rostov.football-logos.cc_615b1535.svg',
  'рубин': '/assets/aistudio/russia_rubin.football-logos.cc_f471fd8f.svg',
  'крылья советов': '/assets/aistudio/russia_krylya-sovetov.football-logos.cc_1b424814.svg',
  'ахмат': '/assets/aistudio/russia_akhmat.football-logos.cc_ec510264.svg',
  'балтика': '/assets/aistudio/russia_baltika.football-logos.cc_dec89199.svg',
  'сочи': '/assets/aistudio/russia_sochi.football-logos.cc_368db1f4.svg',
  'пари нн': '/assets/aistudio/russia_pari-nn.football-logos.cc_3e0b1012.svg',
  'нижний новгород': '/assets/aistudio/russia_pari-nn.football-logos.cc_3e0b1012.svg',
  'оренбург': '/assets/aistudio/russia_orenburg.football-logos.cc_e7d8ed34.svg',
  'акрон': '/assets/aistudio/russia_akron.football-logos.cc_9b564896.svg',
  'динамо махачкала': '/assets/aistudio/russia_dynamo-makhachkala.football-logos.cc_9e55fd99.svg',
  'динамо мх': '/assets/aistudio/russia_dynamo-makhachkala.football-logos.cc_9e55fd99.svg',
  'динамо-2 мх': '/assets/aistudio/russia_dynamo-makhachkala.football-logos.cc_9e55fd99.svg',
  'факел': '/assets/aistudio/russia_fakel.football-logos.cc_4beaea45.svg',
  'урал': '/assets/aistudio/russia_ural.football-logos.cc_d02d7659.svg',
  'торпедо': '/assets/aistudio/russia_torpedo-moskva.football-logos.cc_458824bb.svg',
  'торпедо москва': '/assets/aistudio/russia_torpedo-moskva.football-logos.cc_458824bb.svg',
  'шинник': '/assets/aistudio/russia_shinnik.football-logos.cc_b0a4c239.svg',
  'арсенал': '/assets/aistudio/russia_arsenal-tula.football-logos.cc_1ce7619a.svg',
  'арсенал тула': '/assets/aistudio/russia_arsenal-tula.football-logos.cc_1ce7619a.svg',
  'ротор': '/assets/aistudio/russia_rotor.football-logos.cc_be212968.svg',
  'родина': '/assets/aistudio/russia_rodina-moscow.football-logos.cc_9872b082.svg',
  'родина москва': '/assets/aistudio/russia_rodina-moscow.football-logos.cc_9872b082.svg',
  'камаз': '/assets/aistudio/russia_kamaz.football-logos.cc_5f0e30b1.svg',
  'черноморец': '/assets/aistudio/russia_chernomorets-novorossiisk.football-logos.cc_69abc7dc.svg',
  'ска-хабаровск': '/assets/aistudio/russia_ska-khabarovsk.football-logos.cc_5d23a258.svg',
  'ска хабаровск': '/assets/aistudio/russia_ska-khabarovsk.football-logos.cc_5d23a258.svg',
  'енисей': '/assets/aistudio/russia_yenisey.football-logos.cc_277f7baf.svg',
  'уфа': '/assets/aistudio/russia_ufa.football-logos.cc_b2df7253.svg',
  'нефтехимик': '/assets/aistudio/russia_neftekhimik-nizhnekamsk.football-logos.cc_7baec74c.svg',
  'чайка': '/assets/aistudio/russia_chayka-peschanokopskoye.football-logos.cc_a336e808.svg',
  'сокол': '/assets/aistudio/russia_fc-sokol-saratov.football-logos.cc_340b39fc.svg',
  'амкар': '/assets/aistudio/russia_amkar.football-logos.cc_64e4152c.svg',
  'ленинградец': '/assets/aistudio/russia_leningradets.football-logos.cc_3c0bef00.svg',
  'велес': '/assets/aistudio/russia_veles-moscow.football-logos.cc_ed792674.svg',
  'волга': '/assets/aistudio/russia_volga-ulyanovsk.football-logos.cc_b8522fda.svg',
  'волга ульяновск': '/assets/aistudio/russia_volga-ulyanovsk.football-logos.cc_b8522fda.svg',
  'текстильщик': '/assets/aistudio/russia_tekstilshchik-ivanovo.football-logos.cc_f9a5bacd.svg',
  'химик': '/assets/aistudio/russia_khimik-dzerzhinsk.football-logos.cc_36b7d5c1.svg',
  'химик дз': '/assets/aistudio/russia_khimik-dzerzhinsk.football-logos.cc_36b7d5c1.svg',
  'химик дзержинск': '/assets/aistudio/russia_khimik-dzerzhinsk.football-logos.cc_36b7d5c1.svg',
  'челябинск': '/assets/aistudio/russia_chelyabinsk.football-logos.cc_74fddc7d.svg',
  'чертаново': '/assets/aistudio/russia_chertanovo.football-logos.cc_91970b61.svg',
  'алания': '/assets/aistudio/alania-big_ca72efaa.png',
  'тюмень': '/assets/aistudio/tyumen-big-2023_361d20f9.png',
  'астрахань': '/assets/aistudio/astrakhan-logo-2024-145x100_cbd49f65.png',
  'заря': '/assets/aistudio/zar_ebceb6c8.png',
  'заря луганск': '/assets/aistudio/zar_ebceb6c8.png',
  'кызылташ': '/assets/aistudio/kyzyltash-red-1140x1140_a80502a3.png',
  'шахтёр д': '/assets/aistudio/png-transparent-fc-shakhtar-donetsk-fc-shakhtar-3-donetsk-fc-shakhtar-2-donetsk-logo-football-sport-logo-sports_e121fc61.png',
  'шахтер д': '/assets/aistudio/png-transparent-fc-shakhtar-donetsk-fc-shakhtar-3-donetsk-fc-shakhtar-2-donetsk-logo-football-sport-logo-sports_e121fc61.png',
  'шахтёр донецк': '/assets/aistudio/png-transparent-fc-shakhtar-donetsk-fc-shakhtar-3-donetsk-fc-shakhtar-2-donetsk-logo-football-sport-logo-sports_e121fc61.png',
  'шахтер донецк': '/assets/aistudio/png-transparent-fc-shakhtar-donetsk-fc-shakhtar-3-donetsk-fc-shakhtar-2-donetsk-logo-football-sport-logo-sports_e121fc61.png',
  'тверь': '/assets/aistudio/bedf0990cfcdd7bf6b60e361c2e5df62_97fbd7f9.png',
  'искра': '/assets/aistudio/png-clipart-fk-iskra-danilovgrad-ofk-grbalj-logo-cetinje-football-football-fk-iskra-danilovgrad-ofk-grbalj_a64d71bf.png',
  'рязань': '/assets/aistudio/1788356164_ryazan_af5db8e2.png',
  'металлург лп': '/assets/aistudio/800px-____________________________2009.svg_62802af2.png',
  'металлург липецк': '/assets/aistudio/800px-____________________________2009.svg_62802af2.png',
  'орёл': '/assets/aistudio/FC_Orel_Logo_2012_e598fc0c.png',
  'орел': '/assets/aistudio/FC_Orel_Logo_2012_e598fc0c.png',
  'строгино': '/assets/aistudio/ve185k037up2zowbegcfb0uoagh9lf2o_813756eb.png',
  'квант': '/assets/aistudio/kvant-logo-png_d722c207.png',
  'шумбрат': '/assets/aistudio/shumbrat_84622084.png',
  'кдв': '/assets/aistudio/FC_KDV_Tomsk_05a0950a.png',
  'кдв томск': '/assets/aistudio/FC_KDV_Tomsk_05a0950a.png',
  'сборная россии u21': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'россия u21': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'россия (u21)': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'молодежная сборная россии': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'сборная рф u21': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'рфс': '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg',
  'сборная россии': '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg',
  'россия': '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg',
  'сборная рф': '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg',
  'национальная сборная': '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg',
  'сборная': '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg',
  'реал сосьедад': '/assets/aistudio/spain_real-sociedad.football-logos.cc_10c1a648.svg',
  'real sociedad': '/assets/aistudio/spain_real-sociedad.football-logos.cc_10c1a648.svg',
  'монако': '/assets/aistudio/france_as-monaco.football-logos.cc_ec0384fe.svg',
  'ас монако': '/assets/aistudio/france_as-monaco.football-logos.cc_ec0384fe.svg',
  'as monaco': '/assets/aistudio/france_as-monaco.football-logos.cc_ec0384fe.svg',
  'monaco': '/assets/aistudio/france_as-monaco.football-logos.cc_ec0384fe.svg',
  'псж': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'пари сен-жермен': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'пари сен жермен': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'paris saint-germain': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'paris saint germain': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'psg': '/assets/aistudio/france_paris-saint-germain.football-logos.cc_de4120a4.svg',
  'лига 1': '/assets/aistudio/france_ligue-1.football-logos.cc_656e36d8.svg',
  'лига 1 (франция)': '/assets/aistudio/france_ligue-1.football-logos.cc_656e36d8.svg',
  'ligue 1': '/assets/aistudio/france_ligue-1.football-logos.cc_656e36d8.svg',
  'беларусь': '/assets/aistudio/belarus_belarus-national-team.football-logos.cc_cb7f665f.svg',
  'белоруссия': '/assets/aistudio/belarus_belarus-national-team.football-logos.cc_cb7f665f.svg',
  'сборная беларуси': '/assets/aistudio/belarus_belarus-national-team.football-logos.cc_cb7f665f.svg',
  'сборная белоруссии': '/assets/aistudio/belarus_belarus-national-team.football-logos.cc_cb7f665f.svg',
  'belarus': '/assets/aistudio/belarus_belarus-national-team.football-logos.cc_cb7f665f.svg',
  'бангладеш': '/assets/aistudio/bangladesh_bangladesh-national-team.football-logos.cc_0f9a084d.svg',
  'сборная бангладеш': '/assets/aistudio/bangladesh_bangladesh-national-team.football-logos.cc_0f9a084d.svg',
  'bangladesh': '/assets/aistudio/bangladesh_bangladesh-national-team.football-logos.cc_0f9a084d.svg',
  'бахрейн': '/assets/aistudio/bahrain_bahrain-national-team.football-logos.cc_3f85038e.svg',
  'сборная бахрейна': '/assets/aistudio/bahrain_bahrain-national-team.football-logos.cc_3f85038e.svg',
  'bahrain': '/assets/aistudio/bahrain_bahrain-national-team.football-logos.cc_3f85038e.svg',
  'азербайджан': '/assets/aistudio/azerbaijan_azerbaijan-national-team.football-logos.cc_b2da518f.svg',
  'сборная азербайджана': '/assets/aistudio/azerbaijan_azerbaijan-national-team.football-logos.cc_b2da518f.svg',
  'azerbaijan': '/assets/aistudio/azerbaijan_azerbaijan-national-team.football-logos.cc_b2da518f.svg',
  'армения': '/assets/aistudio/armenia_armenia-national-team.football-logos.cc_0c1d3cda.svg',
  'сборная армении': '/assets/aistudio/armenia_armenia-national-team.football-logos.cc_0c1d3cda.svg',
  'armenia': '/assets/aistudio/armenia_armenia-national-team.football-logos.cc_0c1d3cda.svg',
  'бруней': '/assets/aistudio/brunei_brunei-national-team.football-logos.cc_c131387a.svg',
  'сборная брунея': '/assets/aistudio/brunei_brunei-national-team.football-logos.cc_c131387a.svg',
  'brunei': '/assets/aistudio/brunei_brunei-national-team.football-logos.cc_c131387a.svg',
  'камбоджа': '/assets/aistudio/cambodia_cambodia-national-team.football-logos.cc_344dcf70.svg',
  'сборная камбоджи': '/assets/aistudio/cambodia_cambodia-national-team.football-logos.cc_344dcf70.svg',
  'cambodia': '/assets/aistudio/cambodia_cambodia-national-team.football-logos.cc_344dcf70.svg',
  'индия': '/assets/aistudio/india_india-national-team.football-logos.cc_58d29868.svg',
  'сборная индии': '/assets/aistudio/india_india-national-team.football-logos.cc_58d29868.svg',
  'india': '/assets/aistudio/india_india-national-team.football-logos.cc_58d29868.svg',
  'киргизия': '/assets/aistudio/kyrgyzstan_kyrgyzstan-national-team.football-logos.cc_5514d9cf.svg',
  'кыргызстан': '/assets/aistudio/kyrgyzstan_kyrgyzstan-national-team.football-logos.cc_5514d9cf.svg',
  'сборная киргизии': '/assets/aistudio/kyrgyzstan_kyrgyzstan-national-team.football-logos.cc_5514d9cf.svg',
  'сборная кыргызстана': '/assets/aistudio/kyrgyzstan_kyrgyzstan-national-team.football-logos.cc_5514d9cf.svg',
  'kyrgyzstan': '/assets/aistudio/kyrgyzstan_kyrgyzstan-national-team.football-logos.cc_5514d9cf.svg',
  'япония': '/assets/aistudio/japan_japan-national-team.football-logos.cc_c0137033.svg',
  'сборная японии': '/assets/aistudio/japan_japan-national-team.football-logos.cc_c0137033.svg',
  'japan': '/assets/aistudio/japan_japan-national-team.football-logos.cc_c0137033.svg',
  'китай': '/assets/aistudio/china_china-national-team.football-logos.cc_d5e589ad.svg',
  'сборная китая': '/assets/aistudio/china_china-national-team.football-logos.cc_d5e589ad.svg',
  'china': '/assets/aistudio/china_china-national-team.football-logos.cc_d5e589ad.svg',
  'кндр': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp',
  'сборная кндр': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp',
  'северная корея': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp',
  'сборная северной кореи': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp',
  'north korea': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp',
  'dprk': '/assets/aistudio/Flag_of_North_Korea.svg_204808ee.webp'
};

export const COMPETITION_LOGOS: Record<string, string> = {
  rpl: '/logos/leagues/rpl.svg',
  supercup: '/logos/leagues/supercup.svg',
  fnl: '/logos/leagues/fnl.svg',
  cup: '/logos/leagues/cup.svg',
  '2la': '/logos/leagues/2la.svg',
  '2lb': '/logos/leagues/2lb.svg',
  media: '/logos/leagues/media.svg',
  russia: '/assets/aistudio/russia_russia-national-team.football-logos.cc_2a5e3ddc.svg'
};

function normClubLogoKey(s: string): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function lookupExactClubLogo(rawKey: string): string {
  const candidates: string[] = [];
  const push = (v: string) => {
    if (v && !candidates.includes(v)) candidates.push(v);
  };
  const noParens = rawKey.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  for (const base of [rawKey, noParens]) {
    if (!base) continue;
    push(base);
    push(base.replace(/-/g, ' ').replace(/\s+/g, ' ').trim());
    const noPrefix = base.replace(/^(?:фк|пфк|ск|мфк)\s+/, '').trim();
    if (noPrefix && noPrefix !== base) {
      push(noPrefix);
      push(noPrefix.replace(/-/g, ' ').replace(/\s+/g, ' ').trim());
    }
  }
  for (const c of candidates) {
    if (OFFICIAL_SERVER_LOGOS[c]) return OFFICIAL_SERVER_LOGOS[c];
  }
  return '';
}

export function getTeamLogo(name: string, customLogo?: string | null, comp?: string): string {
  const rawCustom = customLogo && customLogo.trim() ? customLogo.trim() : '';
  if (!name && comp !== 'national_u21') return rawCustom;
  const key = normClubLogoKey(name);
  if ((comp === 'national_u21' && (!key || /^(?:молодежная\s+)?(?:сборная\s+)?(?:россии|россия|рф)/.test(key))) || (/^(?:молодежная\s+)?(?:сборная\s+)?(?:россии|россия|рф)\b/.test(key) && /\bu-?21\b|молодеж/i.test(key))) {
    return '/assets/aistudio/russia_russian-football-union.football-logos.cc_7af10f2f.svg';
  }
  const exact = lookupExactClubLogo(key);
  if (exact) return exact;
  const reserveMatch = key.match(/^(.+?)(?:-|\s+)(?:2|3|м|мол\.?|молодежн(?:ая|ый)|бфу)$/i);
  if (reserveMatch) {
    const parentLogo = lookupExactClubLogo(reserveMatch[1].trim());
    if (parentLogo) return parentLogo;
  }
  if (rawCustom && !rawCustom.startsWith('/assets/aistudio/') && !rawCustom.startsWith('/public/assets/aistudio/') && !rawCustom.startsWith('/logos/')) {
    return rawCustom;
  }
  return '';
}

export function getCompetitionLogo(comp: string): string {
  if (!comp) return COMPETITION_LOGOS.rpl;
  const k = String(comp).toLowerCase().trim();
  return COMPETITION_LOGOS[k] || COMPETITION_LOGOS.rpl;
}

export function getTeamColors(teamName: string): { primary: string; secondary: string } {
  const nm = String(teamName || '').toLowerCase();
  if (nm.includes('зенит')) return { primary: '#1e88e5', secondary: '#ffffff' };
  if (nm.includes('спартак')) return { primary: '#e53935', secondary: '#ffffff' };
  if (nm.includes('цска')) return { primary: '#c62828', secondary: '#1565c0' };
  if (nm.includes('локомотив')) return { primary: '#2e7d32', secondary: '#c62828' };
  if (nm.includes('динамо')) return { primary: '#1976d2', secondary: '#ffffff' };
  if (nm.includes('краснодар')) return { primary: '#1b5e20', secondary: '#000000' };
  if (nm.includes('ростов')) return { primary: '#fbc02d', secondary: '#0d47a1' };
  if (nm.includes('рубин')) return { primary: '#b71c1c', secondary: '#2e7d32' };
  if (nm.includes('крылья')) return { primary: '#42a5f5', secondary: '#ffffff' };
  if (nm.includes('ахмат')) return { primary: '#2e7d32', secondary: '#ffffff' };
  if (nm.includes('сочи')) return { primary: '#0288d1', secondary: '#ffffff' };
  if (nm.includes('пари')) return { primary: '#1565c0', secondary: '#00bcd4' };
  if (nm.includes('факел')) return { primary: '#1565c0', secondary: '#ffffff' };
  return { primary: '#334155', secondary: '#94a3b8' };
}

export const PRESET_LOGOS = OFFICIAL_SERVER_LOGOS;

export function generateDynamicLogo(name: string): string {
  return getTeamLogo(name) || '/logos/default.svg';
}
