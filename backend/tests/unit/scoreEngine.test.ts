import { describe, expect, it } from 'vitest';
import {
  calculateEconomy,
  calculateRunRate,
  calculateStrikeRate,
  formatOvers,
  getRunsBucket,
  scorePredictionBucket,
} from '@krikbuzz/shared';
import {
  computeInningsScorecard,
  emptyExtras,
  isBowlerWicket,
  type ScoreBallInput,
} from '../../src/services/cricket/scoreEngine.service.js';
import {
  normalizeCricApiMatch,
  normalizeCricApiScorecard,
  providerOversToLegalBalls,
} from '../../src/services/cricket/providers/providerNormalizer.js';
import {
  validateNumbersAgainstFacts,
  validatePlayerStatAssociations,
} from '../../src/services/ai/askMatch.service.js';
import { generateFallbackCommentary } from '../../src/services/ai/commentary.service.js';
import { checkLocalAbuseFilter } from '../../src/services/ai/moderation.service.js';
import { DEMO_SCRIPT } from '../../src/services/simulator/matchScript.js';

const teamA = { id: 'tA', name: 'Team A', shortName: 'TMA' };
const teamB = { id: 'tB', name: 'Team B', shortName: 'TMB' };

function makeBall(overrides: Partial<ScoreBallInput>): ScoreBallInput {
  return {
    innings: 1,
    overNumber: 0,
    deliveryNumber: 1,
    displayOver: '0.1',
    battingTeamId: 'tA',
    bowlingTeamId: 'tB',
    batterId: 'p1',
    batterName: 'Batter One',
    nonStrikerId: 'p2',
    nonStrikerName: 'Batter Two',
    bowlerId: 'b1',
    bowlerName: 'Bowler One',
    batterRuns: 0,
    extras: emptyExtras(),
    totalRuns: 0,
    extraType: 'none',
    isLegalDelivery: true,
    isWicket: false,
    ...overrides,
  };
}

describe('Shared Cricket Math & Prediction Rules', () => {
  it('formats overs notation correctly (4.3 = 27 legal balls)', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(27)).toBe('4.3');
  });

  it('guards against division by zero', () => {
    expect(calculateRunRate(10, 0)).toBe(0);
    expect(calculateStrikeRate(5, 0)).toBe(0);
    expect(calculateEconomy(12, 0)).toBe(0);
  });

  it('maps runs to buckets and scores exact / adjacent / non-adjacent correctly', () => {
    expect(getRunsBucket(0)).toBe('0-5');
    expect(getRunsBucket(5)).toBe('0-5');
    expect(getRunsBucket(6)).toBe('6-10');
    expect(getRunsBucket(10)).toBe('6-10');
    expect(getRunsBucket(11)).toBe('11+');
    expect(getRunsBucket(15)).toBe('11+');

    expect(scorePredictionBucket('6-10', '6-10')).toBe(10);
    expect(scorePredictionBucket('6-10', '11+')).toBe(3);
    expect(scorePredictionBucket('6-10', '0-5')).toBe(3);
    expect(scorePredictionBucket('0-5', '11+')).toBe(0);
    expect(scorePredictionBucket('11+', '0-5')).toBe(0);
  });
});

describe('Score Engine', () => {
  it('handles wides, no-balls, byes, leg-byes, and run-outs accurately', () => {
    const balls: ScoreBallInput[] = [
      // Legal dot
      makeBall({ deliveryNumber: 1, displayOver: '0.1', batterRuns: 0, totalRuns: 0 }),
      // Wide (illegal, not ball faced, charged to bowler)
      makeBall({
        deliveryNumber: 2,
        displayOver: '0.2',
        extraType: 'wide',
        isLegalDelivery: false,
        extras: { ...emptyExtras(), wides: 1, total: 1 },
        totalRuns: 1,
      }),
      // No-ball with boundary 4 (illegal, counts as ball faced, 5 charged to bowler)
      makeBall({
        deliveryNumber: 3,
        displayOver: '0.2',
        extraType: 'no_ball',
        isLegalDelivery: false,
        batterRuns: 4,
        extras: { ...emptyExtras(), noBalls: 1, total: 1 },
        totalRuns: 5,
      }),
      // Bye 2 (legal, NOT charged to bowler)
      makeBall({
        deliveryNumber: 4,
        displayOver: '0.2',
        extraType: 'bye',
        isLegalDelivery: true,
        extras: { ...emptyExtras(), byes: 2, total: 2 },
        totalRuns: 2,
      }),
      // Leg-bye 1 (legal, NOT charged to bowler)
      makeBall({
        deliveryNumber: 5,
        displayOver: '0.3',
        extraType: 'leg_bye',
        isLegalDelivery: true,
        extras: { ...emptyExtras(), legByes: 1, total: 1 },
        totalRuns: 1,
      }),
      // Run-out (legal, does NOT credit bowler wicket)
      makeBall({
        deliveryNumber: 6,
        displayOver: '0.4',
        isLegalDelivery: true,
        isWicket: true,
        dismissalType: 'run_out',
        dismissedPlayerId: 'p1',
        dismissedPlayerName: 'Batter One',
        fielderName: 'Fielder X',
      }),
    ];

    const sc = computeInningsScorecard(1, balls, teamA, teamB);
    expect(sc.runs).toBe(9);
    expect(sc.wickets).toBe(1);
    expect(sc.legalBalls).toBe(4);
    expect(sc.overs).toBe('0.4');
    expect(sc.extras.wides).toBe(1);
    expect(sc.extras.noBalls).toBe(1);
    expect(sc.extras.byes).toBe(2);
    expect(sc.extras.legByes).toBe(1);
    expect(sc.extras.total).toBe(5);

    const bowler = sc.bowlers[0];
    expect(bowler.wickets).toBe(0); // run-out not credited to bowler
    expect(bowler.runsConceded).toBe(6); // 1 wide + 1 nb + 4 bat; excludes 2 byes + 1 leg bye
    expect(bowler.legalBalls).toBe(4);

    const batter = sc.batters.find((b) => b.playerId === 'p1')!;
    expect(batter.runs).toBe(4);
    expect(batter.ballsFaced).toBe(5); // excludes the wide!
    expect(batter.isOut).toBe(true);
    expect(batter.dismissalText).toBe('run out (Fielder X)');
  });

  it('correctly restricts bowler-credited wickets on no-ball and wide', () => {
    expect(isBowlerWicket('caught', 'none')).toBe(true);
    expect(isBowlerWicket('run_out', 'none')).toBe(false);
    expect(isBowlerWicket('bowled', 'no_ball')).toBe(false);
    expect(isBowlerWicket('stumped', 'wide')).toBe(true);
    expect(isBowlerWicket('caught', 'wide')).toBe(false);
  });
});

describe('Provider Normalizer, AI Guards & Demo Script', () => {
  it('converts provider float overs safely', () => {
    expect(providerOversToLegalBalls(14.3)).toBe(87);
    expect(providerOversToLegalBalls(0)).toBe(0);
  });

  it('normalizes CricketData match as snapshot_only (never fabricates ball-by-ball)', () => {
    const m = normalizeCricApiMatch({
      id: 'abc-123',
      name: 'Sample XI vs Test XI, Friendly T20',
      matchType: 't20',
      status: 'Sample XI need 20 runs',
      venue: 'Test Ground',
      matchStarted: true,
      matchEnded: false,
      teams: ['Sample XI', 'Test XI'],
      score: [{ r: 120, w: 4, o: 14.3, inning: 'Sample XI Inning 1' }],
    });
    expect(m).not.toBeNull();
    expect(m!.dataGranularity).toBe('snapshot_only');
    expect(m!.currentScore?.legalBalls).toBe(87);
    expect(m!.status).toBe('live');
  });

  it('attributes comma-separated CricketData inning labels to the leading batting team', () => {
    const m = normalizeCricApiMatch({
      id: 'th-uzb-1',
      name: 'Thailand vs Uzbekistan, 4th T20I',
      matchType: 't20',
      status: 'Thailand won by 5 wkts',
      matchStarted: true,
      matchEnded: true,
      teams: ['Thailand', 'Uzbekistan'],
      teamInfo: [
        { name: 'Thailand', shortname: 'THAI' },
        { name: 'Uzbekistan', shortname: 'UZB' },
      ],
      score: [
        { r: 130, w: 3, o: 20, inning: 'uzbekistan Inning 1' },
        { r: 133, w: 5, o: 14.2, inning: 'Thailand,Uzbekistan Inning 1' },
      ],
    });
    expect(m!.inningsScores[0].battingTeamShort).toBe('UZB');
    expect(m!.inningsScores[1].battingTeamShort).toBe('THAI');
  });

  it('handles reversed comma-separated 2nd inning labels and missing matchType on real Tests', () => {
    const m = normalizeCricApiMatch({
      id: 'sa-eng-2',
      name: 'South Africa vs England, 2nd Test, England tour of South Africa, 2026-27',
      // matchType intentionally omitted (observed live on CricketData.org)
      status: 'Day 1: Stumps - England trail by 239 runs',
      matchStarted: true,
      matchEnded: false,
      teams: ['South Africa', 'England'],
      teamInfo: [
        { name: 'England', shortname: 'ENG' },
        { name: 'South Africa', shortname: 'RSA' },
      ],
      score: [
        { r: 247, w: 10, o: 75.4, inning: 'south africa Inning 1' },
        { r: 8, w: 0, o: 4, inning: 'South Africa,England Inning 1' },
      ],
    });
    expect(m!.format).toBe('test');
    expect(m!.oversPerInnings).toBe(90);
    expect(m!.status).toBe('live');
    expect(m!.inningsScores[0].battingTeamShort).toBe('RSA');
    expect(m!.inningsScores[1].battingTeamShort).toBe('ENG');
  });

  it('normalizes real CricketData /match_scorecard into ScorecardDTO with topScorer & highestWicketTaker', () => {
    const sc = normalizeCricApiScorecard(
      {
        scorecard: [
          {
            inning: 'uzbekistan Inning 1',
            batting: [
              { batsman: { id: 'p1', name: 'Ali Mumtaz' }, r: 47, b: 51, '4s': 7, '6s': 1, sr: 92.16, 'dismissal-text': 'lbw b Sarawut Maliwan' },
            ],
            bowling: [
              { bowler: { id: 'b1', name: 'Sarawut Maliwan' }, o: 4, m: 0, r: 22, w: 2, wd: 1, nb: 0, eco: 5.5 },
            ],
            extras: { r: 6, w: 4, nb: 2 },
            totals: { R: 130, W: 3, O: 20, RR: 6.5 },
          },
        ],
      },
      {
        matchId: 'real-th-uzb',
        currentCycle: 1,
        lastSeq: 1,
        teams: [
          { id: 'real-thai', name: 'Thailand', shortName: 'THAI' },
          { id: 'real-uzb', name: 'Uzbekistan', shortName: 'UZB' },
        ],
        inningsScores: [],
        resultText: 'Thailand won by 5 wkts',
      }
    );
    expect(sc).not.toBeNull();
    expect(sc!.innings[0].battingTeam.shortName).toBe('UZB');
    expect(sc!.topScorer?.name).toBe('Ali Mumtaz');
    expect(sc!.topScorer?.runs).toBe(47);
    expect(sc!.highestWicketTaker?.name).toBe('Sarawut Maliwan');
    expect(sc!.highestWicketTaker?.wickets).toBe(2);
  });

  it('rejects hallucinated numbers in AI responses', () => {
    expect(validateNumbersAgainstFacts('Top scorer has 54 runs off 32 balls.', '{"runs":54,"balls":32}')).toBe(true);
    expect(validateNumbersAgainstFacts('Top scorer has 99 runs off 32 balls.', '{"runs":54,"balls":32}')).toBe(false);
  });

  it('catches swapped player-to-stat associations in AI responses', () => {
    const facts = [
      { name: 'Kabir Nair', allowedNumbers: [34, 15] },
      { name: 'Dev Patel', allowedNumbers: [55, 27] },
    ];
    expect(validatePlayerStatAssociations('Kabir Nair scored 34 runs off 15 balls.', facts)).toBe(true);
    // 55 exists in Dev Patel's stats, NOT Kabir Nair's -> MUST fail!
    expect(validatePlayerStatAssociations('Kabir Nair scored 55 runs off 27 balls.', facts)).toBe(false);
  });

  it('generates deterministic fallback commentary for key delivery types', () => {
    const base = {
      matchId: 'demo',
      cycle: 1,
      seq: 1,
      innings: 1,
      overNumber: 0,
      deliveryNumber: 1,
      displayOver: '0.1',
      battingTeamId: 'tA',
      bowlingTeamId: 'tB',
      batterId: 'p1',
      batterName: 'Aarav Mehta',
      nonStrikerId: 'p2',
      nonStrikerName: 'Kabir Nair',
      bowlerId: 'b1',
      bowlerName: 'Harsh Tiwari',
      batterRuns: 6,
      extras: emptyExtras(),
      totalRuns: 6,
      extraType: 'none' as const,
      isLegalDelivery: true,
      isWicket: false,
      scoreAfter: { runs: 6, wickets: 0, legalBalls: 1, overs: '0.1' },
      timestamp: new Date().toISOString(),
    };
    expect(generateFallbackCommentary(base)).toContain('SIX!');
    expect(generateFallbackCommentary({ ...base, batterRuns: 0, totalRuns: 0 })).toContain('Dot ball');
    expect(generateFallbackCommentary({ ...base, isWicket: true, dismissalType: 'bowled' })).toContain('WICKET!');
  });

  it('blocks abusive chat locally while permitting normal cheering', () => {
    expect(checkLocalAbuseFilter('What a massive six!').blocked).toBe(false);
    expect(checkLocalAbuseFilter('you are a motherfucker').blocked).toBe(true);
    expect(checkLocalAbuseFilter('join free bet whatsapp tips').blocked).toBe(true);
  });

  it('generates a rich deterministic 2-innings demo script with extras and wickets', () => {
    expect(DEMO_SCRIPT.innings1.length).toBeGreaterThan(80);
    expect(DEMO_SCRIPT.innings2.length).toBeGreaterThan(40);
    expect(DEMO_SCRIPT.target).toBeGreaterThan(50);
    expect(DEMO_SCRIPT.innings1.some((b) => b.extraType === 'wide')).toBe(true);
    expect(DEMO_SCRIPT.innings1.some((b) => b.extraType === 'no_ball')).toBe(true);
    expect(DEMO_SCRIPT.innings1.some((b) => b.isWicket)).toBe(true);
  });
});
