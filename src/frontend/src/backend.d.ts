import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export type Result = {
    __kind__: "ok";
    ok: bigint;
} | {
    __kind__: "err";
    err: string;
};
export interface DepositRequest {
    id: bigint;
    userId: bigint;
    createdAt: bigint;
    utrNumber: string;
    amount: bigint;
}
export interface WithdrawalRequest {
    id: bigint;
    userId: bigint;
    createdAt: bigint;
    upiId: string;
    amount: bigint;
}
export interface Match {
    id: bigint;
    status: MatchStatus;
    createdAt: bigint;
    commission: bigint;
    entryFeesCollected: bigint;
    players: Array<bigint>;
    modeId: bigint;
    prizePool: bigint;
}
export type Result_1 = {
    __kind__: "ok";
    ok: UserProfile;
} | {
    __kind__: "err";
    err: string;
};
export interface UserProfile {
    id: bigint;
    username: string;
    isBlocked: boolean;
    createdAt: bigint;
    coins: bigint;
    passwordHash: string;
    lastActive: bigint;
}
export interface GameMode {
    id: bigint;
    name: string;
    roomPassword: string;
    commissionPercent: bigint;
    isRoomReady: boolean;
    bannerUrl: string;
    timeSlot: string;
    entryFee: bigint;
    roomId: string;
    maxPlayers: bigint;
}
export enum MatchStatus {
    active = "active",
    pending = "pending",
    completed = "completed"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    adminAddCoins(userId: bigint, amount: bigint): Promise<void>;
    adminCutCoins(userId: bigint, amount: bigint): Promise<void>;
    adminLogin(password: string): Promise<boolean>;
    approveDeposit(requestId: bigint): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    blockUser(userId: bigint): Promise<void>;
    completeMatch(matchId: bigint, winnerId: bigint): Promise<void>;
    getActiveAccounts(): Promise<bigint>;
    getActiveMatches(): Promise<Array<Match>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getGameModes(): Promise<Array<GameMode>>;
    getMatchBreakdown(matchId: bigint): Promise<Match | null>;
    getModeConfig(modeId: bigint): Promise<GameMode | null>;
    getPendingDeposits(): Promise<Array<DepositRequest>>;
    getPendingWithdrawals(): Promise<Array<WithdrawalRequest>>;
    getProfile(userId: bigint): Promise<UserProfile | null>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    heartbeat(userId: bigint): Promise<void>;
    isAdmin(password: string): Promise<boolean>;
    isCallerAdmin(): Promise<boolean>;
    joinMatch(userId: bigint, modeId: bigint): Promise<Result>;
    login(username: string, password: string): Promise<Result_1>;
    processWithdrawal(requestId: bigint): Promise<void>;
    register(username: string, password: string): Promise<Result>;
    releaseRoom(modeId: bigint): Promise<void>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    setBannerUrl(modeId: bigint, url: string): Promise<void>;
    setTimeSlot(modeId: bigint, timeSlot: string): Promise<void>;
    setCommission(modeId: bigint, percent: bigint): Promise<void>;
    setEntryFee(modeId: bigint, fee: bigint): Promise<void>;
    setRoomCredentials(modeId: bigint, roomId: string, roomPassword: string): Promise<void>;
    submitDepositRequest(userId: bigint, utrNumber: string, amount: bigint): Promise<Result>;
    submitWithdrawalRequest(userId: bigint, amount: bigint, upiId: string): Promise<Result>;
    unblockUser(userId: bigint): Promise<void>;
}
