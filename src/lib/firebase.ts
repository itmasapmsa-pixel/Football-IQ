import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_SCORING_RULES,
  type AdminAuditLogDoc,
  type CompetitionMemberDoc,
  type FantasySquadPlayer,
  type FantasyTeamDoc,
  type FormationKey,
  type FriendRequestDoc,
  type FriendshipDoc,
  type NotificationDoc,
  type PlatformConfigDoc,
  type PrivateCompetitionDoc,
  type ReportedAccountDoc,
  type ScoringRules,
  type UserPrivateAccount,
  type UserPublicProfile,
} from '../types/football.ts';

export const ADMIN_EMAIL = 'it.masapmsa@gmail.com';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — client reported offline.');
    }
    return false;
  }
}

// Run startup connectivity probe once
void testFirestoreConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutManager(): Promise<void> {
  await signOut(auth);
}

export function isVerifiedAdminEmail(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isVerifiedAdminEmail(user)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function sanitizeHandle(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 20);
  return `mgr_${cleaned || 'iq'}`.slice(0, 20);
}

function generateRandomSuffix(length = 4): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'FIQ-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// ─── Profile Bootstrap & Updates ──────────────────────────────────────────────
export async function ensureManagerProfile(user: User): Promise<{
  publicProfile: UserPublicProfile;
  privateAccount: UserPrivateAccount | null;
}> {
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'account');

  try {
    const existingSnap = await getDoc(userRef);
    if (existingSnap.exists()) {
      const publicProfile = existingSnap.data() as UserPublicProfile;
      let privateAccount: UserPrivateAccount | null = null;
      try {
        const privSnap = await getDoc(privateRef);
        if (privSnap.exists()) {
          privateAccount = privSnap.data() as UserPrivateAccount;
        }
      } catch {
        // Non-blocking if private doc not created yet
      }
      return { publicProfile, privateAccount };
    }

    // Reserve a unique lowercase handle
    const baseName = user.displayName || user.email?.split('@')[0] || 'manager';
    let candidate = sanitizeHandle(baseName);
    let usernameRef = doc(db, 'usernames', candidate);
    const taken = await getDoc(usernameRef);
    if (taken.exists()) {
      candidate = `${candidate.slice(0, 18)}_${generateRandomSuffix(4)}`;
      usernameRef = doc(db, 'usernames', candidate);
    }

    const displayName = (user.displayName || candidate).slice(0, 64);
    const now = serverTimestamp();

    const publicPayload: Record<string, unknown> = {
      uid: user.uid,
      username: candidate,
      displayName,
      managerTitle: 'Tactical Manager',
      favoriteClub: 'Kerala Blasters FC',
      favoriteLeague: 'Indian Super League',
      level: 1,
      xp: 0,
      totalPoints: 0,
      trophiesCount: 0,
      achievements: ['Founding Manager'],
      createdAt: now,
      updatedAt: now,
    };
    if (user.photoURL && user.photoURL.length <= 512) {
      publicPayload.avatarUrl = user.photoURL;
    }

    const privatePayload = {
      uid: user.uid,
      email: user.email || `${candidate}@manager.local`,
      notificationsEnabled: true,
      preferredLeagueId: 'in_isl',
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(usernameRef, { uid: user.uid, handle: candidate, createdAt: now });
    batch.set(userRef, publicPayload);
    batch.set(privateRef, privatePayload);
    await batch.commit();

    return {
      publicProfile: publicPayload as unknown as UserPublicProfile,
      privateAccount: privatePayload as unknown as UserPrivateAccount,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateManagerProfile(
  user: User,
  currentProfile: UserPublicProfile,
  updates: {
    displayName?: string;
    managerTitle?: string;
    favoriteClub?: string;
    favoriteLeague?: string;
    newUsername?: string;
  },
): Promise<UserPublicProfile> {
  const userRef = doc(db, 'users', user.uid);
  try {
    let finalUsername = currentProfile.username;
    const requestedHandle = updates.newUsername ? sanitizeHandle(updates.newUsername) : null;

    if (requestedHandle && requestedHandle !== currentProfile.username) {
      const newHandleRef = doc(db, 'usernames', requestedHandle);
      const existingHandle = await getDoc(newHandleRef);
      if (existingHandle.exists()) {
        throw new Error(`Username @${requestedHandle} is already taken.`);
      }
      const batch = writeBatch(db);
      batch.set(newHandleRef, { uid: user.uid, handle: requestedHandle, createdAt: serverTimestamp() });
      batch.delete(doc(db, 'usernames', currentProfile.username));
      await batch.commit();
      finalUsername = requestedHandle;
    }

    const payload: Record<string, unknown> = {
      displayName: (updates.displayName || currentProfile.displayName).trim().slice(0, 64),
      managerTitle: (updates.managerTitle || currentProfile.managerTitle).trim().slice(0, 48),
      favoriteClub: (updates.favoriteClub ?? currentProfile.favoriteClub ?? '').trim().slice(0, 64),
      favoriteLeague: (updates.favoriteLeague ?? currentProfile.favoriteLeague ?? '').trim().slice(0, 64),
      username: finalUsername,
      updatedAt: serverTimestamp(),
    };

    await updateDoc(userRef, payload);
    return {
      ...currentProfile,
      ...(payload as Partial<UserPublicProfile>),
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already taken')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function updatePrivatePreferences(
  uid: string,
  updates: { notificationsEnabled: boolean; preferredLeagueId?: string },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'private', 'account');
  try {
    await updateDoc(ref, {
      notificationsEnabled: updates.notificationsEnabled,
      ...(updates.preferredLeagueId ? { preferredLeagueId: updates.preferredLeagueId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/account`);
  }
}

// ─── Friends & Username Search ────────────────────────────────────────────────
export async function findManagerByUsername(handleInput: string): Promise<UserPublicProfile | null> {
  const handle = sanitizeHandle(handleInput.replace(/^@/, ''));
  if (handle.length < 3) return null;
  try {
    const handleSnap = await getDoc(doc(db, 'usernames', handle));
    if (!handleSnap.exists()) return null;
    const { uid } = handleSnap.data() as { uid: string };
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) return null;
    return userSnap.data() as UserPublicProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `usernames/${handle}`);
  }
}

export async function sendFriendRequest(
  fromProfile: UserPublicProfile,
  toProfile: UserPublicProfile,
): Promise<void> {
  if (fromProfile.uid === toProfile.uid) {
    throw new Error('You cannot send a friend request to yourself.');
  }
  const reqId = `fr_${fromProfile.uid.slice(0, 12)}_${toProfile.uid.slice(0, 12)}`;
  const reqRef = doc(db, 'friendRequests', reqId);
  const notifRef = doc(db, 'notifications', makeDocId('ntf'));

  try {
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(reqRef, {
      fromUid: fromProfile.uid,
      fromUsername: fromProfile.username,
      fromDisplayName: fromProfile.displayName,
      toUid: toProfile.uid,
      toUsername: toProfile.username,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    batch.set(notifRef, {
      userId: toProfile.uid,
      type: 'friend_request',
      title: 'New Friend Request',
      body: `${fromProfile.displayName} (@${fromProfile.username}) wants to join your football network.`,
      read: false,
      createdAt: now,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `friendRequests/${reqId}`);
  }
}

export async function respondToFriendRequest(
  request: FriendRequestDoc,
  currentProfile: UserPublicProfile,
  accept: boolean,
): Promise<void> {
  const reqRef = doc(db, 'friendRequests', request.id);
  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: accept ? 'accepted' : 'declined',
      updatedAt: serverTimestamp(),
    });

    if (accept) {
      const sorted = [request.fromUid, currentProfile.uid].sort();
      const pairId = `${sorted[0]}_${sorted[1]}`;
      const isFromA = sorted[0] === request.fromUid;
      batch.set(doc(db, 'friendships', pairId), {
        pairId,
        userA: sorted[0],
        userB: sorted[1],
        userAName: isFromA ? request.fromDisplayName : currentProfile.displayName,
        userBName: isFromA ? currentProfile.displayName : request.fromDisplayName,
        userAUsername: isFromA ? request.fromUsername : currentProfile.username,
        userBUsername: isFromA ? currentProfile.username : request.fromUsername,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendRequests/${request.id}`);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friendships/${pairId}`);
  }
}

export function subscribeFriendRequests(
  uid: string,
  onUpdate: (incoming: FriendRequestDoc[], outgoing: FriendRequestDoc[]) => void,
): Unsubscribe {
  let incomingList: FriendRequestDoc[] = [];
  let outgoingList: FriendRequestDoc[] = [];

  const qIn = query(
    collection(db, 'friendRequests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending'),
  );
  const qOut = query(
    collection(db, 'friendRequests'),
    where('fromUid', '==', uid),
    where('status', '==', 'pending'),
  );

  const unsubIn = onSnapshot(
    qIn,
    (snap) => {
      incomingList = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequestDoc, 'id'>) }));
      onUpdate(incomingList, outgoingList);
    },
    (err) => console.error('Incoming friendRequests listener error:', err),
  );

  const unsubOut = onSnapshot(
    qOut,
    (snap) => {
      outgoingList = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequestDoc, 'id'>) }));
      onUpdate(incomingList, outgoingList);
    },
    (err) => console.error('Outgoing friendRequests listener error:', err),
  );

  return () => {
    unsubIn();
    unsubOut();
  };
}

export function subscribeFriendships(
  uid: string,
  onUpdate: (friends: FriendshipDoc[]) => void,
): Unsubscribe {
  let listA: FriendshipDoc[] = [];
  let listB: FriendshipDoc[] = [];

  const emit = () => {
    const map = new Map<string, FriendshipDoc>();
    [...listA, ...listB].forEach((f) => map.set(f.id, f));
    onUpdate(Array.from(map.values()));
  };

  const unsubA = onSnapshot(
    query(collection(db, 'friendships'), where('userA', '==', uid)),
    (snap) => {
      listA = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendshipDoc, 'id'>) }));
      emit();
    },
    (err) => console.error('Friendships A listener error:', err),
  );

  const unsubB = onSnapshot(
    query(collection(db, 'friendships'), where('userB', '==', uid)),
    (snap) => {
      listB = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendshipDoc, 'id'>) }));
      emit();
    },
    (err) => console.error('Friendships B listener error:', err),
  );

  return () => {
    unsubA();
    unsubB();
  };
}

// ─── Best XI Fantasy Teams ────────────────────────────────────────────────────
export async function saveFantasyTeam(
  profile: UserPublicProfile,
  payload: {
    existingTeamId?: string;
    name: string;
    formation: FormationKey;
    players: FantasySquadPlayer[];
    captainId?: string;
    viceCaptainId?: string;
    budgetUsed: number;
    budgetLimit: number;
    competitionId?: string;
  },
): Promise<string> {
  const teamId = payload.existingTeamId || makeDocId('xi');
  const teamRef = doc(db, 'fantasyTeams', teamId);
  const now = serverTimestamp();

  const cleanPlayers = payload.players.map((p) => {
    const out: Record<string, unknown> = {
      slotIndex: p.slotIndex,
      slotLabel: p.slotLabel,
      position: p.position,
      playerId: p.playerId,
      playerName: p.playerName,
      clubId: p.clubId,
      clubName: p.clubName,
      competitionId: p.competitionId,
      nationality: p.nationality,
      fantasyPrice: Number(p.fantasyPrice),
    };
    if (p.photoUrl) out.photoUrl = p.photoUrl;
    return out;
  });

  try {
    if (payload.existingTeamId) {
      const updateData: Record<string, unknown> = {
        name: payload.name.trim().slice(0, 64),
        formation: payload.formation,
        players: cleanPlayers,
        budgetUsed: Number(payload.budgetUsed.toFixed(1)),
        updatedAt: now,
      };
      if (payload.captainId) updateData.captainId = payload.captainId;
      if (payload.viceCaptainId) updateData.viceCaptainId = payload.viceCaptainId;
      if (payload.competitionId) updateData.competitionId = payload.competitionId;
      await updateDoc(teamRef, updateData);
    } else {
      const createData: Record<string, unknown> = {
        ownerUid: profile.uid,
        ownerUsername: profile.username,
        name: payload.name.trim().slice(0, 64),
        formation: payload.formation,
        players: cleanPlayers,
        budgetUsed: Number(payload.budgetUsed.toFixed(1)),
        budgetLimit: payload.budgetLimit,
        isLocked: false,
        totalPoints: 0,
        scoreStatus: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      if (payload.captainId) createData.captainId = payload.captainId;
      if (payload.viceCaptainId) createData.viceCaptainId = payload.viceCaptainId;
      if (payload.competitionId) createData.competitionId = payload.competitionId;
      await setDoc(teamRef, createData);
    }
    return teamId;
  } catch (err) {
    handleFirestoreError(err, payload.existingTeamId ? OperationType.UPDATE : OperationType.CREATE, `fantasyTeams/${teamId}`);
  }
}

export async function deleteFantasyTeam(teamId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fantasyTeams', teamId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `fantasyTeams/${teamId}`);
  }
}

export function subscribeUserFantasyTeams(
  uid: string,
  onUpdate: (teams: FantasyTeamDoc[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'fantasyTeams'), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const teams = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FantasyTeamDoc, 'id'>) }));
      onUpdate(teams);
    },
    (err) => console.error('fantasyTeams listener error:', err),
  );
}

// ─── Private Competitions & Real-Time Leaderboards ────────────────────────────
export async function createPrivateCompetition(
  profile: UserPublicProfile,
  input: {
    name: string;
    description?: string;
    type: PrivateCompetitionDoc['type'];
    allowedCompetitionIds: string[];
    scoringRules?: ScoringRules;
    startDate: string;
    endDate: string;
    entryDeadline: string;
    maxMembers: number;
    isPrivate: boolean;
    teamId?: string;
    teamName?: string;
  },
): Promise<{ competitionId: string; inviteCode: string }> {
  const compId = makeDocId('comp');
  const inviteCode = generateInviteCode();
  const now = serverTimestamp();

  const compData: Record<string, unknown> = {
    name: input.name.trim().slice(0, 80),
    type: input.type,
    ownerUid: profile.uid,
    ownerUsername: profile.username,
    inviteCode,
    allowedCompetitionIds: input.allowedCompetitionIds.length > 0 ? input.allowedCompetitionIds.slice(0, 25) : ['eng_pl', 'in_isl'],
    scoringRules: input.scoringRules || DEFAULT_SCORING_RULES,
    startDate: input.startDate,
    endDate: input.endDate,
    entryDeadline: input.entryDeadline,
    status: 'open',
    memberCount: 1,
    maxMembers: Math.min(50, Math.max(2, input.maxMembers)),
    memberUids: [profile.uid],
    isPrivate: input.isPrivate,
    createdAt: now,
    updatedAt: now,
  };
  if (input.description?.trim()) {
    compData.description = input.description.trim().slice(0, 300);
  }

  const memberData: Record<string, unknown> = {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    role: 'owner',
    totalPoints: 0,
    joinedAt: now,
    updatedAt: now,
  };
  if (profile.avatarUrl) memberData.avatarUrl = profile.avatarUrl;
  if (input.teamId) memberData.teamId = input.teamId;
  if (input.teamName) memberData.teamName = input.teamName.slice(0, 64);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'competitions', compId), compData);
    batch.set(doc(db, 'competitions', compId, 'members', profile.uid), memberData);
    batch.set(doc(db, 'inviteCodes', inviteCode), {
      code: inviteCode,
      competitionId: compId,
      competitionName: compData.name,
      ownerUid: profile.uid,
      createdAt: now,
    });
    await batch.commit();
    return { competitionId: compId, inviteCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `competitions/${compId}`);
  }
}

export async function joinCompetitionByCode(
  profile: UserPublicProfile,
  rawCode: string,
  team?: { id: string; name: string },
): Promise<{ competitionId: string; competitionName: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 6) {
    throw new Error('Enter a valid invite code (for example FIQ-7K9M2P).');
  }

  const inviteSnap = await getDoc(doc(db, 'inviteCodes', code));
  if (!inviteSnap.exists()) {
    throw new Error(`No competition found for invite code ${code}.`);
  }

  const { competitionId, competitionName } = inviteSnap.data() as {
    competitionId: string;
    competitionName: string;
  };

  const now = serverTimestamp();
  const memberData: Record<string, unknown> = {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    role: 'member',
    totalPoints: 0,
    joinedAt: now,
    updatedAt: now,
  };
  if (profile.avatarUrl) memberData.avatarUrl = profile.avatarUrl;
  if (team?.id) memberData.teamId = team.id;
  if (team?.name) memberData.teamName = team.name.slice(0, 64);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'competitions', competitionId), {
      memberUids: arrayUnion(profile.uid),
      memberCount: increment(1),
      updatedAt: now,
    });
    batch.set(doc(db, 'competitions', competitionId, 'members', profile.uid), memberData);
    await batch.commit();
    return { competitionId, competitionName };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('PERMISSION_DENIED') || msg.includes('permission-denied')) {
      throw new Error('Could not join: you may already be a member, or the competition is full or locked.');
    }
    handleFirestoreError(err, OperationType.UPDATE, `competitions/${competitionId}`);
  }
}

export async function linkTeamToCompetition(
  competitionId: string,
  uid: string,
  teamId: string,
  teamName: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'competitions', competitionId, 'members', uid), {
      teamId,
      teamName: teamName.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `competitions/${competitionId}/members/${uid}`);
  }
}

export async function updateCompetitionStatus(
  competitionId: string,
  status: PrivateCompetitionDoc['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'competitions', competitionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `competitions/${competitionId}`);
  }
}

export async function updateCompetitionMemberPoints(
  competitionId: string,
  memberUid: string,
  totalPoints: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'competitions', competitionId, 'members', memberUid), {
      totalPoints: Math.max(0, Math.round(totalPoints)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `competitions/${competitionId}/members/${memberUid}`);
  }
}

export function subscribeUserCompetitions(
  uid: string,
  onUpdate: (comps: PrivateCompetitionDoc[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'competitions'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const comps = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PrivateCompetitionDoc, 'id'>),
      }));
      onUpdate(comps);
    },
    (err) => console.error('competitions listener error:', err),
  );
}

export function subscribeCompetitionMembers(
  competitionId: string,
  onUpdate: (members: CompetitionMemberDoc[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'competitions', competitionId, 'members'),
    orderBy('totalPoints', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) => {
      const members = snap.docs.map((d) => d.data() as CompetitionMemberDoc);
      onUpdate(members);
    },
    (err) => console.error('competition members listener error:', err),
  );
}

export async function fetchTeamById(teamId: string): Promise<FantasyTeamDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'fantasyTeams', teamId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<FantasyTeamDoc, 'id'>) };
  } catch {
    return null;
  }
}

// ─── Notifications & Reports ──────────────────────────────────────────────────
export function subscribeNotifications(
  uid: string,
  onUpdate: (items: NotificationDoc[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', uid),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationDoc, 'id'>),
      }));
      onUpdate(items);
    },
    (err) => console.error('notifications listener error:', err),
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function submitAccountReport(
  reporterUid: string,
  reportedUid: string,
  reportedUsername: string,
  reason: string,
): Promise<void> {
  const reportId = makeDocId('rep');
  const now = serverTimestamp();
  try {
    await setDoc(doc(db, 'reportedAccounts', reportId), {
      reporterUid,
      reportedUid,
      reportedUsername,
      reason: reason.trim().slice(0, 300),
      status: 'open',
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reportedAccounts/${reportId}`);
  }
}

// ─── Platform Config & Admin Command Centre ───────────────────────────────────
export function subscribePlatformConfig(
  onUpdate: (config: PlatformConfigDoc | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'platformConfig', 'global'),
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as PlatformConfigDoc) : null);
    },
    (err) => console.error('platformConfig listener error:', err),
  );
}

export async function writeAdminAuditLog(
  user: User,
  action: string,
  targetType: string,
  targetId?: string,
  details?: string,
): Promise<void> {
  const logId = makeDocId('audit');
  const payload: Record<string, unknown> = {
    actorUid: user.uid,
    actorEmail: user.email || 'admin',
    action: action.slice(0, 80),
    targetType: targetType.slice(0, 48),
    createdAt: serverTimestamp(),
  };
  if (targetId) payload.targetId = targetId.slice(0, 128);
  if (details) payload.details = details.slice(0, 400);

  try {
    await setDoc(doc(db, 'adminAuditLogs', logId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adminAuditLogs/${logId}`);
  }
}

export async function savePlatformConfig(
  adminUser: User,
  input: {
    demoModeEnabled: boolean;
    announcementTitle?: string;
    announcementBody?: string;
  },
): Promise<void> {
  const payload: Record<string, unknown> = {
    demoModeEnabled: input.demoModeEnabled,
    updatedBy: adminUser.email || adminUser.uid,
    updatedAt: serverTimestamp(),
  };
  if (input.announcementTitle?.trim()) {
    payload.announcementTitle = input.announcementTitle.trim().slice(0, 120);
  }
  if (input.announcementBody?.trim()) {
    payload.announcementBody = input.announcementBody.trim().slice(0, 400);
  }

  try {
    await setDoc(doc(db, 'platformConfig', 'global'), payload);
    await writeAdminAuditLog(
      adminUser,
      input.demoModeEnabled ? 'ENABLE_DEMO_SANDBOX' : 'UPDATE_PLATFORM_CONFIG',
      'platformConfig',
      'global',
      `DemoMode=${input.demoModeEnabled}; Announcement=${input.announcementTitle || 'none'}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformConfig/global');
  }
}

export async function adminListUsers(): Promise<UserPublicProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserPublicProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminListCompetitions(): Promise<PrivateCompetitionDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'competitions'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PrivateCompetitionDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'competitions');
  }
}

export async function adminListReports(): Promise<ReportedAccountDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reportedAccounts'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportedAccountDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reportedAccounts');
  }
}

export async function adminUpdateReportStatus(
  adminUser: User,
  reportId: string,
  status: ReportedAccountDoc['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reportedAccounts', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAdminAuditLog(adminUser, `REPORT_${status.toUpperCase()}`, 'reportedAccounts', reportId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reportedAccounts/${reportId}`);
  }
}

export async function adminListAuditLogs(): Promise<AdminAuditLogDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'adminAuditLogs'), orderBy('createdAt', 'desc'), limit(60)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminAuditLogDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminAuditLogs');
  }
}
