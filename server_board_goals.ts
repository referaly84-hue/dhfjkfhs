import type { Express, Response } from "express";

export type BoardGoalCategory = "league_place" | "cup_stage" | "finance_balance" | "fair_play";
export type ClubGoalTier = "top" | "mid" | "survival";
export type BoardGoalStatus = "completed" | "on_track" | "at_risk" | "failed";

export interface BoardGoalItem {
  id: string;
  category: BoardGoalCategory;
  title: string;
  description: string;
  rewardEur: number;
  targetValue: number;
  targetExtra?: number; // e.g. maxFines for fair_play
  targetStage?: number; // cup stage rank (1=group, 2=r16, 3=qf, 4=sf, 5=final, 6=winner)
  targetLabel: string;
  customEdited?: boolean;
}

export interface BoardGoalEvaluated extends BoardGoalItem {
  status: BoardGoalStatus;
  progressPct: number;
  currentValue: number;
  currentLabel: string;
  detail: string;
  earnedEur: number;
}

export interface ClubSeasonGoalsRecord {
  teamId: string;
  teamName: string;
  comp: string;
  season: string;
  tier: ClubGoalTier;
  tierLabel: string;
  leagueLabel: string;
  startBudget: number;
  zeroGoalsCutEur: number;
  zeroGoalsCutPct: number;
  goals: BoardGoalItem[];
  createdAt: string;
  updatedAt: string;
  settled?: {
    settledAt: string;
    completedCount: number;
    totalGoals: number;
    deltaEur: number; // positive = bonus, negative = cut
    bonusEur: number;
    cutEur: number;
    trustScore: number;
    verdictLabel: string;
    byAdmin?: boolean;
  } | null;
}

export interface BoardGoalsContext {
  getDb: () => any;
  save: () => void;
  S: () => string;
  team: (id: string) => any;
  tn: (id: string) => string;
  teamLogo: (id: string) => string;
  compName: (id: string) => string;
  table: (comp: string) => any[];
  seasonFx: () => any[];
  needClub: any;
  admin: any;
  fail: (res: Response, msg: string, code?: number) => void;
  uid: () => string;
  getFinesSummary: (tid: string) => any;
  getInitialBudgetForTeam: (t: any) => number;
  tg?: (text: string) => void;
}

const CUP_STAGE_LABELS: Record<number, string> = {
  0: "Вылет до группы",
  1: "Групповой этап / ранняя стадия",
  2: "1/8 финала / плей-офф",
  3: "1/4 финала",
  4: "Полуфинал",
  5: "Финал",
  6: "Победа в Кубке",
};

function roundEurNice(v: number, step = 10_000): number {
  const n = Math.max(0, Number(v) || 0);
  if (n <= 0) return 0;
  return Math.max(step, Math.round(n / step) * step);
}

function formatEur(v: number): string {
  const abs = Math.abs(Math.round(Number(v) || 0));
  const prefix = v < 0 ? "-€" : "€";
  return prefix + abs.toLocaleString("ru-RU");
}

function getLeagueGroup(comp: string): "rpl" | "fnl" | "2la" | "2lb" | "media" | "other" {
  const c = String(comp || "").toLowerCase();
  if (c === "rpl") return "rpl";
  if (c === "fnl") return "fnl";
  if (c === "2la_gold" || c === "2la_silver" || c.startsWith("2la")) return "2la";
  if (c.startsWith("2lb")) return "2lb";
  if (c.startsWith("media")) return "media";
  return "other";
}

function getLeagueLabel(comp: string, compNameFn: (id: string) => string): string {
  const c = String(comp || "").toLowerCase();
  if (c === "rpl") return "РПЛ";
  if (c === "fnl") return "ФНЛ (Первая лига)";
  if (c === "2la_gold") return "Вторая лига А (Золото)";
  if (c === "2la_silver") return "Вторая лига А (Серебро)";
  if (c.startsWith("2lb")) return "Вторая лига Б";
  if (c.startsWith("media")) return "Медиалига";
  return compNameFn(comp) || comp || "Лига";
}

function resolveClubTier(db: any, t: any, getInitialBudgetForTeam: (t: any) => number): {
  tier: ClubGoalTier;
  tierLabel: string;
  leagueGroup: ReturnType<typeof getLeagueGroup>;
  teamCount: number;
  baseBudget: number;
} {
  const comp = String(t?.comp || "rpl").toLowerCase();
  const leagueGroup = getLeagueGroup(comp);
  const peers = (Array.isArray(db.teams) ? db.teams : []).filter((x: any) => String(x?.comp || "").toLowerCase() === comp);
  const teamCount = Math.max(peers.length, leagueGroup === "fnl" ? 18 : leagueGroup === "rpl" ? 16 : 12);
  const baseBudget = Math.max(0, Number(t?.budget ?? getInitialBudgetForTeam(t) ?? 0));

  if (leagueGroup === "rpl") {
    if (baseBudget >= 9_500_000) return { tier: "top", tierLabel: "Топ-клуб", leagueGroup, teamCount, baseBudget };
    if (baseBudget >= 2_400_000) return { tier: "mid", tierLabel: "Середняк", leagueGroup, teamCount, baseBudget };
    return { tier: "survival", tierLabel: "Борьба за выживание", leagueGroup, teamCount, baseBudget };
  }

  // Relative ranking by budget inside non-RPL leagues
  const sortedBudgets = peers
    .map((x: any) => Math.max(0, Number(x?.budget ?? getInitialBudgetForTeam(x) ?? 0)))
    .sort((a: number, b: number) => b - a);
  const myRank = sortedBudgets.findIndex((b: number) => baseBudget >= b);
  const pctRank = peers.length > 1 && myRank >= 0 ? myRank / peers.length : 0.5;

  if (peers.length >= 6) {
    if (sortedBudgets[0] === sortedBudgets[sortedBudgets.length - 1]) {
      // Equal starting budgets: distribute deterministic tier by club id hash so goals feel varied
      const h = String(t?.id || t?.name || "").split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7) % 100;
      if (h < 28) return { tier: "top", tierLabel: "Претендент на повышение", leagueGroup, teamCount, baseBudget };
      if (h < 72) return { tier: "mid", tierLabel: "Крепкий середняк", leagueGroup, teamCount, baseBudget };
      return { tier: "survival", tierLabel: "Сохранение прописки", leagueGroup, teamCount, baseBudget };
    }
    if (pctRank <= 0.28) return { tier: "top", tierLabel: "Претендент", leagueGroup, teamCount, baseBudget };
    if (pctRank <= 0.72) return { tier: "mid", tierLabel: "Середняк", leagueGroup, teamCount, baseBudget };
    return { tier: "survival", tierLabel: "Выживание", leagueGroup, teamCount, baseBudget };
  }

  return { tier: "mid", tierLabel: "Середняк", leagueGroup, teamCount, baseBudget };
}

function buildPresetGoals(
  db: any,
  t: any,
  season: string,
  compNameFn: (id: string) => string,
  getInitialBudgetForTeam: (t: any) => number
): ClubSeasonGoalsRecord {
  const { tier, tierLabel, leagueGroup, teamCount, baseBudget } = resolveClubTier(db, t, getInitialBudgetForTeam);
  const initBudget = Math.max(0, Number(getInitialBudgetForTeam(t) || baseBudget || 0));
  const refBudget = Math.max(initBudget, baseBudget, leagueGroup === "rpl" ? 1_200_000 : leagueGroup === "fnl" ? 800_000 : 300_000);
  const nowIso = new Date().toISOString();

  // Calibrated modest rewards per league & club tier (total 4/4 ≈ 5-12% of typical club budget, smaller than league prizes)
  let leagueTarget = Math.min(teamCount, 8);
  let leagueReward = 150_000;
  let cupTargetStage = 2;
  let cupReward = 100_000;
  let minBudgetKeep = Math.round(refBudget * 0.85);
  let financeReward = 90_000;
  let fairPlayTarget = 86;
  let maxFines = 3;
  let fairPlayReward = 70_000;
  let cutPct = 9;
  let cutMin = 100_000;
  let cutMax = 500_000;
  let roundStep = 10_000;

  if (leagueGroup === "rpl") {
    roundStep = 10_000;
    if (tier === "top") {
      leagueTarget = baseBudget >= 25_000_000 ? 3 : 4;
      leagueReward = baseBudget >= 25_000_000 ? 700_000 : 520_000;
      cupTargetStage = 4; // Полуфинал
      cupReward = baseBudget >= 25_000_000 ? 480_000 : 380_000;
      minBudgetKeep = Math.round(refBudget * 0.80);
      financeReward = baseBudget >= 25_000_000 ? 320_000 : 250_000;
      fairPlayTarget = 88;
      maxFines = 3;
      fairPlayReward = baseBudget >= 25_000_000 ? 220_000 : 180_000;
      cutPct = 10;
      cutMin = 700_000;
      cutMax = baseBudget >= 25_000_000 ? 2_500_000 : 1_500_000;
    } else if (tier === "mid") {
      leagueTarget = baseBudget >= 4_500_000 ? 7 : 9;
      leagueReward = baseBudget >= 4_500_000 ? 260_000 : 210_000;
      cupTargetStage = 3; // 1/4 финала
      cupReward = baseBudget >= 4_500_000 ? 200_000 : 160_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = baseBudget >= 4_500_000 ? 140_000 : 110_000;
      fairPlayTarget = 86;
      maxFines = 3;
      fairPlayReward = 100_000;
      cutPct = 9;
      cutMin = 180_000;
      cutMax = 450_000;
    } else {
      leagueTarget = Math.min(teamCount - 2, 13); // без прямого вылета (13+ — минимум стыки/спасение)
      leagueReward = 170_000;
      cupTargetStage = 2; // 1/8 финала / выход из группы
      cupReward = 120_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = 90_000;
      fairPlayTarget = 84;
      maxFines = 4;
      fairPlayReward = 70_000;
      cutPct = 8;
      cutMin = 90_000;
      cutMax = 200_000;
    }
  } else if (leagueGroup === "fnl") {
    roundStep = 5_000;
    if (tier === "top") {
      leagueTarget = 4; // Топ-4 (зона стыков / повышения)
      leagueReward = 130_000;
      cupTargetStage = 2; // 1/8 финала / глубокий проход
      cupReward = 85_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = 55_000;
      fairPlayTarget = 88;
      maxFines = 3;
      fairPlayReward = 45_000;
      cutPct = 8;
      cutMin = 70_000;
      cutMax = 150_000;
    } else if (tier === "mid") {
      leagueTarget = Math.min(teamCount, 10);
      leagueReward = 80_000;
      cupTargetStage = 1;
      cupReward = 55_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = 40_000;
      fairPlayTarget = 86;
      maxFines = 3;
      fairPlayReward = 35_000;
      cutPct = 8;
      cutMin = 50_000;
      cutMax = 110_000;
    } else {
      leagueTarget = Math.max(10, teamCount - 3); // не вылететь (топ-15 из 18)
      leagueReward = 65_000;
      cupTargetStage = 1;
      cupReward = 40_000;
      minBudgetKeep = Math.round(refBudget * 0.80);
      financeReward = 30_000;
      fairPlayTarget = 84;
      maxFines = 4;
      fairPlayReward = 25_000;
      cutPct = 7;
      cutMin = 35_000;
      cutMax = 80_000;
    }
  } else if (leagueGroup === "2la") {
    roundStep = 5_000;
    if (tier === "top") {
      leagueTarget = 3;
      leagueReward = 55_000;
      cupTargetStage = 2;
      cupReward = 35_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = 25_000;
      fairPlayTarget = 86;
      maxFines = 3;
      fairPlayReward = 20_000;
      cutPct = 7;
      cutMin = 25_000;
      cutMax = 70_000;
    } else if (tier === "mid") {
      leagueTarget = Math.min(teamCount, 6);
      leagueReward = 40_000;
      cupTargetStage = 1;
      cupReward = 25_000;
      minBudgetKeep = Math.round(refBudget * 0.85);
      financeReward = 20_000;
      fairPlayTarget = 85;
      maxFines = 3;
      fairPlayReward = 15_000;
      cutPct = 7;
      cutMin = 20_000;
      cutMax = 55_000;
    } else {
      leagueTarget = Math.max(6, teamCount - 2);
      leagueReward = 30_000;
      cupTargetStage = 1;
      cupReward = 20_000;
      minBudgetKeep = Math.round(refBudget * 0.80);
      financeReward = 15_000;
      fairPlayTarget = 84;
      maxFines = 4;
      fairPlayReward = 15_000;
      cutPct = 7;
      cutMin = 15_000;
      cutMax = 45_000;
    }
  } else {
    // 2LB, Medialiga, other
    roundStep = 5_000;
    leagueTarget = tier === "top" ? 3 : tier === "mid" ? Math.min(teamCount, 7) : Math.max(7, teamCount - 3);
    leagueReward = tier === "top" ? 35_000 : tier === "mid" ? 25_000 : 20_000;
    cupTargetStage = 1;
    cupReward = tier === "top" ? 20_000 : 15_000;
    minBudgetKeep = Math.round(refBudget * 0.80);
    financeReward = 15_000;
    fairPlayTarget = 84;
    maxFines = 4;
    fairPlayReward = 10_000;
    cutPct = 7;
    cutMin = 15_000;
    cutMax = 45_000;
  }

  minBudgetKeep = Math.max(0, roundEurNice(minBudgetKeep, roundStep));
  const rawCut = Math.round((Math.max(baseBudget, initBudget, cutMin) * cutPct) / 100);
  const zeroGoalsCutEur = Math.min(cutMax, Math.max(cutMin, roundEurNice(rawCut, roundStep)));

  const goals: BoardGoalItem[] = [
    {
      id: "league_place",
      category: "league_place",
      title: leagueTarget <= 3 ? `Попасть в топ-${leagueTarget}` : leagueTarget >= teamCount - 2 ? `Избежать вылета (не ниже ${leagueTarget}-го места)` : `Финишировать в топ-${leagueTarget}`,
      description: `Итоговое место в таблице лиги по завершении сезона ${season}.`,
      rewardEur: roundEurNice(leagueReward, roundStep),
      targetValue: leagueTarget,
      targetLabel: `Не ниже ${leagueTarget}-го места`,
    },
    {
      id: "cup_stage",
      category: "cup_stage",
      title: cupTargetStage === 1
        ? "Пройти старт Кубка России"
        : `Дойти до: ${CUP_STAGE_LABELS[cupTargetStage] || "Плей-офф"}`,
      description: "Минимальная стадия выступления команды в FONBET Кубке России в текущем сезоне.",
      rewardEur: roundEurNice(cupReward, roundStep),
      targetValue: cupTargetStage,
      targetStage: cupTargetStage,
      targetLabel: CUP_STAGE_LABELS[cupTargetStage] || "Плей-офф",
    },
    {
      id: "finance_balance",
      category: "finance_balance",
      title: minBudgetKeep > 0 ? `Удержать бюджет от ${formatEur(minBudgetKeep)}` : "Закончить сезон в плюсе",
      description: "Финансовая устойчивость клуба: грамотное управление трансферами, премиями и выездами.",
      rewardEur: roundEurNice(financeReward, roundStep),
      targetValue: minBudgetKeep,
      targetLabel: minBudgetKeep > 0 ? `≥ ${formatEur(minBudgetKeep)}` : "≥ €0",
    },
    {
      id: "fair_play",
      category: "fair_play",
      title: `Дисциплина: Фэйр-плэй ≥ ${fairPlayTarget}`,
      description: `Поддерживать рейтинг честной игры и не набрать больше ${maxFines} штрафов КДК за сезон.`,
      rewardEur: roundEurNice(fairPlayReward, roundStep),
      targetValue: fairPlayTarget,
      targetExtra: maxFines,
      targetLabel: `≥ ${fairPlayTarget} б. и ≤ ${maxFines} шт.`,
    },
  ];

  return {
    teamId: t.id,
    teamName: t.name,
    comp: String(t.comp || "rpl"),
    season,
    tier,
    tierLabel,
    leagueLabel: getLeagueLabel(String(t.comp || "rpl"), compNameFn),
    startBudget: Math.round(Number(t.budget || 0)),
    zeroGoalsCutEur,
    zeroGoalsCutPct: cutPct,
    goals,
    createdAt: nowIso,
    updatedAt: nowIso,
    settled: null,
  };
}

function ensureStore(db: any, season: string): Record<string, ClubSeasonGoalsRecord> {
  if (!db.boardGoals || typeof db.boardGoals !== "object") db.boardGoals = {};
  if (!db.boardGoals[season] || typeof db.boardGoals[season] !== "object") {
    db.boardGoals[season] = {};
  }
  return db.boardGoals[season];
}

function ensureClubRecord(ctx: BoardGoalsContext, teamId: string, seasonOverride?: string): ClubSeasonGoalsRecord | null {
  const db = ctx.getDb();
  const t = ctx.team(teamId);
  if (!t) return null;
  const season = seasonOverride || ctx.S();
  const bucket = ensureStore(db, season);
  if (!bucket[teamId] || !Array.isArray(bucket[teamId].goals) || !bucket[teamId].goals.length) {
    bucket[teamId] = buildPresetGoals(db, t, season, ctx.compName, ctx.getInitialBudgetForTeam);
    ctx.save();
  }
  return bucket[teamId];
}

function detectCupStageForFixture(f: any): number {
  const cp = String(f?.cupPath || "").toLowerCase();
  const stg = String(f?.cupStage || "").toLowerCase();
  const lbl = String(f?.label || f?.stage || "").toLowerCase();
  if (cp === "superfinal" || stg === "superfinal" || /суперфинал/.test(lbl)) return 5;
  if (stg === "final" || stg === "rpl_final" || stg === "regions_final" || /(^|\s)финал(\s|$)/.test(lbl)) return 5;
  if (stg === "semi" || stg === "rpl_semi" || stg === "regions_semi" || /полуфинал|1\/2/.test(lbl)) return 4;
  if (stg === "quarter" || stg === "rpl_quarter" || stg === "regions_quarter" || /1\/4|четвертьфинал/.test(lbl)) return 3;
  if (cp === "rpl_playoff" || /1\/8/.test(lbl) || stg === "r16") return 2;
  if (cp === "rpl_group" || Number(f?.round || 0) <= 6) return 1;
  if (cp === "regions_qual" || Number(f?.qualRound || 0) >= 1) {
    const qr = Number(f?.qualRound || 0);
    if (qr >= 6) return 3;
    if (qr >= 4) return 2;
    return 1;
  }
  return 1;
}

function isClubWinnerOfFixture(f: any, teamId: string): boolean {
  if (!f || f.status !== "done") return false;
  const isHome = f.home === teamId;
  const isAway = f.away === teamId;
  if (!isHome && !isAway) return false;
  const hg = Number(f.hg ?? 0);
  const ag = Number(f.ag ?? 0);
  if (hg !== ag) return isHome ? hg > ag : ag > hg;
  if (f.pen && f.pen.hg != null && f.pen.ag != null) {
    return isHome ? Number(f.pen.hg) > Number(f.pen.ag) : Number(f.pen.ag) > Number(f.pen.hg);
  }
  return false;
}

function computeCupProgress(ctx: BoardGoalsContext, teamId: string): {
  highestStage: number;
  hasAnyFixtures: boolean;
  hasUpcoming: boolean;
  playedCount: number;
  wonFinal: boolean;
  label: string;
} {
  const fxs = (ctx.seasonFx() || []).filter((f: any) =>
    f && f.comp === "cup" && (f.home === teamId || f.away === teamId)
  );
  if (!fxs.length) {
    return {
      highestStage: 0,
      hasAnyFixtures: false,
      hasUpcoming: false,
      playedCount: 0,
      wonFinal: false,
      label: "Кубок ещё не стартовал",
    };
  }
  let highestStage = 1;
  let wonFinal = false;
  let hasUpcoming = false;
  let playedCount = 0;

  for (const f of fxs) {
    const stg = detectCupStageForFixture(f);
    if (stg > highestStage) highestStage = stg;
    if (f.status === "done") {
      playedCount++;
      const cp = String(f.cupPath || "").toLowerCase();
      const s = String(f.cupStage || "").toLowerCase();
      const lbl = String(f.label || "").toLowerCase();
      const isSuperOrFinal = cp === "superfinal" || s === "superfinal" || /суперфинал/.test(lbl);
      if (isSuperOrFinal && isClubWinnerOfFixture(f, teamId)) {
        wonFinal = true;
        highestStage = 6;
      }
    } else if (f.status === "scheduled" || f.status === "live" || f.status === "generating") {
      hasUpcoming = true;
    }
  }

  return {
    highestStage,
    hasAnyFixtures: true,
    hasUpcoming,
    playedCount,
    wonFinal,
    label: CUP_STAGE_LABELS[highestStage] || "Групповой этап",
  };
}

export function evaluateClubBoardGoals(
  ctx: BoardGoalsContext,
  teamId: string,
  seasonOverride?: string
): {
  record: ClubSeasonGoalsRecord;
  goals: BoardGoalEvaluated[];
  summary: {
    completedCount: number;
    onTrackCount: number;
    atRiskCount: number;
    failedCount: number;
    totalGoals: number;
    trustScore: number;
    trustLabel: string;
    trustTone: "good" | "ok" | "warn" | "bad";
    projectedBonusEur: number;
    maxBonusEur: number;
    projectedCutEur: number;
    projectedDeltaEur: number;
    leaguePlayed: number;
    leagueTotalExpected: number;
    seasonProgressPct: number;
    seasonCompleted: boolean;
  };
} | null {
  const rec = ensureClubRecord(ctx, teamId, seasonOverride);
  const t = ctx.team(teamId);
  if (!rec || !t) return null;

  const comp = String(t.comp || rec.comp || "rpl");
  const standings = ctx.table(comp) || [];
  const totalTeams = Math.max(standings.length, 2);
  const myIdx = standings.findIndex((r: any) => r.id === teamId);
  const myRow = myIdx >= 0 ? standings[myIdx] : null;
  const place = myIdx >= 0 ? myIdx + 1 : 0;
  const played = Number(myRow?.p || 0);
  const leagueFixtures = (ctx.seasonFx() || []).filter((f: any) =>
    f && f.comp === comp && (f.home === teamId || f.away === teamId)
  );
  const leagueTotalExpected = Math.max(
    leagueFixtures.length,
    played,
    (totalTeams - 1) * 2
  );
  const leagueRemaining = leagueFixtures.filter((f: any) => f.status !== "done").length;
  const leagueDone = leagueFixtures.length > 0 && leagueRemaining === 0;
  const seasonProgressPct = leagueTotalExpected > 0
    ? Math.min(100, Math.round((played / leagueTotalExpected) * 100))
    : 0;

  const cupInfo = computeCupProgress(ctx, teamId);
  const curBudget = Math.round(Number(t.budget || 0));
  const fines = ctx.getFinesSummary(teamId) || { fairPlayScore: 100, finesCount: 0, totalFinedEur: 0 };
  const fpScore = Number(fines.fairPlayScore ?? 100);
  const finesCount = Number(fines.finesCount ?? 0);

  const evaluated: BoardGoalEvaluated[] = rec.goals.map((g) => {
    if (g.category === "league_place") {
      const target = Math.max(1, Math.min(totalTeams, Number(g.targetValue || 8)));
      if (played === 0 || place === 0) {
        return {
          ...g,
          status: "on_track",
          progressPct: 0,
          currentValue: 0,
          currentLabel: "Сезон ещё не стартовал",
          detail: `Ожидается финиш не ниже ${target}-го места из ${totalTeams}.`,
          earnedEur: 0,
        };
      }
      const okNow = place <= target;
      const closeNow = place <= target + 2;
      const status: BoardGoalStatus = leagueDone
        ? (okNow ? "completed" : "failed")
        : (okNow ? "on_track" : closeNow ? "at_risk" : "at_risk");
      const progressPct = okNow
        ? 100
        : Math.max(10, Math.min(95, Math.round((target / place) * 100)));
      return {
        ...g,
        status,
        progressPct,
        currentValue: place,
        currentLabel: `${place}-е место из ${totalTeams}`,
        detail: leagueDone
          ? (okNow ? `Выполнено: итоговое ${place}-е место (${myRow?.pts || 0} очк.)` : `Не выполнено: финиш на ${place}-м месте (цель: не ниже ${target}-го)`)
          : (okNow ? `В зоне выполнения · сыграно ${played}/${leagueTotalExpected} матчей` : `Нужно подняться на ${place - target} поз. (сыграно ${played}/${leagueTotalExpected})`),
        earnedEur: status === "completed" ? g.rewardEur : 0,
      };
    }

    if (g.category === "cup_stage") {
      const targetStage = Math.max(1, Math.min(6, Number(g.targetStage ?? g.targetValue ?? 2)));
      if (!cupInfo.hasAnyFixtures) {
        return {
          ...g,
          status: "on_track",
          progressPct: 0,
          currentValue: 0,
          currentLabel: "Ждём старт Кубка",
          detail: `Цель: ${CUP_STAGE_LABELS[targetStage] || g.targetLabel}.`,
          earnedEur: 0,
        };
      }
      const reached = cupInfo.highestStage >= targetStage;
      const progressPct = reached
        ? 100
        : Math.min(92, Math.round((cupInfo.highestStage / Math.max(1, targetStage)) * 100));
      const status: BoardGoalStatus = reached
        ? "completed"
        : (cupInfo.hasUpcoming ? (cupInfo.highestStage + 1 >= targetStage ? "on_track" : "at_risk") : "failed");
      return {
        ...g,
        status,
        progressPct,
        currentValue: cupInfo.highestStage,
        currentLabel: cupInfo.label,
        detail: reached
          ? `Цель выполнена — команда достигла стадии «${cupInfo.label}».`
          : (cupInfo.hasUpcoming
              ? `В борьбе · осталось пройти ${targetStage - cupInfo.highestStage} ст.`
              : `Команда выбыла на стадии «${cupInfo.label}» (цель: ${CUP_STAGE_LABELS[targetStage]}).`),
        earnedEur: status === "completed" ? g.rewardEur : 0,
      };
    }

    if (g.category === "finance_balance") {
      const targetMin = Math.max(0, Number(g.targetValue || 0));
      const okNow = curBudget >= targetMin;
      const status: BoardGoalStatus = leagueDone
        ? (okNow ? "completed" : "failed")
        : (okNow ? "on_track" : curBudget >= targetMin * 0.75 ? "at_risk" : "at_risk");
      const progressPct = targetMin > 0
        ? Math.max(0, Math.min(100, Math.round((Math.max(0, curBudget) / targetMin) * 100)))
        : (curBudget >= 0 ? 100 : 0);
      const diff = curBudget - targetMin;
      return {
        ...g,
        status,
        progressPct,
        currentValue: curBudget,
        currentLabel: formatEur(curBudget),
        detail: okNow
          ? `Запас ${formatEur(diff)} сверх порога ${formatEur(targetMin)}`
          : `Не хватает ${formatEur(Math.abs(diff))} до целевого порога`,
        earnedEur: status === "completed" ? g.rewardEur : 0,
      };
    }

    // fair_play
    const targetFp = Math.max(0, Number(g.targetValue ?? 86));
    const maxFines = Math.max(0, Number(g.targetExtra ?? 3));
    const okFp = fpScore >= targetFp && finesCount <= maxFines;
    const hardFailed = finesCount > maxFines;
    const status: BoardGoalStatus = leagueDone
      ? (okFp ? "completed" : "failed")
      : (hardFailed ? "failed" : okFp ? "on_track" : "at_risk");
    const fpRatio = targetFp > 0 ? Math.min(100, Math.round((fpScore / targetFp) * 100)) : 100;
    const progressPct = hardFailed ? Math.min(60, fpRatio) : fpRatio;
    return {
      ...g,
      status,
      progressPct: Math.max(0, progressPct),
      currentValue: fpScore,
      currentLabel: `${fpScore} б. · ${finesCount}/${maxFines} шт.`,
      detail: hardFailed
        ? `Превышен лимит штрафов КДК (${finesCount} из допустимых ${maxFines})`
        : okFp
          ? `Дисциплина в норме (${fpScore} ≥ ${targetFp}, штрафов: ${finesCount}/${maxFines})`
          : `Нужно подтянуть Фэйр-плэй до ${targetFp} (сейчас ${fpScore})`,
      earnedEur: status === "completed" ? g.rewardEur : 0,
    };
  });

  const completedCount = evaluated.filter((x) => x.status === "completed").length;
  const onTrackCount = evaluated.filter((x) => x.status === "on_track").length;
  const atRiskCount = evaluated.filter((x) => x.status === "at_risk").length;
  const failedCount = evaluated.filter((x) => x.status === "failed").length;
  const totalGoals = evaluated.length || 4;

  // Projected settlement math:
  // - Rewards for completed goals (or on_track if projecting live)
  // - If 0 goals achieved when season ends -> budget cut!
  const confirmedCompletedBonus = evaluated.filter((x) => x.status === "completed").reduce((s, x) => s + x.rewardEur, 0);
  const projectedBonusEur = leagueDone
    ? confirmedCompletedBonus
    : evaluated.filter((x) => x.status === "completed" || x.status === "on_track").reduce((s, x) => s + x.rewardEur, 0);
  const maxBonusEur = evaluated.reduce((s, x) => s + x.rewardEur, 0);

  const projectedAchievedCount = leagueDone ? completedCount : (completedCount + onTrackCount);
  const projectedCutEur = projectedAchievedCount === 0 ? rec.zeroGoalsCutEur : 0;
  const projectedDeltaEur = projectedAchievedCount === 0 ? -projectedCutEur : projectedBonusEur;

  // Trust meter 0-100
  const rawTrust = Math.round(
    (completedCount * 28 + onTrackCount * 20 + atRiskCount * 9 + failedCount * 0) * (4 / totalGoals)
  );
  const trustScore = Math.max(8, Math.min(100, rawTrust));
  const trustLabel =
    trustScore >= 75 ? "Высокое доверие Совета" :
    trustScore >= 52 ? "Рабочее доверие" :
    trustScore >= 30 ? "Вопросы к гендиректору" :
    "На грани урезания бюджета";
  const trustTone: "good" | "ok" | "warn" | "bad" =
    trustScore >= 75 ? "good" :
    trustScore >= 52 ? "ok" :
    trustScore >= 30 ? "warn" :
    "bad";

  return {
    record: rec,
    goals: evaluated,
    summary: {
      completedCount,
      onTrackCount,
      atRiskCount,
      failedCount,
      totalGoals,
      trustScore,
      trustLabel,
      trustTone,
      projectedBonusEur,
      maxBonusEur,
      projectedCutEur,
      projectedDeltaEur,
      leaguePlayed: played,
      leagueTotalExpected,
      seasonProgressPct,
      seasonCompleted: leagueDone,
    },
  };
}

export function getClubBoardGoalsSummary(ctx: BoardGoalsContext, teamId: string) {
  const ev = evaluateClubBoardGoals(ctx, teamId);
  if (!ev) return null;
  const history = getClubBoardHistory(ctx.getDb(), teamId);
  return {
    ...ev,
    history,
  };
}

function getClubBoardHistory(db: any, teamId: string) {
  const all = db.boardGoals && typeof db.boardGoals === "object" ? db.boardGoals : {};
  const list: any[] = [];
  for (const [season, bucket] of Object.entries<any>(all)) {
    const rec: ClubSeasonGoalsRecord | undefined = bucket?.[teamId];
    if (rec?.settled) {
      list.push({
        season,
        leagueLabel: rec.leagueLabel,
        tierLabel: rec.tierLabel,
        ...rec.settled,
      });
    }
  }
  return list.sort((a, b) => String(b.settledAt || "").localeCompare(String(a.settledAt || "")));
}

export function settleClubBoardGoals(
  ctx: BoardGoalsContext,
  teamId: string,
  opts: { season?: string; force?: boolean; byAdmin?: boolean } = {}
): { ok: boolean; alreadySettled?: boolean; message: string; result?: any } {
  const db = ctx.getDb();
  const season = opts.season || ctx.S();
  const ev = evaluateClubBoardGoals(ctx, teamId, season);
  const t = ctx.team(teamId);
  if (!ev || !t) return { ok: false, message: "Клуб не найден" };

  if (ev.record.settled && !opts.force) {
    return { ok: false, alreadySettled: true, message: `Итоги сезона ${season} для «${t.name}» уже подведены` };
  }

  // Evaluate each goal strictly as passed (completed OR on_track if settling before last match) or failed
  const passedGoals = ev.goals.filter((g) => g.status === "completed" || (!ev.summary.seasonCompleted && g.status === "on_track"));
  const completedCount = passedGoals.length;
  const totalGoals = ev.goals.length;
  const bonusEur = passedGoals.reduce((s, g) => s + g.rewardEur, 0);
  const cutEur = completedCount === 0 ? ev.record.zeroGoalsCutEur : 0;
  const deltaEur = completedCount === 0 ? -cutEur : bonusEur;

  const prevBudget = Math.round(Number(t.budget || 0));
  t.budget = prevBudget + deltaEur;
  const nowIso = new Date().toISOString();

  if (!Array.isArray(db.budgetHistory)) db.budgetHistory = [];
  if (deltaEur !== 0) {
    db.budgetHistory.push({
      id: ctx.uid(),
      teamId: t.id,
      teamName: t.name,
      amount: deltaEur,
      prevBudget,
      newBudget: t.budget,
      type: deltaEur > 0 ? "board_goals_bonus" : "board_goals_cut",
      typeLabel: deltaEur > 0 ? "Премия Совета директоров" : "Урезание бюджета Советом",
      description: deltaEur > 0
        ? `Выполнено задач сезона ${season}: ${completedCount} из ${totalGoals}. Премия гендиректору в бюджет клуба: +${formatEur(deltaEur)}`
        : `Провал всех задач Совета директоров (0 из ${totalGoals}) в сезоне ${season}. Урезание бюджета: ${formatEur(deltaEur)}`,
      date: nowIso,
      byAdmin: !!opts.byAdmin,
    });
  }

  const verdictLabel =
    completedCount === totalGoals ? "Триумф — полный пакет премий и продление" :
    completedCount >= 3 ? "Успешный сезон — Совет директоров доволен" :
    completedCount >= 1 ? "Частичное выполнение — начислена премия за выполненные цели" :
    "Провал (0 задач) — бюджет урезан";

  ev.record.settled = {
    settledAt: nowIso,
    completedCount,
    totalGoals,
    deltaEur,
    bonusEur,
    cutEur,
    trustScore: ev.summary.trustScore,
    verdictLabel,
    byAdmin: !!opts.byAdmin,
  };
  ev.record.updatedAt = nowIso;

  if (!Array.isArray(db.clubNotifications)) db.clubNotifications = [];
  db.clubNotifications.unshift({
    id: ctx.uid(),
    teamId: t.id,
    title: deltaEur > 0 ? `💼 Премия Совета директоров: +${formatEur(deltaEur)}` : `⚠️ Совет директоров урезал бюджет: ${formatEur(deltaEur)}`,
    text: `${verdictLabel}. Итог: ${completedCount}/${totalGoals} целей сезона ${season}.`,
    date: nowIso,
    read: false,
    type: "board_goals",
  });
  if (db.clubNotifications.length > 500) db.clubNotifications = db.clubNotifications.slice(0, 500);

  ctx.save();
  return {
    ok: true,
    message: deltaEur > 0
      ? `«${t.name}»: выполнено ${completedCount}/${totalGoals}, начислено +${formatEur(deltaEur)}`
      : `«${t.name}»: 0/${totalGoals} целей, бюджет урезан на ${formatEur(deltaEur)}`,
    result: ev.record.settled,
  };
}

export function registerBoardGoalsRoutes(app: Express, ctx: BoardGoalsContext) {
  // Club CEO endpoint
  app.get("/api/club/board-goals", ctx.needClub, (req: any, res: Response) => {
    try {
      const data = getClubBoardGoalsSummary(ctx, req.tid);
      if (!data) return ctx.fail(res, "Клуб не найден", 404);
      res.json({ ok: 1, ...data });
    } catch (err: any) {
      return ctx.fail(res, err?.message || "Ошибка загрузки целей Совета директоров", 500);
    }
  });

  // Admin overview for all clubs
  app.get("/api/admin/board-goals", ctx.admin, (req: any, res: Response) => {
    try {
      const db = ctx.getDb();
      const season = String(req.query?.season || ctx.S());
      const compFilter = String(req.query?.comp || "all").toLowerCase();
      const teams = (Array.isArray(db.teams) ? db.teams : []).filter((t: any) => {
        if (compFilter === "all") return true;
        if (compFilter === "2la") return getLeagueGroup(t.comp) === "2la";
        if (compFilter === "other") return ["2lb", "media", "other"].includes(getLeagueGroup(t.comp));
        return String(t.comp || "").toLowerCase() === compFilter;
      });
      const rows = teams.map((t: any) => {
        const ev = evaluateClubBoardGoals(ctx, t.id, season);
        if (!ev) return null;
        return {
          teamId: t.id,
          teamName: t.name,
          teamLogo: ctx.teamLogo(t.id),
          comp: t.comp,
          leagueLabel: ev.record.leagueLabel,
          tier: ev.record.tier,
          tierLabel: ev.record.tierLabel,
          budget: Math.round(Number(t.budget || 0)),
          zeroGoalsCutEur: ev.record.zeroGoalsCutEur,
          zeroGoalsCutPct: ev.record.zeroGoalsCutPct,
          settled: ev.record.settled,
          summary: ev.summary,
          goals: ev.goals,
        };
      }).filter(Boolean);

      res.json({ ok: 1, season, rows });
    } catch (err: any) {
      return ctx.fail(res, err?.message || "Ошибка загрузки целей клубов", 500);
    }
  });

  // Admin update single club goals & cut
  app.post("/api/admin/board-goals/update", ctx.admin, (req: any, res: Response) => {
    try {
      const { teamId, season, zeroGoalsCutEur, goals } = req.body || {};
      if (!teamId) return ctx.fail(res, "Не указан клуб");
      const targetSeason = String(season || ctx.S());
      const rec = ensureClubRecord(ctx, String(teamId), targetSeason);
      if (!rec) return ctx.fail(res, "Клуб не найден", 404);

      if (zeroGoalsCutEur != null && Number.isFinite(Number(zeroGoalsCutEur))) {
        rec.zeroGoalsCutEur = Math.max(0, Math.round(Number(zeroGoalsCutEur)));
      }
      if (Array.isArray(goals)) {
        for (const patch of goals) {
          const item = rec.goals.find((g) => g.id === patch?.id);
          if (!item) continue;
          if (patch.rewardEur != null && Number.isFinite(Number(patch.rewardEur))) {
            item.rewardEur = Math.max(0, Math.round(Number(patch.rewardEur)));
          }
          if (patch.targetValue != null && Number.isFinite(Number(patch.targetValue))) {
            item.targetValue = Math.max(0, Math.round(Number(patch.targetValue)));
            if (item.category === "cup_stage") {
              item.targetStage = Math.max(1, Math.min(6, item.targetValue));
              item.targetLabel = CUP_STAGE_LABELS[item.targetStage] || item.targetLabel;
              item.title = item.targetStage === 1
                ? "Пройти старт Кубка России"
                : `Дойти до: ${CUP_STAGE_LABELS[item.targetStage]}`;
            } else if (item.category === "league_place") {
              item.targetLabel = `Не ниже ${item.targetValue}-го места`;
              item.title = item.targetValue <= 3
                ? `Попасть в топ-${item.targetValue}`
                : `Финишировать в топ-${item.targetValue}`;
            } else if (item.category === "finance_balance") {
              item.targetLabel = item.targetValue > 0 ? `≥ ${formatEur(item.targetValue)}` : "≥ €0";
              item.title = item.targetValue > 0
                ? `Удержать бюджет от ${formatEur(item.targetValue)}`
                : "Закончить сезон в плюсе";
            } else if (item.category === "fair_play") {
              item.title = `Дисциплина: Фэйр-плэй ≥ ${item.targetValue}`;
              item.targetLabel = `≥ ${item.targetValue} б. и ≤ ${item.targetExtra ?? 3} шт.`;
            }
          }
          if (item.category === "fair_play" && patch.targetExtra != null && Number.isFinite(Number(patch.targetExtra))) {
            item.targetExtra = Math.max(0, Math.round(Number(patch.targetExtra)));
            item.targetLabel = `≥ ${item.targetValue} б. и ≤ ${item.targetExtra} шт.`;
            item.description = `Поддерживать рейтинг честной игры и не набрать больше ${item.targetExtra} штрафов КДК за сезон.`;
          }
          item.customEdited = true;
        }
      }
      rec.updatedAt = new Date().toISOString();
      ctx.save();
      res.json({ ok: 1, ...evaluateClubBoardGoals(ctx, String(teamId), targetSeason) });
    } catch (err: any) {
      return ctx.fail(res, err?.message || "Ошибка сохранения целей", 500);
    }
  });

  // Admin regenerate defaults for one club or league
  app.post("/api/admin/board-goals/regenerate", ctx.admin, (req: any, res: Response) => {
    try {
      const db = ctx.getDb();
      const { teamId, comp, season } = req.body || {};
      const targetSeason = String(season || ctx.S());
      const bucket = ensureStore(db, targetSeason);
      let count = 0;
      const list = teamId
        ? [ctx.team(String(teamId))].filter(Boolean)
        : (Array.isArray(db.teams) ? db.teams : []).filter((t: any) => {
            if (!comp || comp === "all") return true;
            if (comp === "2la") return getLeagueGroup(t.comp) === "2la";
            if (comp === "other") return ["2lb", "media", "other"].includes(getLeagueGroup(t.comp));
            return String(t.comp || "").toLowerCase() === String(comp).toLowerCase();
          });

      for (const t of list) {
        const oldSettled = bucket[t.id]?.settled || null;
        const fresh = buildPresetGoals(db, t, targetSeason, ctx.compName, ctx.getInitialBudgetForTeam);
        fresh.settled = oldSettled;
        bucket[t.id] = fresh;
        count++;
      }
      ctx.save();
      res.json({ ok: 1, count, season: targetSeason });
    } catch (err: any) {
      return ctx.fail(res, err?.message || "Ошибка пересчёта целей", 500);
    }
  });

  // Admin settle single club or league
  app.post("/api/admin/board-goals/settle", ctx.admin, (req: any, res: Response) => {
    try {
      const db = ctx.getDb();
      const { teamId, comp, season, force } = req.body || {};
      const targetSeason = String(season || ctx.S());

      if (teamId) {
        const r = settleClubBoardGoals(ctx, String(teamId), { season: targetSeason, force: !!force, byAdmin: true });
        if (!r.ok) return ctx.fail(res, r.message, r.alreadySettled ? 409 : 400);
        return res.json(r);
      }

      const list = (Array.isArray(db.teams) ? db.teams : []).filter((t: any) => {
        if (!comp || comp === "all") return true;
        if (comp === "2la") return getLeagueGroup(t.comp) === "2la";
        if (comp === "other") return ["2lb", "media", "other"].includes(getLeagueGroup(t.comp));
        return String(t.comp || "").toLowerCase() === String(comp).toLowerCase();
      });
      let settledCount = 0;
      let totalBonus = 0;
      let totalCut = 0;
      for (const t of list) {
        const r = settleClubBoardGoals(ctx, t.id, { season: targetSeason, force: !!force, byAdmin: true });
        if (r.ok && r.result) {
          settledCount++;
          if (r.result.deltaEur > 0) totalBonus += r.result.deltaEur;
          if (r.result.deltaEur < 0) totalCut += Math.abs(r.result.deltaEur);
        }
      }
      res.json({
        ok: 1,
        settledCount,
        totalBonus,
        totalCut,
        message: `Подведены итоги для ${settledCount} клубов (премии: +${formatEur(totalBonus)}, урезания: -${formatEur(totalCut)})`,
      });
    } catch (err: any) {
      return ctx.fail(res, err?.message || "Ошибка подведения итогов", 500);
    }
  });
}
