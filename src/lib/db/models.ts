import mongoose, { Model, Schema } from 'mongoose';
import type { AppSettings, IndividualMatch, Tournament } from '@/types';

const PlayerSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    isCaptain: Boolean,
    isDefaultSubstitute: Boolean,
  },
  { _id: false }
);

const TeamSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    color: { type: String, required: true },
    logoPreset: String,
    logoDataUrl: String,
    players: { type: [PlayerSchema], default: [] },
  },
  { _id: false }
);

const PointEventSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['point', 'correction', 'pair_change'], required: true },
    timestamp: { type: String, required: true },
    scoringTeam: { type: String, enum: ['A', 'B'] },
    shotType: {
      type: String,
      enum: ['smash', 'drop', 'net', 'opponent_error', 'other'],
    },
    playerId: String,
    teamAPairIds: { type: [String], default: [] },
    teamBPairIds: { type: [String], default: [] },
    scoreAfterA: { type: Number, required: true },
    scoreAfterB: { type: Number, required: true },
    note: String,
  },
  { _id: false }
);

const MatchSetSchema = new Schema(
  {
    id: { type: String, required: true },
    setNumber: { type: Number, required: true },
    targetPoints: { type: Number, required: true },
    winByTwo: { type: Boolean, default: false },
    teamAPairIds: { type: [String], default: [] },
    teamBPairIds: { type: [String], default: [] },
    teamAParticipantIds: { type: [String], default: [] },
    teamBParticipantIds: { type: [String], default: [] },
    teamAScore: { type: Number, default: 0 },
    teamBScore: { type: Number, default: 0 },
    status: { type: String, enum: ['upcoming', 'live', 'completed'], default: 'upcoming' },
    winnerSide: { type: String, enum: ['A', 'B', null], default: null },
    startedAt: String,
    completedAt: String,
    events: { type: [PointEventSchema], default: [] },
  },
  { _id: false }
);

const FixtureSchema = new Schema(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true },
    stage: { type: String, enum: ['league', 'knockout', 'final'], required: true },
    roundLabel: String,
    teamAId: { type: String, required: true },
    teamBId: { type: String, required: true },
    status: { type: String, enum: ['upcoming', 'live', 'completed'], default: 'upcoming' },
    sets: { type: [MatchSetSchema], default: [] },
    aggregateScoreA: { type: Number, default: 0 },
    aggregateScoreB: { type: Number, default: 0 },
    winnerTeamId: { type: String, default: null },
    winnerSide: { type: String, enum: ['A', 'B', null], default: null },
    isTie: { type: Boolean, default: false },
    participationOverridden: Boolean,
    participationOverrideReason: String,
    startedAt: String,
    completedAt: String,
    elapsedSeconds: { type: Number, default: 0 },
  },
  { _id: false }
);

const TournamentConfigSchema = new Schema(
  {
    numberOfTeams: { type: Number, required: true },
    playersPerTeam: { type: Number, required: true },
    setsPerFixture: { type: Number, required: true },
    pointsPerSet: { type: Number, required: true },
    winByTwo: { type: Boolean, default: false },
    finalistsCount: { type: Number, default: 2 },
    finalSetsCount: { type: Number, default: 3 },
    enforceParticipationRule: { type: Boolean, default: true },
  },
  { _id: false }
);

const TournamentSchema = new Schema<Tournament>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    date: { type: String, required: true },
    venue: { type: String, required: true },
    description: String,
    format: { type: String, enum: ['round_robin', 'knockout', 'custom'], required: true },
    config: { type: TournamentConfigSchema, required: true },
    teams: { type: [TeamSchema], default: [] },
    fixtures: { type: [FixtureSchema], default: [] },
    finalFixture: { type: FixtureSchema, default: null },
    manualTiebreakOrder: { type: [String], default: undefined },
    status: {
      type: String,
      enum: ['setup', 'league', 'finals_ready', 'finals_live', 'completed'],
      default: 'league',
    },
    championTeamId: { type: String, default: null },
    runnerUpTeamId: { type: String, default: null },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'tournaments', versionKey: false }
);

const IndividualMatchSchema = new Schema<IndividualMatch>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    date: { type: String, required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    completedAt: String,
    teamA: { type: TeamSchema, required: true },
    teamB: { type: TeamSchema, required: true },
    targetPoints: { type: Number, required: true },
    winByTwo: { type: Boolean, default: false },
    status: { type: String, enum: ['upcoming', 'live', 'completed'], default: 'live' },
    set: { type: MatchSetSchema, required: true },
    winnerSide: { type: String, enum: ['A', 'B', null], default: null },
    elapsedSeconds: { type: Number, default: 0 },
    isTimerRunning: Boolean,
    lastTimerStartedAt: { type: String, default: null },
  },
  { collection: 'individual_matches', versionKey: false }
);

interface AppSettingsDoc extends AppSettings {
  key: string;
}

const AppSettingsSchema = new Schema<AppSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    defaultPointsPerSet: { type: Number, default: 15 },
    defaultSetsPerFixture: { type: Number, default: 3 },
    defaultWinByTwo: { type: Boolean, default: false },
    defaultTeamsCount: { type: Number, default: 4 },
    defaultPlayersPerTeam: { type: Number, default: 6 },
    enforceParticipationRule: { type: Boolean, default: true },
    accentStyle: { type: String, enum: ['royal-lime', 'coral-navy'], default: 'royal-lime' },
    showCourtAnimations: { type: Boolean, default: true },
  },
  { collection: 'app_settings', versionKey: false }
);

export const TournamentModel: Model<Tournament> =
  (mongoose.models.Tournament as Model<Tournament>) ||
  mongoose.model<Tournament>('Tournament', TournamentSchema);

export const IndividualMatchModel: Model<IndividualMatch> =
  (mongoose.models.IndividualMatch as Model<IndividualMatch>) ||
  mongoose.model<IndividualMatch>('IndividualMatch', IndividualMatchSchema);

export const AppSettingsModel: Model<AppSettingsDoc> =
  (mongoose.models.AppSettings as Model<AppSettingsDoc>) ||
  mongoose.model<AppSettingsDoc>('AppSettings', AppSettingsSchema);

export function stripMongoFields<T extends object>(doc: T): Omit<T, '_id'> {
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as Omit<T, '_id'>;
}
