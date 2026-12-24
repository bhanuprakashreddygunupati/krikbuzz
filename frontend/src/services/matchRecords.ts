/**
 * The records of matches already played — the full scorecard, the whole commentary, the names of the day and the
 * conditions — for the fans who want to study the game. The backend keeps them under /api/matches/{id}/records;
 * when the server has nothing (or is not there yet) the built-in books below open just the same, so the record
 * section is never empty.
 */

import type { ResultLine } from './fixtures';

export interface RecordTeamRef {
  id: string;
  name: string;
  shortName: string;
}

export interface RecordBattingRow {
  name: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
}

export interface RecordBowlingRow {
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
}

export interface RecordInnings {
  number: number;
  battingTeamId: string;
  battingTeam: string;
  bowlingTeamId: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  batting: RecordBattingRow[];
  bowling: RecordBowlingRow[];
}

export interface RecordCommentaryLine {
  innings: number;
  over: number;
  ball: number;
  text: string;
}

export interface RecordMatchup {
  batter: string;
  bowler: string;
  balls: number;
  runs: number;
  fours: number;
  sixes: number;
  dismissals: number;
}

export interface FullRecord {
  id: string;
  matchId: string;
  title: string;
  format: string;
  venue: string;
  /** ISO instant the game ended, when the record knows it. */
  endedAt: string | null;
  result: string;
  tossText: string | null;
  teams: RecordTeamRef[];
  innings: RecordInnings[];
  manOfTheMatch: string | null;
  manOfTheSeries: string | null;
  pitch: string;
  weather: string;
  commentary: RecordCommentaryLine[];
  matchups: RecordMatchup[];
}

export interface RecordSummaryLine {
  id: string;
  title: string;
  format: string;
  venue: string;
  endedAt: string | null;
  result: string;
  manOfTheMatch: string | null;
  teams: { id: string; name: string; shortName: string; runs: number | null; wickets: number | null; overs: string | null }[];
}

export interface RecordAnalysis {
  pitch: string;
  weather: string;
  matchups: RecordMatchup[];
  insights: string[];
}

export interface RecordAnswer {
  question: string;
  answer: string;
  source: 'RECORD';
  facts: string[];
}

// ---------------------------------------------------------------- the builders the books are written with

const NOT_OUT = 'not out';
const PITCH_GREEN = 'Green top — seam and swing for the quicks up front';
const PITCH_BELTER = 'Flat belter — true bounce, nothing for the bowlers';
const PITCH_TURNER = 'Dry turner — grip and turn for the spinners';
const PITCH_TWO_PACED = 'Two-paced — variable bounce, hard to trust the carry';
const WEATHER_OVERCAST = 'Overcast, 21°C — heavy air, seamers like it';
const WEATHER_WARM = 'Warm afternoon, 31°C — tired legs, straight boundaries';
const WEATHER_HUMID = 'Humid floodlit evening, 27°C — the ball will swing';
const WEATHER_CLEAR = 'Clear evening, 24°C — barely a breath of wind';

/** Every name used in the built-in books, once. */
const N = {
  sharma: 'R Sharma', jaiswal: 'Y Jaiswal', kohli: 'V Kohli', yadav: 'S Yadav', pant: 'R Pant', pandya: 'H Pandya',
  jadeja: 'R Jadeja', patel: 'A Patel', kuldeep: 'K Yadav', arshdeep: 'A Singh', bumrah: 'J Bumrah',
  head: 'T Head', warner: 'D Warner', marsh: 'M Marsh', smith: 'S Smith', maxwell: 'G Maxwell', inglis: 'J Inglis',
  stoinis: 'M Stoinis', cummins: 'P Cummins', starc: 'M Starc', zampa: 'A Zampa', hazlewood: 'J Hazlewood',
  williamson: 'K Williamson', allen: 'F Allen', mitchell: 'D Mitchell', neesham: 'J Neesham', santner: 'M Santner',
  boult: 'T Boult', henry: 'M Henry',Phillips: 'G Phillips',
  babar: 'B Azam', rizwan: 'M Rizwan', fakhar: 'F Zaman', salman: 'S Agha', shaheen: 'S Afridi', haris: 'H Rauf',
  root: 'J Root', brook: 'H Brook', butler: 'J Buttler', stokes: 'B Stokes', archer: 'J Archer', rashid: 'A Rashid',
  rabada: 'K Rabada', dekock: 'Q de Kock', markram: 'A Markram', klaasen: 'H Klaasen', jansen: 'M Jansen',
  maphaka: 'K Maphaka', ava: 'A Yadav',
  hope: 'S Hope', pooran: 'N Pooran', powell: 'R Powell', joseph: 'A Joseph', motie: 'G Motie',
  hasaranga: 'W Hasaranga', nissanka: 'P Nissanka', mendis: 'K Mendis', shanaka: 'D Shanaka',
} as const;

const INDIA: RecordTeamRef = { id: 'ind', name: 'India', shortName: 'IND' };
const AUSTRALIA: RecordTeamRef = { id: 'aus', name: 'Australia', shortName: 'AUS' };
const NEW_ZEALAND: RecordTeamRef = { id: 'nz', name: 'New Zealand', shortName: 'NZ' };
const PAKISTAN: RecordTeamRef = { id: 'pak', name: 'Pakistan', shortName: 'PAK' };
const ENGLAND: RecordTeamRef = { id: 'eng', name: 'England', shortName: 'ENG' };
const SOUTH_AFRICA: RecordTeamRef = { id: 'sa', name: 'South Africa', shortName: 'SA' };
const WEST_INDIES_TEAM: RecordTeamRef = { id: 'wi', name: 'West Indies', shortName: 'WI' };
const SRI_LANKA_TEAM: RecordTeamRef = { id: 'sl', name: 'Sri Lanka', shortName: 'SL' };

function bat(name: string, dismissal: string, runs: number, balls: number, fours: number, sixes: number): RecordBattingRow {
  return { name, dismissal, runs, balls, fours, sixes, out: dismissal !== NOT_OUT };
}

function bowl(name: string, overs: string, maidens: number, runs: number, wickets: number): RecordBowlingRow {
  const [whole, part] = overs.split('.');
  const balls = Number(whole) * 6 + Number(part);
  return { name, overs, maidens, runs, wickets, economy: balls === 0 ? 0 : Math.round((runs * 600) / balls) / 100 };
}

function inningsCard(
  number: number, batting: RecordTeamRef, bowlingSide: RecordTeamRef, runs: number, wickets: number, overs: string,
  battingCard: RecordBattingRow[], bowlingCard: RecordBowlingRow[],
): RecordInnings {
  return {
    number, battingTeamId: batting.id, battingTeam: batting.name, bowlingTeamId: bowlingSide.id,
    bowlingTeam: bowlingSide.name, runs, wickets, overs, batting: battingCard, bowling: bowlingCard,
  };
}

function line(innings: number, over: number, ball: number, text: string): RecordCommentaryLine {
  return { innings, over, ball, text };
}

function duel(batter: string, bowler: string, balls: number, runs: number, fours: number, sixes: number, dismissals: number): RecordMatchup {
  return { batter, bowler, balls, runs, fours, sixes, dismissals };
}

function book(
  id: string, title: string, format: string, venue: string, endedAt: string | null, result: string,
  tossText: string | null, teams: RecordTeamRef[], innings: RecordInnings[], manOfTheMatch: string | null,
  manOfTheSeries: string | null, pitch: string, weather: string, commentary: RecordCommentaryLine[],
  matchups: RecordMatchup[],
): FullRecord {
  return { id, matchId: 'demo', title, format, venue, endedAt, result, tossText, teams, innings, manOfTheMatch,
    manOfTheSeries, pitch, weather, commentary, matchups };
}

function historicAustraliaSouthAfrica(): FullRecord {
  return book(
    'hist-aus-sa', 'AUS vs SA', 'T20I', 'Melbourne Cricket Ground', '2026-12-20T14:35:00Z',
    'Australia Won by 24 Runs', 'South Africa won the toss and chose to field', [AUSTRALIA, SOUTH_AFRICA],
    [
      inningsCard(1, AUSTRALIA, SOUTH_AFRICA, 186, 6, '20',
        [
          bat(N.head, 'c de Kock b Rabada', 74, 49, 8, 3),
          bat(N.warner, 'b Jansen', 21, 15, 3, 1),
          bat(N.smith, 'c Klaasen b Jansen', 28, 22, 2, 1),
          bat(N.maxwell, 'b Rabada', 32, 17, 2, 3),
          bat(N.inglis, NOT_OUT, 18, 12, 1, 1),
          bat(N.stoinis, 'c de Kock b Maphaka', 6, 4, 0, 1),
          bat(N.cummins, NOT_OUT, 4, 1, 1, 0),
        ],
        [
          bowl(N.rabada, '4.0', 0, 28, 2), bowl(N.jansen, '4.0', 0, 34, 2), bowl(N.maphaka, '4.0', 0, 39, 1),
          bowl(N.markram, '4.0', 0, 36, 0),
        ]),
      inningsCard(2, SOUTH_AFRICA, AUSTRALIA, 162, 8, '20',
        [
          bat(N.dekock, 'c Inglis b Cummins', 39, 27, 4, 2),
          bat(N.markram, 'b Zampa', 24, 20, 2, 1),
          bat(N.klaasen, 'c Head b Zampa', 31, 18, 1, 3),
          bat(N.jansen, 'b Starc', 12, 9, 1, 1),
          bat(N.rabada, NOT_OUT, 15, 11, 1, 1),
        ],
        [
          bowl(N.starc, '4.0', 0, 31, 1), bowl(N.cummins, '4.0', 0, 29, 1), bowl(N.zampa, '4.0', 0, 30, 3),
          bowl(N.hazlewood, '4.0', 1, 24, 2),
        ]),
    ],
    N.head, null, PITCH_BELTER, WEATHER_CLEAR,
    [
      line(1, 2, 1, 'Head pulls Maphaka into the second tier — the MCG roar carries down the river.'),
      line(1, 9, 4, 'Head reaches fifty off 30 balls and South Africa are already hunting the ball.'),
      line(1, 19, 3, '186 for 6. Maxwell’s cameo and Head’s powerplay have set a furnace.'),
      line(2, 6, 2, 'de Kock answers with a savage pull, but Cummins has the last laugh next over.'),
      line(2, 12, 0, 'Zampa slides one through Klaasen — the one wicket Australia truly feared.'),
      line(2, 19, 5, 'Australia win by 24 runs, and the series stays alive going to Adelaide.'),
    ],
    [
      duel(N.head, N.rabada, 12, 16, 2, 1, 1), duel(N.dekock, N.cummins, 9, 8, 1, 0, 1),
      duel(N.klaasen, N.zampa, 8, 9, 0, 1, 1), duel(N.markram, N.zampa, 7, 5, 1, 0, 1),
    ],
  );
}

function historicWestIndiesSriLanka(): FullRecord {
  return book(
    'hist-wi-sl', 'WI vs SL', 'T20I', 'Kensington Oval, Bridgetown', '2026-12-19T22:00:00Z',
    'West Indies Won by 5 Wickets', 'West Indies won the toss and chose to field', [WEST_INDIES_TEAM, SRI_LANKA_TEAM],
    [
      inningsCard(1, SRI_LANKA_TEAM, WEST_INDIES_TEAM, 154, 7, '20',
        [
          bat(N.nissanka, 'c Hope b Joseph', 41, 33, 4, 1),
          bat(N.mendis, 'b Motie', 28, 25, 2, 1),
          bat(N.shanaka, 'c Powell b Joseph', 24, 18, 1, 1),
          bat(N.hasaranga, NOT_OUT, 21, 12, 1, 2),
        ],
        [
          bowl(N.joseph, '4.0', 0, 24, 2), bowl(N.motie, '4.0', 0, 27, 1), bowl(N.powell, '2.0', 0, 19, 0),
        ]),
      inningsCard(2, WEST_INDIES_TEAM, SRI_LANKA_TEAM, 158, 5, '19.1',
        [
          bat(N.hope, 'c Mendis b Shanaka', 32, 28, 3, 0),
          bat(N.pooran, NOT_OUT, 66, 38, 4, 5),
          bat(N.powell, 'b Hasaranga', 27, 16, 1, 3),
        ],
        [
          bowl(N.hasaranga, '4.0', 0, 29, 1), bowl(N.shanaka, '3.1', 0, 30, 1), bowl(N.mendis, '2.0', 0, 21, 0),
        ]),
    ],
    N.pooran, null, PITCH_TWO_PACED, WEATHER_HUMID,
    [
      line(1, 5, 3, 'Nissanka drives Joseph through cover — the Oval is quiet and the rate is healthy.'),
      line(1, 14, 2, 'Motie bowls Mendis behind his legs and the middle order wobbles.'),
      line(1, 19, 4, '154 for 7. Honest, but this deck has bigger scores in it under lights.'),
      line(2, 7, 1, 'Pooran arrives, takes guard on leg stump, and the ground lifts.'),
      line(2, 15, 3, 'Six, six, four — Pooran is playing a different game altogether.'),
      line(2, 19, 1, 'Pooran sails past the target with five balls to spare. Bridgetown belongs to him tonight.'),
    ],
    [
      duel(N.pooran, N.hasaranga, 11, 19, 1, 2, 0), duel(N.hope, N.shanaka, 8, 7, 1, 0, 1),
      duel(N.nissanka, N.joseph, 10, 9, 1, 0, 1),
    ],
  );
}

// ---------------------------------------------------------------- the three chapters of the demo arena

function chapterOne(): FullRecord {
  return book(
    'demo:chapter-1', 'India vs Australia', 'T20', 'Eden Gardens, Kolkata', '2026-12-19T14:35:00Z',
    'India won by 8 runs', 'Australia won the toss and chose to field', [INDIA, AUSTRALIA],
    [
      inningsCard(1, INDIA, AUSTRALIA, 183, 7, '20',
        [
          bat(N.sharma, 'c Inglis b Starc', 41, 28, 5, 1),
          bat(N.jaiswal, 'b Hazlewood', 12, 9, 2, 0),
          bat(N.kohli, 'lbw b Zampa', 22, 20, 1, 0),
          bat(N.yadav, 'c Smith b Zampa', 8, 6, 1, 0),
          bat(N.pant, NOT_OUT, 44, 31, 4, 2),
          bat(N.pandya, 'c Maxwell b Cummins', 26, 15, 1, 2),
          bat(N.jadeja, 'run out (Head)', 18, 11, 2, 0),
          bat(N.patel, 'c Warner b Cummins', 5, 3, 0, 0),
        ],
        [
          bowl(N.cummins, '4.0', 0, 33, 2), bowl(N.starc, '4.0', 0, 41, 1), bowl(N.hazlewood, '4.0', 1, 27, 1),
          bowl(N.zampa, '4.0', 0, 31, 2), bowl(N.maxwell, '4.0', 0, 34, 0),
        ]),
      inningsCard(2, AUSTRALIA, INDIA, 175, 8, '20',
        [
          bat(N.head, 'c Pant b Bumrah', 30, 22, 4, 1),
          bat(N.warner, 'b Kuldeep', 24, 19, 3, 1),
          bat(N.marsh, 'c Kohli b Jadeja', 15, 12, 1, 1),
          bat(N.smith, 'lbw b Kuldeep', 33, 28, 2, 0),
          bat(N.maxwell, 'b Kuldeep', 9, 7, 0, 1),
          bat(N.inglis, 'c Yadav b Arshdeep', 21, 15, 2, 1),
          bat(N.stoinis, 'c Jadeja b Bumrah', 17, 10, 1, 1),
          bat(N.cummins, NOT_OUT, 8, 6, 1, 0),
          bat(N.starc, 'run out (Pant)', 4, 3, 0, 0),
          bat(N.zampa, NOT_OUT, 6, 4, 1, 0),
        ],
        [
          bowl(N.bumrah, '4.0', 0, 29, 2), bowl(N.arshdeep, '4.0', 0, 36, 1), bowl(N.pandya, '4.0', 0, 38, 0),
          bowl(N.jadeja, '4.0', 0, 30, 1), bowl(N.kuldeep, '4.0', 0, 27, 3),
        ]),
    ],
    'K Yadav', N.sharma, PITCH_TURNER, WEATHER_HUMID,
    [
      line(1, 2, 0, "Starc finds Sharma's edge and Inglis takes it — the turner has company early."),
      line(1, 4, 2, "Zampa drags one past Kohli's pad. Given. The dry surface is already biting."),
      line(1, 7, 1, 'Pant sweeps Zampa into the stand — the first six of the night, and Kolkata wakes up.'),
      line(1, 12, 5, 'Yadav holes out to Smith at long-on. Zampa has two and the middle is open.'),
      line(1, 16, 3, 'Pandya goes down the ground, then flat and hard over cover — fifteen off the over.'),
      line(1, 19, 5, '183 for 7. Pant carries his bat for 44 and India have something to bowl at.'),
      line(2, 2, 1, 'Bumrah nips one back through Head — off stump out of the ground, first strike.'),
      line(2, 7, 4, 'Kuldeep tosses it wide, Warner reaches, and the stumping is quick as a flash.'),
      line(2, 11, 2, 'Smith pads up and is trapped dead in front. Kuldeep has two and the chase is wobbling.'),
      line(2, 18, 0, 'Maxwell swings across the line and loses leg stump. Kuldeep has three on his beloved turner.'),
      line(2, 19, 3, "Stoinis finds Jadeja's hands at long-on. 31 needed off 9 — the asking rate has gone."),
      line(2, 19, 5, 'Bumrah closes it out: eight runs. India take the chapter on a pitch that belonged to spin.'),
    ],
    [
      duel(N.sharma, N.starc, 11, 12, 2, 0, 1), duel(N.kohli, N.zampa, 9, 6, 1, 0, 1), duel(N.yadav, N.zampa, 5, 4, 0, 0, 1),
      duel(N.smith, N.kuldeep, 14, 11, 1, 0, 1), duel(N.warner, N.kuldeep, 8, 6, 1, 0, 1), duel(N.maxwell, N.kuldeep, 4, 9, 0, 1, 1),
      duel(N.head, N.bumrah, 10, 9, 1, 0, 1),
    ],
  );
}

function chapterTwo(): FullRecord {
  return book(
    'demo:chapter-2', 'India vs Australia', 'T20', 'Perth Strip', '2026-12-20T14:35:00Z',
    'Australia won by 5 wickets', 'Australia won the toss and chose to field', [INDIA, AUSTRALIA],
    [
      inningsCard(1, INDIA, AUSTRALIA, 147, 10, '19.2',
        [
          bat(N.sharma, 'c Inglis b Hazlewood', 8, 9, 1, 0),
          bat(N.jaiswal, 'b Starc', 3, 7, 0, 0),
          bat(N.kohli, 'c Smith b Hazlewood', 21, 24, 2, 0),
          bat(N.yadav, 'b Cummins', 14, 12, 2, 0),
          bat(N.pant, 'c Inglis b Starc', 35, 28, 3, 1),
          bat(N.pandya, 'c Marsh b Cummins', 22, 16, 1, 2),
          bat(N.jadeja, 'b Hazlewood', 17, 14, 2, 0),
          bat(N.patel, 'lbw b Zampa', 9, 8, 1, 0),
          bat(N.kuldeep, 'c Head b Starc', 4, 5, 0, 0),
          bat(N.arshdeep, 'b Cummins', 2, 2, 0, 0),
          bat(N.bumrah, NOT_OUT, 1, 1, 0, 0),
        ],
        [
          bowl(N.hazlewood, '3.2', 0, 24, 3), bowl(N.starc, '4.0', 0, 30, 3), bowl(N.cummins, '4.0', 0, 31, 3),
          bowl(N.zampa, '4.0', 0, 29, 1), bowl(N.maxwell, '4.0', 0, 31, 0),
        ]),
      inningsCard(2, AUSTRALIA, INDIA, 148, 5, '18.4',
        [
          bat(N.head, 'c Kohli b Bumrah', 12, 10, 2, 0),
          bat(N.warner, 'c Pant b Arshdeep', 20, 18, 2, 1),
          bat(N.marsh, 'b Pandya', 34, 29, 3, 1),
          bat(N.smith, NOT_OUT, 41, 35, 4, 0),
          bat(N.maxwell, 'c Jadeja b Kuldeep', 16, 10, 1, 1),
          bat(N.inglis, 'b Bumrah', 14, 11, 1, 0),
          bat(N.stoinis, NOT_OUT, 7, 5, 1, 0),
        ],
        [
          bowl(N.bumrah, '4.0', 0, 26, 2), bowl(N.arshdeep, '4.0', 0, 31, 1), bowl(N.pandya, '4.0', 0, 28, 1),
          bowl(N.jadeja, '3.0', 0, 24, 0), bowl(N.kuldeep, '3.4', 0, 25, 1),
        ]),
    ],
    N.hazlewood, N.sharma, PITCH_GREEN, WEATHER_OVERCAST,
    [
      line(1, 0, 1, "Hazlewood's second ball lifts from a length and Sharma feathers it behind. Green top, green light for the quicks."),
      line(1, 1, 4, 'Starc yorks Jaiswal stone dead. Two down, and the ball is still talking.'),
      line(1, 5, 2, 'Kohli hangs the bat out away from his body — Smith settles under it at second slip.'),
      line(1, 12, 0, 'Pant alone fights it: pulled for six, then slashed for four. 35 of real character.'),
      line(1, 16, 3, "Hazlewood returns and knocks over Jadeja's off stump with the first ball of the spell."),
      line(1, 19, 1, 'All out for 147. The green top has taken every wicket but one.'),
      line(2, 2, 2, "Bumrah strikes back — Head's pull finds Kohli at square leg. Game on, briefly."),
      line(2, 8, 4, "Marsh drags Pandya back onto the stumps. He made 34 of nerve on a difficult track."),
      line(2, 13, 1, 'Maxwell picks out Jadeja in the deep. Australia still need 23, and Smith is still there.'),
      line(2, 18, 0, 'Smith leans into a cover drive and the scores are level. Ice in the veins.'),
      line(2, 18, 4, 'Stoinis clips it through midwicket — Australia win by five wickets and square the story.'),
    ],
    [
      duel(N.sharma, N.hazlewood, 8, 4, 0, 0, 1), duel(N.kohli, N.hazlewood, 12, 9, 1, 0, 1),
      duel(N.jaiswal, N.starc, 6, 2, 0, 0, 1), duel(N.pant, N.starc, 10, 12, 1, 0, 1),
      duel(N.jadeja, N.hazlewood, 7, 5, 0, 0, 1), duel(N.marsh, N.pandya, 9, 10, 1, 0, 1), duel(N.head, N.bumrah, 7, 6, 1, 0, 1),
    ],
  );
}

function chapterThree(): FullRecord {
  return book(
    'demo:chapter-3', 'India vs Australia', 'T20', 'Wankhede-style Arena, Mumbai', '2026-12-21T14:35:00Z',
    'India won by 7 runs', 'India won the toss and chose to bat', [INDIA, AUSTRALIA],
    [
      inningsCard(1, INDIA, AUSTRALIA, 204, 4, '20',
        [
          bat(N.sharma, 'c Starc b Zampa', 88, 54, 8, 4),
          bat(N.jaiswal, 'c Head b Cummins', 24, 15, 3, 1),
          bat(N.kohli, NOT_OUT, 79, 51, 6, 3),
          bat(N.yadav, 'c Warner b Maxwell', 6, 4, 0, 1),
          bat(N.pant, 'b Starc', 2, 2, 0, 0),
          bat(N.pandya, NOT_OUT, 3, 2, 0, 0),
        ],
        [
          bowl(N.cummins, '4.0', 0, 44, 1), bowl(N.starc, '4.0', 0, 46, 1), bowl(N.hazlewood, '4.0', 0, 41, 0),
          bowl(N.zampa, '4.0', 0, 38, 1), bowl(N.maxwell, '4.0', 0, 33, 1),
        ]),
      inningsCard(2, AUSTRALIA, INDIA, 197, 7, '20',
        [
          bat(N.head, 'b Bumrah', 44, 26, 6, 1),
          bat(N.warner, 'c Kohli b Patel', 27, 20, 3, 1),
          bat(N.marsh, 'c Yadav b Kuldeep', 31, 22, 2, 2),
          bat(N.smith, 'run out (Jadeja)', 18, 14, 1, 0),
          bat(N.maxwell, 'c Pant b Bumrah', 38, 19, 2, 4),
          bat(N.inglis, 'b Arshdeep', 12, 9, 1, 0),
          bat(N.stoinis, 'c Jadeja b Bumrah', 9, 6, 0, 1),
          bat(N.cummins, NOT_OUT, 10, 7, 1, 1),
          bat(N.starc, NOT_OUT, 2, 1, 0, 0),
        ],
        [
          bowl(N.bumrah, '4.0', 0, 36, 3), bowl(N.arshdeep, '4.0', 0, 41, 1), bowl(N.pandya, '4.0', 0, 42, 0),
          bowl(N.jadeja, '2.0', 0, 18, 0), bowl(N.patel, '3.0', 0, 27, 1), bowl(N.kuldeep, '3.0', 0, 30, 1),
        ]),
    ],
    N.sharma, N.sharma, PITCH_BELTER, WEATHER_WARM,
    [
      line(1, 1, 2, 'Sharma greets the belter with a pull that lands two rows back. The pitch has nothing for anyone.'),
      line(1, 4, 1, 'Jaiswal cuts, cuts again — 24 off 15 and Cummins is already changing fields.'),
      line(1, 9, 3, 'Sharma reaches fifty with a whip over midwicket. This is a batting surface and he knows it.'),
      line(1, 13, 2, 'Zampa tosses it up, Sharma skims it straight to long-off. 88, and the crowd rises with him.'),
      line(1, 19, 5, '204 for 4. Kohli walks off 79 not out, having milked the last five overs like a hymn.'),
      line(2, 3, 0, 'Head answers immediately: six, four, four off Arshdeep. The belter is playing both ways.'),
      line(2, 8, 2, 'Patel slows it down and Warner picks out Kohli. India needed that badly.'),
      line(2, 14, 4, 'Maxwell is dropping to one knee and launching Bumrah over fine leg — the gamble of the night.'),
      line(2, 17, 1, 'Bumrah wins the duel: Maxwell skies it, Pant circles, and the catch is his.'),
      line(2, 18, 3, "Smith is run out by a direct hit from Jadeja. The stadium didn't even see it happen."),
      line(2, 19, 2, 'Bumrah, last over, three wickets in the match — India win by seven runs and the series is theirs.'),
    ],
    [
      duel(N.sharma, N.zampa, 13, 17, 2, 1, 1), duel(N.kohli, N.hazlewood, 15, 19, 2, 0, 0),
      duel(N.maxwell, N.bumrah, 9, 14, 1, 2, 1), duel(N.head, N.bumrah, 11, 15, 2, 1, 1),
      duel(N.warner, N.patel, 7, 5, 0, 0, 1), duel(N.marsh, N.kuldeep, 8, 8, 1, 0, 1),
    ],
  );
}

// ---------------------------------------------------------------- the finals from the days before

function historicIndiaAustralia(): FullRecord {
  return book(
    'hist-ind-aus', 'IND vs AUS', 'ODI', 'Narendra Modi Stadium, Ahmedabad', '2026-12-23T09:00:00Z',
    'India Won by 6 Wickets', 'Australia won the toss and chose to bat', [INDIA, AUSTRALIA],
    [
      inningsCard(1, AUSTRALIA, INDIA, 320, 8, '50.0',
        [
          bat(N.head, 'c Pant b Bumrah', 58, 49, 7, 1),
          bat(N.warner, 'b Kuldeep', 34, 31, 4, 1),
          bat(N.smith, 'c Kohli b Jadeja', 61, 72, 4, 0),
          bat(N.marsh, 'c Yadav b Kuldeep', 44, 38, 3, 2),
          bat(N.maxwell, 'b Bumrah', 29, 18, 2, 2),
          bat(N.inglis, 'c Sharma b Arshdeep', 22, 20, 2, 0),
          bat(N.stoinis, 'run out (Jadeja)', 18, 14, 1, 1),
          bat(N.cummins, 'c Pant b Bumrah', 12, 9, 1, 0),
        ],
        [
          bowl(N.bumrah, '10.0', 1, 48, 3), bowl(N.arshdeep, '10.0', 0, 62, 1), bowl(N.pandya, '8.0', 0, 55, 0),
          bowl(N.jadeja, '10.0', 0, 58, 1), bowl(N.kuldeep, '10.0', 0, 57, 2), bowl(N.patel, '2.0', 0, 22, 0),
        ]),
      inningsCard(2, INDIA, AUSTRALIA, 321, 4, '46.3',
        [
          bat(N.sharma, NOT_OUT, 118, 94, 12, 4),
          bat(N.jaiswal, 'c Head b Starc', 26, 21, 3, 1),
          bat(N.kohli, 'c Smith b Zampa', 64, 71, 5, 0),
          bat(N.yadav, 'b Cummins', 31, 24, 2, 2),
          bat(N.pant, 'c Inglis b Starc', 24, 17, 2, 1),
          bat(N.pandya, NOT_OUT, 22, 14, 1, 2),
        ],
        [
          bowl(N.starc, '9.3', 0, 52, 2), bowl(N.cummins, '10.0', 0, 58, 1), bowl(N.hazlewood, '10.0', 1, 55, 0),
          bowl(N.zampa, '10.0', 0, 61, 1), bowl(N.maxwell, '7.0', 0, 49, 0),
        ]),
    ],
    N.sharma, null, PITCH_BELTER, WEATHER_WARM,
    [
      line(1, 8, 2, 'Head cuts and cuts hard — fifty up inside the powerplay and Ahmedabad is loud.'),
      line(1, 32, 4, 'Smith brings up a patient fifty, quietly rebuilding against the turning ball.'),
      line(1, 49, 3, '320 for 8. Australia finish with a platform and a belter of a pitch to defend it on.'),
      line(2, 6, 1, 'Sharma takes Starc down twice in the over — the chase has its captain.'),
      line(2, 18, 4, 'Jaiswal goes, but Kohli walks in and the rate never dips. 100 up in the 14th.'),
      line(2, 27, 2, 'Kohli falls for 64, caught at cover, and the stadium hushes for a breath.'),
      line(2, 38, 0, 'Sharma reaches three figures with a punch down the ground — bat raised, night owned.'),
      line(2, 46, 3, 'Pandya finishes it with a six over long-on. India win by 6 wickets with 21 balls to spare.'),
    ],
    [
      duel(N.sharma, N.starc, 24, 31, 4, 1, 0), duel(N.kohli, N.zampa, 18, 15, 1, 0, 1),
      duel(N.smith, N.kuldeep, 22, 19, 1, 0, 1), duel(N.head, N.bumrah, 16, 14, 2, 0, 1),
      duel(N.pant, N.starc, 9, 8, 1, 0, 1),
    ],
  );
}

function historicNewZealandPakistan(): FullRecord {
  return book(
    'hist-nz-pak', 'NZ vs PAK', 'ODI', 'Eden Park, Auckland', '2026-12-22T02:00:00Z',
    'New Zealand Won by 14 Runs', 'New Zealand won the toss and chose to bat', [NEW_ZEALAND, PAKISTAN],
    [
      inningsCard(1, NEW_ZEALAND, PAKISTAN, 241, 7, '50.0',
        [
          bat(N.allen, 'c Rizwan b Shaheen', 31, 24, 4, 1),
          bat(N.williamson, 'c Babar b Haris', 87, 71, 8, 1),
          bat(N.mitchell, 'b Shaheen', 42, 51, 3, 0),
          bat(N.Phillips, 'c Salman b Haris', 28, 22, 2, 2),
          bat(N.neesham, 'run out (Rizwan)', 19, 15, 2, 0),
          bat(N.santner, NOT_OUT, 17, 12, 1, 1),
          bat(N.boult, NOT_OUT, 3, 2, 0, 0),
        ],
        [
          bowl(N.shaheen, '10.0', 1, 44, 2), bowl(N.haris, '10.0', 0, 52, 2), bowl(N.salman, '10.0', 0, 49, 0),
        ]),
      inningsCard(2, PAKISTAN, NEW_ZEALAND, 227, 9, '50.0',
        [
          bat(N.rizwan, 'c Williamson b Boult', 44, 51, 4, 0),
          bat(N.fakhar, 'b Henry', 21, 18, 3, 1),
          bat(N.babar, 'lbw b Boult', 52, 64, 4, 0),
          bat(N.salman, 'c Phillips b Santner', 38, 41, 2, 1),
          bat(N.ava, 'b Boult', 14, 12, 1, 0),
          bat(N.shaheen, NOT_OUT, 12, 8, 0, 1),
        ],
        [
          bowl(N.boult, '10.0', 2, 38, 4), bowl(N.henry, '10.0', 1, 43, 1), bowl(N.santner, '10.0', 0, 46, 1),
          bowl(N.neesham, '8.0', 0, 42, 0), bowl(N.Phillips, '2.0', 0, 15, 0),
        ]),
    ],
    N.boult, null, PITCH_GREEN, WEATHER_OVERCAST,
    [
      line(1, 3, 2, 'Shaheen strikes early, but Williamson leaves beautifully and the green top relaxes.'),
      line(1, 25, 1, 'Williamson to fifty — wrists soft as silk, the only man the pitch has not troubled.'),
      line(1, 44, 5, 'Williamson falls for 87, trying to force it. 241 for 7, and Boult likes this pitch.'),
      line(2, 4, 0, 'Boult angles one across Rizwan and Williamson takes it at first slip. Classic.'),
      line(2, 17, 2, 'Babar and Salman rebuild with care, but the asking rate keeps climbing.'),
      line(2, 29, 4, 'Boult traps Babar in front — the in-swinger, the appeal, the finger. He has three.'),
      line(2, 41, 1, 'Santner dives one in and Salman is stumped by a mile. The chase is sinking.'),
      line(2, 49, 5, 'Boult finishes with 4 for 38 and New Zealand win by 14 runs on a seamer’s dream.'),
    ],
    [
      duel(N.babar, N.boult, 21, 18, 2, 0, 1), duel(N.rizwan, N.boult, 15, 11, 1, 0, 1),
      duel(N.fakhar, N.henry, 9, 6, 1, 0, 1), duel(N.williamson, N.shaheen, 18, 20, 3, 0, 0),
      duel(N.salman, N.santner, 12, 10, 1, 0, 1),
    ],
  );
}

function historicEnglandSouthAfrica(): FullRecord {
  return book(
    'hist-eng-sa', 'ENG vs SA', 'ODI', 'Lord’s, London', '2026-12-21T11:00:00Z',
    'England Won by 5 Wickets', 'England won the toss and chose to field', [ENGLAND, SOUTH_AFRICA],
    [
      inningsCard(1, SOUTH_AFRICA, ENGLAND, 311, 8, '50.0',
        [
          bat(N.dekock, 'c Buttler b Archer', 71, 66, 6, 2),
          bat(N.markram, 'b Rashid', 48, 52, 4, 0),
          bat(N.klaasen, 'c Root b Stokes', 62, 41, 3, 5),
          bat(N.rabada, 'run out (Brook)', 9, 6, 0, 1),
          bat(N.jansen, NOT_OUT, 21, 15, 2, 1),
        ],
        [
          bowl(N.archer, '10.0', 0, 58, 1), bowl(N.stokes, '8.0', 0, 47, 1), bowl(N.rashid, '10.0', 1, 51, 1),
          bowl(N.ava, '10.0', 0, 62, 0),
        ]),
      inningsCard(2, ENGLAND, SOUTH_AFRICA, 312, 6, '49.0',
        [
          bat(N.root, NOT_OUT, 104, 119, 9, 0),
          bat(N.brook, 'c de Kock b Rabada', 44, 39, 4, 2),
          bat(N.butler, 'b Jansen', 38, 25, 2, 3),
          bat(N.stokes, 'c Markram b Rabada', 27, 21, 1, 2),
          bat(N.ava, 'c Klaasen b Rabada', 18, 12, 2, 1),
          bat(N.archer, NOT_OUT, 6, 4, 0, 1),
        ],
        [
          bowl(N.rabada, '10.0', 0, 61, 3), bowl(N.jansen, '10.0', 0, 55, 1), bowl(N.maphaka, '9.0', 0, 58, 0),
          bowl(N.markram, '10.0', 0, 49, 0),
        ]),
    ],
    N.root, null, PITCH_TWO_PACED, WEATHER_CLEAR,
    [
      line(1, 12, 3, 'de Kock takes the attack apart in front of the pavilion — fifty before the drinks.'),
      line(1, 35, 2, 'Klaasen arrives and the pavilion learns what six sounds like. Three in one over.'),
      line(1, 49, 4, '311 for 8. Something for everyone, and a two-paced pitch to negotiate.'),
      line(2, 9, 1, 'Brook rides the bounce and drives Rabada through cover — England are flying.'),
      line(2, 21, 3, 'Buttler is bowled by a Jansen special that keeps low. This pitch keeps its secrets.'),
      line(2, 33, 0, 'Root reaches a quiet hundred, his eyes never leaving the target.'),
      line(2, 41, 2, 'Rabada breaks through twice in three overs and Lord’s holds its breath.'),
      line(2, 48, 4, 'Root clips the winning single and England get home by 5 wickets, an over to spare.'),
    ],
    [
      duel(N.root, N.rabada, 22, 24, 2, 0, 0), duel(N.brook, N.rabada, 11, 9, 1, 0, 1),
      duel(N.butler, N.jansen, 8, 6, 0, 1, 1), duel(N.dekock, N.archer, 14, 16, 2, 1, 1),
      duel(N.klaasen, N.rashid, 10, 12, 0, 1, 0),
    ],
  );
}

/** Every match the built-in books know, newest first. */
export function builtinRecords(): FullRecord[] {
  return [historicIndiaAustralia(), historicNewZealandPakistan(), historicEnglandSouthAfrica(), historicAustraliaSouthAfrica(),
    historicWestIndiesSriLanka(), chapterThree(), chapterTwo(), chapterOne()];
}

// ---------------------------------------------------------------- reading the records, from the server or the books

const recordsPath = (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/records`;

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`The records desk answered ${response.status}`);
  }
  return (await response.json()) as T;
}

function summarize(record: FullRecord): RecordSummaryLine {
  return {
    id: record.id, title: record.title, format: record.format, venue: record.venue, endedAt: record.endedAt,
    result: record.result, manOfTheMatch: record.manOfTheMatch,
    teams: record.teams.map((team) => {
      const batted = record.innings.find((card) => card.battingTeamId === team.id);
      return {
        id: team.id, name: team.name, shortName: team.shortName,
        runs: batted?.runs ?? null, wickets: batted?.wickets ?? null, overs: batted?.overs ?? null,
      };
    }),
  };
}

/** Every game in the books — the server's records and the built-in books together, never one poorer than the other. */
export async function fetchRecordList(matchId: string): Promise<RecordSummaryLine[]> {
  const builtins = builtinRecords().map(summarize);
  try {
    const { records } = await getJson<{ records: RecordSummaryLine[] }>(recordsPath(matchId));
    if (Array.isArray(records) && records.length > 0) {
      const known = new Set(records.map((summary) => summary.id));
      return [...records, ...builtins.filter((summary) => !known.has(summary.id))];
    }
  } catch {
    // The books below were written for exactly this evening.
  }
  return builtins;
}

/** When a game ended, in milliseconds; a record that does not know yet sorts as the oldest. */
export function endedAtMs(record: Pick<FullRecord, 'endedAt'>): number {
  const time = record.endedAt ? Date.parse(record.endedAt) : 0;
  return Number.isNaN(time) ? 0 : time;
}

/** The books, newest game first — the order the highlights and the ratings read them in. */
export function newestFirst(records: readonly FullRecord[]): FullRecord[] {
  return [...records].sort((a, b) => endedAtMs(b) - endedAtMs(a));
}

/**
 * Every game the books hold, in full: the built-in books plus each server record read one by one. Built-in ids
 * win, so a seeded chapter the server also knows is never counted twice.
 */
export async function loadRecordBook(matchId: string): Promise<FullRecord[]> {
  const builtins = builtinRecords();
  const known = new Set(builtins.map((record) => record.id));
  const summaries = await fetchRecordList(matchId);
  const server = await Promise.all(
    summaries.filter((summary) => !known.has(summary.id)).map((summary) => loadFullRecord(matchId, summary.id)),
  );
  return [...builtins, ...server.filter((record): record is FullRecord => record !== null)];
}

/** One game in full. Understands the built-in ids, the server's ids, and the hub's `cycle-N` handles. */
export async function loadFullRecord(matchId: string, recordId: string): Promise<FullRecord | null> {
  try {
    const record = await getJson<FullRecord>(`${recordsPath(matchId)}/${encodeURIComponent(recordId)}`);
    if (record && record.innings) {
      return record;
    }
  } catch {
    // Not a server id, or no server — the books may still know it.
  }
  const cycleMatch = /^cycle-(\d+)$/.exec(recordId);
  if (cycleMatch) {
    try {
      const { records } = await getJson<{ records: (RecordSummaryLine & { cycle?: number })[] }>(recordsPath(matchId));
      const wanted = records.find((summary) => summary.cycle === Number(cycleMatch[1]));
      if (wanted) {
        const record = await getJson<FullRecord>(`${recordsPath(matchId)}/${encodeURIComponent(wanted.id)}`);
        if (record && record.innings) {
          return record;
        }
      }
    } catch {
      // Fall through to the built-in books.
    }
  }
  return builtinRecords().find((record) => record.id === recordId) ?? null;
}

// ---------------------------------------------------------------- the analysis, computed here when the server cannot

export function pitchKnowledge(pitch: string): string {
  if (pitch.startsWith('Green top')) {
    return 'On a green top the new ball moves: batters who plant the front foot early edge it to the cordon, so the first six overs belong to the seamers.';
  }
  if (pitch.startsWith('Flat belter')) {
    return 'On a flat belter there is no devil in the pitch: batters can trust the bounce, and only pace off or a yorker at the death stops the scoring.';
  }
  if (pitch.startsWith('Dry turner')) {
    return 'On a dry turner the ball grips and turns: batters who play away from the body against spin are the ones who perish, usually lbw or bowled.';
  }
  if (pitch.startsWith('Two-paced')) {
    return 'On a two-paced pitch the bounce cannot be trusted: batters who commit to the front foot early are the ones caught in front or spliced to short cover.';
  }
  return 'The pitch report for this game was never written down.';
}

export function topScorerOf(card: RecordInnings): RecordBattingRow | null {
  return card.batting.reduce<RecordBattingRow | null>((best, row) => (best === null || row.runs > best.runs ? row : best), null);
}

export function bestBowlerOf(card: RecordInnings): RecordBowlingRow | null {
  return card.bowling.reduce<RecordBowlingRow | null>(
    (best, row) => (best === null || row.wickets > best.wickets || (row.wickets === best.wickets && row.runs < best.runs) ? row : best),
    null,
  );
}

export function insightsOf(record: FullRecord): string[] {
  const insights: string[] = [];
  insights.push(`Conditions: ${record.weather}. Pitch: ${record.pitch}.`);
  insights.push(pitchKnowledge(record.pitch));
  for (const row of record.matchups.filter((each) => each.dismissals > 0).slice(0, 3)) {
    insights.push(
      `${row.batter} fell to ${row.bowler} ${row.dismissals} ${row.dismissals === 1 ? 'time' : 'times'} — ${row.bowler} has been the answer on this pitch.`,
    );
  }
  for (const card of record.innings) {
    const top = topScorerOf(card);
    if (top) {
      insights.push(`${card.battingTeam} leaned on ${top.name} (${top.runs} off ${top.balls}).`);
    }
  }
  if (record.manOfTheMatch) {
    insights.push(
      `Player of the match: ${record.manOfTheMatch}${record.manOfTheSeries ? `, of the series: ${record.manOfTheSeries}.` : '.'}`,
    );
  }
  return insights;
}

/** The analysis corner — the server's when it answers, otherwise read straight from the record in hand. */
export async function loadAnalysis(matchId: string, record: FullRecord): Promise<RecordAnalysis> {
  try {
    const analysis = await getJson<RecordAnalysis>(
      `${recordsPath(matchId)}/${encodeURIComponent(record.id)}/analysis`,
    );
    if (analysis && analysis.insights) {
      return analysis;
    }
  } catch {
    // The record itself knows enough.
  }
  return { pitch: record.pitch, weather: record.weather, matchups: record.matchups, insights: insightsOf(record) };
}

// ---------------------------------------------------------------- the record's own little assistant

const surname = (name: string) => name.slice(name.lastIndexOf(' ') + 1);

function topScorersAnswer(record: FullRecord): string {
  const parts: string[] = [];
  for (const card of record.innings) {
    const top = topScorerOf(card);
    if (top) {
      parts.push(`${card.battingTeam}: ${top.name} ${top.runs} (${top.balls})`);
    }
  }
  return `The top scorers — ${parts.join('; ')}.`;
}

function bestBowlersAnswer(record: FullRecord): string {
  const parts: string[] = [];
  for (const card of record.innings) {
    const best = bestBowlerOf(card);
    if (best) {
      parts.push(`${card.bowlingTeam}: ${best.name} ${best.wickets}/${best.runs}`);
    }
  }
  return `The best bowling — ${parts.join('; ')}.`;
}

function troubleAnswer(record: FullRecord, q: string): string {
  const named = record.matchups.filter((row) => q.includes(row.batter.toLowerCase()) || q.includes(surname(row.batter).toLowerCase()));
  const pool = named.length > 0 ? named : record.matchups;
  const worst = pool
    .filter((row) => row.dismissals > 0 || row.runs < row.balls)
    .sort((a, b) => b.dismissals - a.dismissals || a.runs - b.runs)
    .slice(0, 3);
  if (worst.length === 0) {
    return 'No batter in this record was pinned down by a single bowler — it was played fairly straight.';
  }
  const parts = worst.map((row) => {
    const out = row.dismissals > 0 ? ` and was dismissed ${row.dismissals} ${row.dismissals === 1 ? 'time' : 'times'}` : '';
    return `${row.batter} made ${row.runs} off ${row.balls} balls against ${row.bowler}${out}`;
  });
  return `In this game — ${record.pitch}; ${record.weather}: ${parts.join('; ')}.`;
}

function commentaryAnswer(record: FullRecord, q: string): string {
  const digits = q.replace(/\D+/g, ' ').trim();
  if (digits) {
    const over = Number(digits.split(/\s+/)[0]);
    const lines = record.commentary
      .filter((each) => each.over === over)
      .map((each) => `${each.innings === 1 ? '1st innings' : '2nd innings'}, ${each.over}.${each.ball} ${each.text}`);
    return lines.length > 0 ? `Over ${over}: ${lines.join(' | ')}` : `There is no over ${over} in this match's commentary.`;
  }
  const tail = record.commentary.slice(-3).map((each) => `${each.over}.${each.ball} ${each.text}`);
  return `The last of it: ${tail.join(' | ')}`;
}

/** Answers drawn from the record in hand, word for word the way the server answers them. */
export function answerFromRecord(record: FullRecord, question: string): RecordAnswer {
  const q = question.toLowerCase();
  const facts = [
    `Result: ${record.result}`,
    ...record.innings.map((card) => `${card.battingTeam} ${card.runs}/${card.wickets} (${card.overs} overs)`),
    `Player of the match: ${record.manOfTheMatch ?? 'not named'}`,
    ...(record.manOfTheSeries ? [`Player of the series: ${record.manOfTheSeries}`] : []),
    `Pitch: ${record.pitch}`,
    `Weather: ${record.weather}`,
  ];
  const answer = (text: string): RecordAnswer => ({ question, answer: text, source: 'RECORD', facts });

  if (q.includes('man of the match') || q.includes('player of the match')) {
    return answer(`The player of the match was ${record.manOfTheMatch ?? 'never named in this record'}.`);
  }
  if (q.includes('man of the series') || q.includes('player of the series')) {
    return answer(
      record.manOfTheSeries
        ? `The player of the series was ${record.manOfTheSeries}.`
        : 'This was a standalone match — there was no series award for it.',
    );
  }
  if (q.includes('commentary') || q.includes('over ')) {
    return answer(commentaryAnswer(record, q));
  }
  if (['trouble', 'struggle', 'dismiss', 'weak', 'facing'].some((word) => q.includes(word)) || /\bout\b/.test(q)) {
    return answer(troubleAnswer(record, q));
  }
  if (q.includes('most wicket') || q.includes('best bowler') || q.includes('wicket taker')) {
    return answer(bestBowlersAnswer(record));
  }
  if (q.includes('highest') || q.includes('top scorer') || q.includes('most runs') || q.includes('top score')) {
    return answer(topScorersAnswer(record));
  }
  if (q.includes('won') || q.includes('result')) {
    return answer(`${record.result}.`);
  }
  if (q.includes('weather') || q.includes('condition')) {
    return answer(`The conditions were: ${record.weather}.`);
  }
  if (q.includes('pitch')) {
    return answer(`The pitch report read: ${record.pitch}. ${pitchKnowledge(record.pitch)}`);
  }
  if (q.includes('score')) {
    return answer(`${record.result}. ${topScorersAnswer(record)}`);
  }
  return answer(
    `This record holds ${record.result}. The player of the match was ${record.manOfTheMatch ?? 'not named'} and the pitch was ${record.pitch}. Ask about the top scorers, the best bowlers, the pitch, the weather, the commentary — or which bowler gave a batter the most trouble.`,
  );
}

/** One record from the books, dressed as a results line for the home page and the hub. */
export function recordLineOf(summary: RecordSummaryLine): ResultLine | null {
  const [first, second] = summary.teams;
  if (!first || !second) {
    return null;
  }
  return {
    id: summary.id || (summary as { recordId?: string }).recordId || `${first.name}|${summary.result}`,
    title: `${first.name} vs ${second.name}`,
    result: summary.result,
    format: summary.format,
    scores: [
      { code: first.shortName, runs: first.runs ?? 0, wickets: first.wickets ?? 0, overs: first.overs ?? '' },
      { code: second.shortName, runs: second.runs ?? 0, wickets: second.wickets ?? 0, overs: second.overs ?? '' },
    ],
    venue: summary.venue,
    playedOn: summary.endedAt
      ? new Date(summary.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      : undefined,
    performers: summary.manOfTheMatch ? [{ label: 'Player of the match', value: summary.manOfTheMatch }] : undefined,
  };
}

/** The fullest books first — every match with a complete record — then whatever else the scoreboard remembers. */
/**
 * The record book on show: the varied written-up results first, then whatever the arena itself has played. A
 * summary that retells a result already in the book — even under a different title style — is listed only once.
 */
export function mergeRecordLines(base: ResultLine[], summaries: RecordSummaryLine[]): ResultLine[] {
  const merged: ResultLine[] = [];
  const seen = new Set<string>();
  const coveredTitles = new Set<string>();
  const coveredResults = new Set<string>();
  for (const line of base) {
    if (!seen.has(line.id)) {
      seen.add(line.id);
      coveredTitles.add(`${line.title}|${line.result}`);
      coveredResults.add(line.result);
      merged.push(line);
    }
  }
  for (const summary of summaries) {
    const line = recordLineOf(summary);
    if (!line || seen.has(line.id) || base.some((each) => each.id === line.id)) {
      continue;
    }
    if (coveredTitles.has(`${line.title}|${line.result}`) || coveredResults.has(line.result)) {
      continue;
    }
    seen.add(line.id);
    merged.push(line);
  }
  return merged.slice(0, 12);
}

/** Asks the record — the server's assistant when it answers, the record in hand when it does not. */
export async function askRecord(matchId: string, record: FullRecord, question: string): Promise<RecordAnswer> {
  try {
    const answer = await getJson<RecordAnswer>(
      `${recordsPath(matchId)}/${encodeURIComponent(record.id)}/ask?q=${encodeURIComponent(question)}`,
    );
    if (answer && answer.answer) {
      return { ...answer, source: 'RECORD' };
    }
  } catch {
    // The book in hand can answer for itself.
  }
  return answerFromRecord(record, question);
}
