import { Activity, Team, User, Workout } from '../models/index.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requestError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw requestError('Activity details are required', 400);
  const { userId, teamId, type, minutes } = input;

  if (
    typeof userId !== 'string' ||
    !/^[a-f\d]{24}$/i.test(userId) ||
    typeof teamId !== 'string' ||
    !/^[a-f\d]{24}$/i.test(teamId) ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw requestError('Valid user, team, activity type, and positive minutes are required', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);
  if (!user || !team) throw requestError('Activity user or team was not found', 404);

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw requestError('Team details are required', 400);
  const { name, mascot, members = [] } = input;

  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0 ||
    !Array.isArray(members) ||
    members.some((member) => typeof member !== 'string' || !/^[a-f\d]{24}$/i.test(member))
  ) {
    throw requestError('Valid team name, mascot, and member IDs are required', 400);
  }

  const memberIds = [...new Set(members)];
  const existingMembers = await User.find({ _id: { $in: memberIds } }).select('_id').lean();
  if (existingMembers.length !== memberIds.length) {
    throw requestError('One or more team members were not found', 404);
  }

  return Team.create({ name: name.trim(), mascot: mascot.trim(), members: memberIds });
}

export async function getLeaderboard() {
  const activities = await Activity.find().select('team points').lean();
  const totalsByTeam = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totalsByTeam.set(teamId, (totalsByTeam.get(teamId) ?? 0) + activity.points);
  }

  const teams = await Team.find({ _id: { $in: [...totalsByTeam.keys()] } }).select('name').lean();
  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totalsByTeam.get(team._id.toString()),
    }))
    .filter((entry): entry is { teamName: string; totalPoints: number } => entry.totalPoints !== undefined)
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function focusForActivity(type: string) {
  switch (type.toLowerCase()) {
    case 'run':
    case 'cycle':
    case 'walk':
      return 'endurance';
    default:
      return type.toLowerCase();
  }
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).select('fitnessGoal').lean();
  if (!user) throw requestError('User was not found', 404);

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).select('type').lean(),
    Workout.find().lean(),
  ]);
  const goal = user.fitnessGoal.toLowerCase();
  const ranked = workouts
    .map((workout) => {
      const focus = workout.focus.toLowerCase();
      const matchingActivity = activities.find((activity) => focusForActivity(activity.type) === focus);
      const matchesGoal = focus === goal;
      const score = Number(matchesGoal) + Number(matchingActivity !== undefined);
      const reasons = [
        matchesGoal ? `matches your ${user.fitnessGoal} goal` : undefined,
        matchingActivity ? `builds on your recent ${matchingActivity.type} activity` : undefined,
      ].filter((reason): reason is string => reason !== undefined);

      return {
        workout,
        score,
        reason: reasons.length > 0 ? reasons.join(' and ') : 'Suggested to add variety to your routine',
      };
    })
    .sort((left, right) => right.score - left.score || left.workout.title.localeCompare(right.workout.title));

  return ranked.slice(0, 1).map(({ workout, reason }) => ({ ...workout, reason }));
}

export { User };
