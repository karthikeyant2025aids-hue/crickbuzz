import type { DismissalType, ExtraType, TeamRefDTO } from '@krikbuzz/shared';

export interface ScriptPlayer {
  playerId: string;
  name: string;
  role: 'batter' | 'bowler' | 'allrounder' | 'wicketkeeper';
  battingStyle: string;
  bowlingStyle: string;
}

export interface ScriptDelivery {
  scriptBallId: string;
  innings: 1 | 2;
  overNumber: number; // zero-based (0..19)
  deliveryNumber: number; // 1-based sequence within over
  displayOver: string;
  battingTeamId: string;
  bowlingTeamId: string;
  batterId: string;
  batterName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  batterRuns: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penaltyRuns: number;
    total: number;
  };
  totalRuns: number;
  extraType: ExtraType;
  isLegalDelivery: boolean;
  isWicket: boolean;
  dismissedPlayerId: string | null;
  dismissedPlayerName: string | null;
  dismissalType: DismissalType | null;
  fielderName: string | null;
  scoreAfter: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };
}

export const DEMO_MATCH_ID = 'demo';
export const DEMO_OVERS_PER_INNINGS = 20;

export const DEMO_TEAMS: [TeamRefDTO, TeamRefDTO] = [
  {
    id: 'team-emc',
    name: 'Emerald Chargers',
    shortName: 'EMC',
    color: '#087F5B',
    logoUrl: '',
  },
  {
    id: 'team-hbk',
    name: 'Harbor Kings',
    shortName: 'HBK',
    color: '#10243A',
    logoUrl: '',
  },
];

export const DEMO_SQUADS: Record<string, ScriptPlayer[]> = {
  'team-emc': [
    { playerId: 'emc-1', name: 'Aarav Mehta', role: 'batter', battingStyle: 'Right-hand bat', bowlingStyle: '' },
    { playerId: 'emc-2', name: 'Kabir Nair', role: 'wicketkeeper', battingStyle: 'Left-hand bat', bowlingStyle: '' },
    { playerId: 'emc-3', name: 'Rohan Deshmukh', role: 'batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break' },
    { playerId: 'emc-4', name: 'Dev Patel', role: 'allrounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
    { playerId: 'emc-5', name: 'Siddharth Rao', role: 'batter', battingStyle: 'Left-hand bat', bowlingStyle: '' },
    { playerId: 'emc-6', name: 'Nikhil Verma', role: 'allrounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm orthodox' },
    { playerId: 'emc-7', name: 'Arjun Kulkarni', role: 'allrounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium' },
    { playerId: 'emc-8', name: 'Pranav Joshi', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
    { playerId: 'emc-9', name: 'Yash Sharma', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break' },
    { playerId: 'emc-10', name: 'Vikram Menon', role: 'bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast-medium' },
    { playerId: 'emc-11', name: 'Karan Iyer', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  ],
  'team-hbk': [
    { playerId: 'hbk-1', name: 'Liam Brooks', role: 'batter', battingStyle: 'Right-hand bat', bowlingStyle: '' },
    { playerId: 'hbk-2', name: 'Ishaan Kapoor', role: 'wicketkeeper', battingStyle: 'Right-hand bat', bowlingStyle: '' },
    { playerId: 'hbk-3', name: 'Daniel Reid', role: 'batter', battingStyle: 'Left-hand bat', bowlingStyle: '' },
    { playerId: 'hbk-4', name: 'Tanmay Bhat', role: 'allrounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break' },
    { playerId: 'hbk-5', name: 'Marcus Cole', role: 'batter', battingStyle: 'Right-hand bat', bowlingStyle: '' },
    { playerId: 'hbk-6', name: 'Samir Qureshi', role: 'allrounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast-medium' },
    { playerId: 'hbk-7', name: 'Owen Grant', role: 'allrounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium' },
    { playerId: 'hbk-8', name: 'Harsh Tiwari', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break' },
    { playerId: 'hbk-9', name: 'Ben Fletcher', role: 'bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast' },
    { playerId: 'hbk-10', name: 'Varun Reddy', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium' },
    { playerId: 'hbk-11', name: 'Aditya Sen', role: 'bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast' },
  ],
};

// Deterministic Mulberry32 PRNG so tests and demo cycles are completely reproducible
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateInningsScript(
  innings: 1 | 2,
  battingTeam: TeamRefDTO,
  bowlingTeam: TeamRefDTO,
  seed: number,
  target?: number
): ScriptDelivery[] {
  const rng = createRng(seed);
  const battingSquad = DEMO_SQUADS[battingTeam.id];
  const bowlingSquad = DEMO_SQUADS[bowlingTeam.id];
  const bowlers = bowlingSquad.slice(6, 11); // 5 primary bowlers (4 overs each)

  const deliveries: ScriptDelivery[] = [];
  let strikerIdx = 0;
  let nonStrikerIdx = 1;
  let nextBatterIdx = 2;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let counter = 0;

  for (let over = 0; over < DEMO_OVERS_PER_INNINGS; over += 1) {
    if (wickets >= 10) break;
    if (typeof target === 'number' && runs >= target) break;

    const bowler = bowlers[(over + (innings === 2 ? 2 : 0)) % bowlers.length];
    let legalInOver = 0;
    let deliveryInOver = 0;

    while (legalInOver < 6) {
      if (wickets >= 10) break;
      if (typeof target === 'number' && runs >= target) break;

      deliveryInOver += 1;
      counter += 1;
      const striker = battingSquad[strikerIdx];
      const nonStriker = battingSquad[nonStrikerIdx];

      const r = rng();
      let batterRuns = 0;
      let extraType: ExtraType = 'none';
      let isLegalDelivery = true;
      let isWicket = false;
      let dismissalType: DismissalType | null = null;
      let dismissedPlayerId: string | null = null;
      let dismissedPlayerName: string | null = null;
      let fielderName: string | null = null;
      const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penaltyRuns: 0, total: 0 };

      // Guarantee realistic variety including wides, no-balls, byes, leg-byes, fours, sixes & wickets
      if (r < 0.032) {
        extraType = 'wide';
        isLegalDelivery = false;
        extras.wides = r < 0.008 ? 2 : 1;
        extras.total = extras.wides;
      } else if (r < 0.052) {
        extraType = 'no_ball';
        isLegalDelivery = false;
        extras.noBalls = 1;
        extras.total = 1;
        batterRuns = r < 0.038 ? 4 : r < 0.044 ? 1 : 0;
      } else if (r < 0.064) {
        extraType = 'bye';
        extras.byes = r < 0.058 ? 1 : 4;
        extras.total = extras.byes;
      } else if (r < 0.082) {
        extraType = 'leg_bye';
        extras.legByes = r < 0.078 ? 1 : 2;
        extras.total = extras.legByes;
      } else if (r < 0.132 && wickets < 9) {
        isWicket = true;
        const wkRoll = rng();
        if (wkRoll < 0.35) {
          dismissalType = 'caught';
          fielderName = bowlingSquad[Math.floor(rng() * 7)].name;
        } else if (wkRoll < 0.58) {
          dismissalType = 'bowled';
        } else if (wkRoll < 0.74) {
          dismissalType = 'lbw';
        } else if (wkRoll < 0.86) {
          dismissalType = 'run_out';
          fielderName = bowlingSquad[Math.floor(rng() * 7)].name;
          // Occasionally run out non-striker on a single attempt
          if (rng() < 0.35) {
            dismissedPlayerId = nonStriker.playerId;
            dismissedPlayerName = nonStriker.name;
          }
        } else {
          dismissalType = 'stumped';
          fielderName = bowlingSquad[1].name;
        }
        if (!dismissedPlayerId) {
          dismissedPlayerId = striker.playerId;
          dismissedPlayerName = striker.name;
        }
      } else if (r < 0.38) {
        batterRuns = 0;
      } else if (r < 0.67) {
        batterRuns = 1;
      } else if (r < 0.77) {
        batterRuns = 2;
      } else if (r < 0.79) {
        batterRuns = 3;
      } else if (r < 0.925) {
        batterRuns = 4;
      } else {
        batterRuns = 6;
      }

      const totalRuns = batterRuns + extras.total;
      runs += totalRuns;
      if (isLegalDelivery) {
        legalBalls += 1;
        legalInOver += 1;
      }
      if (isWicket) {
        wickets += 1;
      }

      const displayOver = `${over}.${legalInOver > 0 ? legalInOver : 1}`;
      deliveries.push({
        scriptBallId: `demo-i${innings}-${String(counter).padStart(3, '0')}`,
        innings,
        overNumber: over,
        deliveryNumber: deliveryInOver,
        displayOver: isLegalDelivery ? `${over}.${legalInOver}` : `${over}.${legalInOver + 1}`,
        battingTeamId: battingTeam.id,
        bowlingTeamId: bowlingTeam.id,
        batterId: striker.playerId,
        batterName: striker.name,
        nonStrikerId: nonStriker.playerId,
        nonStrikerName: nonStriker.name,
        bowlerId: bowler.playerId,
        bowlerName: bowler.name,
        batterRuns,
        extras,
        totalRuns,
        extraType,
        isLegalDelivery,
        isWicket,
        dismissedPlayerId,
        dismissedPlayerName,
        dismissalType,
        fielderName,
        scoreAfter: {
          runs,
          wickets,
          legalBalls,
          overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
        },
      });

      // Handle wicket replacement
      if (isWicket) {
        if (nextBatterIdx < battingSquad.length) {
          if (dismissedPlayerId === nonStriker.playerId) {
            nonStrikerIdx = nextBatterIdx;
          } else {
            strikerIdx = nextBatterIdx;
          }
          nextBatterIdx += 1;
        }
      } else {
        // Rotate strike on odd running runs
        const runningRuns = batterRuns + extras.byes + extras.legByes;
        if (extraType !== 'wide' && runningRuns % 2 === 1) {
          [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
        } else if (extraType === 'wide' && extras.wides % 2 === 0) {
          [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
        }
      }

      void displayOver;
    }

    // Rotate strike at end of over
    [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
  }

  return deliveries;
}

const INN1_SCRIPT = generateInningsScript(1, DEMO_TEAMS[0], DEMO_TEAMS[1], 20250412);
const INN1_TOTAL = INN1_SCRIPT[INN1_SCRIPT.length - 1]?.scoreAfter.runs ?? 160;
export const DEMO_TARGET = INN1_TOTAL + 1;
const INN2_SCRIPT = generateInningsScript(2, DEMO_TEAMS[1], DEMO_TEAMS[0], 20250499, DEMO_TARGET);

export const DEMO_SCRIPT = {
  innings1: INN1_SCRIPT,
  innings2: INN2_SCRIPT,
  target: DEMO_TARGET,
};
