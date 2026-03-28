import Map "mo:core/Map";
import Array "mo:core/Array";
import Time "mo:core/Time";
import Set "mo:core/Set";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Int "mo:core/Int";
import Iter "mo:core/Iter";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import MixinAuthorization "authorization/MixinAuthorization";
import AccessControl "authorization/access-control";



actor {
  // Mix authentication and admin authorization
  let accessControlState = AccessControl.initState();
  include MixinAuthorization(accessControlState);

  // Types
  // V1: legacy stable type (no ffUID) - kept for migration only
  public type UserProfileV1 = {
    id : Nat;
    username : Text;
    passwordHash : Text;
    coins : Nat;
    isBlocked : Bool;
    lastActive : Int;
    createdAt : Int;
  };

  // V2: current type with ffUID
  public type UserProfile = {
    id : Nat;
    username : Text;
    passwordHash : Text;
    coins : Nat;
    isBlocked : Bool;
    lastActive : Int;
    createdAt : Int;
    ffUID : Text;
  };

  public type GameModeV1 = {
    id : Nat;
    name : Text;
    entryFee : Nat;
    maxPlayers : Nat;
    roomId : Text;
    roomPassword : Text;
    isRoomReady : Bool;
    commissionPercent : Nat;
    bannerUrl : Text;
  };

  public type GameMode = {
    id : Nat;
    name : Text;
    entryFee : Nat;
    maxPlayers : Nat;
    roomId : Text;
    roomPassword : Text;
    isRoomReady : Bool;
    commissionPercent : Nat;
    bannerUrl : Text;
    timeSlot : Text;
  };

  public type MatchStatus = {
    #pending;
    #active;
    #completed;
  };

  public type Match = {
    id : Nat;
    modeId : Nat;
    players : [Nat];
    entryFeesCollected : Nat;
    prizePool : Nat;
    commission : Nat;
    status : MatchStatus;
    createdAt : Int;
  };

  public type DepositRequest = {
    id : Nat;
    userId : Nat;
    utrNumber : Text;
    amount : Nat;
    createdAt : Int;
  };

  public type WithdrawalRequest = {
    id : Nat;
    userId : Nat;
    amount : Nat;
    upiId : Text;
    createdAt : Int;
  };

  public type Result<T, E> = {
    #ok : T;
    #err : E;
  };

  // State
  // userProfiles: legacy stable store (V1, no ffUID) - do not write new data here
  let userProfiles = Map.empty<Nat, UserProfileV1>();
  // userProfiles2: current stable store (V2, with ffUID)
  let userProfiles2 = Map.empty<Nat, UserProfile>();
  let usersByUsername = Map.empty<Text, Nat>();
  let usersByFFUID = Map.empty<Text, Nat>();
  let principalToUserId = Map.empty<Principal, Nat>();
  var nextUserId = 1;

  let gameModes = Map.empty<Nat, GameModeV1>();
  let gameModes2 = Map.empty<Nat, GameMode>();
  var nextModeId = 1;

  let matches = Map.empty<Nat, Match>();
  var nextMatchId = 1;

  let depositRequests = Map.empty<Nat, DepositRequest>();
  var nextDepositId = 1;

  let withdrawalRequests = Map.empty<Nat, WithdrawalRequest>();
  var nextWithdrawalId = 1;

  // Initialize game modes
  private func initGameModes() {
    let modes : [(Text, Nat, Nat, Text)] = [
      ("1V1", 0, 2, ""),
      ("2V2", 0, 4, ""),
      ("CS", 0, 2, ""),
      ("Solo Sniper", 0, 1, ""),
      ("Clash Squad Pro", 0, 8, ""),
    ];

    for ((name, entryFee, maxPlayers, bannerUrl) in modes.vals()) {
      let id = nextModeId;
      nextModeId += 1;
      let mode : GameMode = {
        id;
        name;
        entryFee;
        maxPlayers;
        roomId = "";
        roomPassword = "";
        isRoomReady = false;
        commissionPercent = 10;
        bannerUrl;
        timeSlot = "";
      };
      gameModes2.add(id, mode);
    };
  };

  // Migrate game modes v1 -> v2
  if (gameModes.size() > 0 and gameModes2.size() == 0) {
    for ((k, v) in gameModes.entries()) {
      let migrated : GameMode = {
        id = v.id;
        name = v.name;
        entryFee = v.entryFee;
        maxPlayers = v.maxPlayers;
        roomId = v.roomId;
        roomPassword = v.roomPassword;
        isRoomReady = v.isRoomReady;
        commissionPercent = v.commissionPercent;
        bannerUrl = v.bannerUrl;
        timeSlot = "";
      };
      gameModes2.add(k, migrated);
    };
  } else if (gameModes2.size() == 0) {
    initGameModes();
  };

  // Migrate user profiles v1 -> v2 (adds ffUID = "" for existing users)
  if (userProfiles.size() > 0 and userProfiles2.size() == 0) {
    for ((k, v) in userProfiles.entries()) {
      let migrated : UserProfile = {
        id = v.id;
        username = v.username;
        passwordHash = v.passwordHash;
        coins = v.coins;
        isBlocked = v.isBlocked;
        lastActive = v.lastActive;
        createdAt = v.createdAt;
        ffUID = "";
      };
      userProfiles2.add(k, migrated);
    };
  };

  // Helper functions
  func simpleHash(text : Text) : Text {
    text # "_hashed";
  };

  func getUserIdFromPrincipal(caller : Principal) : ?Nat {
    principalToUserId.get(caller);
  };

  // Profile management for AccessControl integration
  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    switch (getUserIdFromPrincipal(caller)) {
      case null { null };
      case (?userId) { userProfiles2.get(userId) };
    };
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can save profiles");
    };
    switch (getUserIdFromPrincipal(caller)) {
      case null { Runtime.trap("User not found") };
      case (?userId) {
        userProfiles2.add(userId, profile);
      };
    };
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    switch (getUserIdFromPrincipal(user)) {
      case null { null };
      case (?userId) { userProfiles2.get(userId) };
    };
  };

  // USER MANAGEMENT
  public shared ({ caller }) func register(username : Text, password : Text, ffUID : Text) : async Result<Nat, Text> {
    if (usersByUsername.containsKey(username)) {
      return #err("Username already exists");
    };

    let userId = nextUserId;
    nextUserId += 1;

    let now = Time.now();
    let user : UserProfile = {
      id = userId;
      username;
      passwordHash = simpleHash(password);
      coins = 0;
      isBlocked = false;
      lastActive = now;
      createdAt = now;
      ffUID;
    };

    userProfiles2.add(userId, user);
    usersByUsername.add(username, userId);
    if (ffUID != "") {
      usersByFFUID.add(ffUID, userId);
    };
    principalToUserId.add(caller, userId);

    #ok(userId);
  };

  public query func login(username : Text, password : Text) : async Result<UserProfile, Text> {
    switch (usersByUsername.get(username)) {
      case null { #err("Invalid credentials") };
      case (?userId) {
        switch (userProfiles2.get(userId)) {
          case null { #err("User not found") };
          case (?user) {
            if (user.passwordHash != simpleHash(password)) {
              return #err("Invalid credentials");
            };
            if (user.isBlocked) {
              return #err("Account is blocked");
            };
            #ok(user);
          };
        };
      };
    };
  };

  public query ({ caller }) func getProfile(userId : Nat) : async ?UserProfile {
    switch (getUserIdFromPrincipal(caller)) {
      case null {
        if (not AccessControl.isAdmin(accessControlState, caller)) {
          Runtime.trap("Unauthorized: Must be authenticated to view profiles");
        };
        userProfiles2.get(userId);
      };
      case (?callerUserId) {
        if (callerUserId != userId and not AccessControl.isAdmin(accessControlState, caller)) {
          Runtime.trap("Unauthorized: Can only view your own profile");
        };
        userProfiles2.get(userId);
      };
    };
  };

  // Look up user by Free Fire UID
  public query func getUserByFFUID(ffUID : Text) : async ?UserProfile {
    switch (usersByFFUID.get(ffUID)) {
      case null { null };
      case (?userId) { userProfiles2.get(userId) };
    };
  };

  public shared ({ caller }) func heartbeat(userId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can update heartbeat");
    };

    switch (getUserIdFromPrincipal(caller)) {
      case null { Runtime.trap("User not found") };
      case (?callerUserId) {
        if (callerUserId != userId) {
          Runtime.trap("Unauthorized: Can only update your own heartbeat");
        };
        switch (userProfiles2.get(userId)) {
          case null { Runtime.trap("User not found") };
          case (?user) {
            let updated : UserProfile = {
              id = user.id;
              username = user.username;
              passwordHash = user.passwordHash;
              coins = user.coins;
              isBlocked = user.isBlocked;
              lastActive = Time.now();
              createdAt = user.createdAt;
              ffUID = user.ffUID;
            };
            userProfiles2.add(userId, updated);
          };
        };
      };
    };
  };

  public query func getActiveAccounts() : async Nat {
    let fiveMinutesAgo = Time.now() - (5 * 60 * 1_000_000_000);
    var count = 0;
    for (user in userProfiles2.values()) {
      if (user.lastActive >= fiveMinutesAgo) {
        count += 1;
      };
    };
    count;
  };

  // ADMIN COIN MANAGEMENT
  public shared ({ caller }) func adminAddCoins(userId : Nat, amount : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can add coins");
    };

    switch (userProfiles2.get(userId)) {
      case null { Runtime.trap("User not found") };
      case (?user) {
        let updated : UserProfile = {
          id = user.id;
          username = user.username;
          passwordHash = user.passwordHash;
          coins = user.coins + amount;
          isBlocked = user.isBlocked;
          lastActive = user.lastActive;
          createdAt = user.createdAt;
          ffUID = user.ffUID;
        };
        userProfiles2.add(userId, updated);
      };
    };
  };

  public shared ({ caller }) func adminCutCoins(userId : Nat, amount : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can cut coins");
    };

    switch (userProfiles2.get(userId)) {
      case null { Runtime.trap("User not found") };
      case (?user) {
        let newCoins = if (user.coins >= amount) { user.coins - amount } else { 0 };
        let updated : UserProfile = {
          id = user.id;
          username = user.username;
          passwordHash = user.passwordHash;
          coins = newCoins;
          isBlocked = user.isBlocked;
          lastActive = user.lastActive;
          createdAt = user.createdAt;
          ffUID = user.ffUID;
        };
        userProfiles2.add(userId, updated);
      };
    };
  };

  // Admin add coins by Free Fire UID
  public shared ({ caller }) func adminAddCoinsByFFUID(ffUID : Text, amount : Nat) : async Result<(), Text> {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can add coins");
    };
    switch (usersByFFUID.get(ffUID)) {
      case null { #err("No user found with FF UID: " # ffUID) };
      case (?userId) {
        switch (userProfiles2.get(userId)) {
          case null { #err("User not found") };
          case (?user) {
            let updated : UserProfile = {
              id = user.id;
              username = user.username;
              passwordHash = user.passwordHash;
              coins = user.coins + amount;
              isBlocked = user.isBlocked;
              lastActive = user.lastActive;
              createdAt = user.createdAt;
              ffUID = user.ffUID;
            };
            userProfiles2.add(userId, updated);
            #ok(());
          };
        };
      };
    };
  };

  // Admin cut coins by Free Fire UID
  public shared ({ caller }) func adminCutCoinsByFFUID(ffUID : Text, amount : Nat) : async Result<(), Text> {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can cut coins");
    };
    switch (usersByFFUID.get(ffUID)) {
      case null { #err("No user found with FF UID: " # ffUID) };
      case (?userId) {
        switch (userProfiles2.get(userId)) {
          case null { #err("User not found") };
          case (?user) {
            let newCoins = if (user.coins >= amount) { user.coins - amount } else { 0 };
            let updated : UserProfile = {
              id = user.id;
              username = user.username;
              passwordHash = user.passwordHash;
              coins = newCoins;
              isBlocked = user.isBlocked;
              lastActive = user.lastActive;
              createdAt = user.createdAt;
              ffUID = user.ffUID;
            };
            userProfiles2.add(userId, updated);
            #ok(());
          };
        };
      };
    };
  };

  public shared ({ caller }) func blockUser(userId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can block users");
    };

    switch (userProfiles2.get(userId)) {
      case null { Runtime.trap("User not found") };
      case (?user) {
        let updated : UserProfile = {
          id = user.id;
          username = user.username;
          passwordHash = user.passwordHash;
          coins = user.coins;
          isBlocked = true;
          lastActive = user.lastActive;
          createdAt = user.createdAt;
          ffUID = user.ffUID;
        };
        userProfiles2.add(userId, updated);
      };
    };
  };

  public shared ({ caller }) func unblockUser(userId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can unblock users");
    };

    switch (userProfiles2.get(userId)) {
      case null { Runtime.trap("User not found") };
      case (?user) {
        let updated : UserProfile = {
          id = user.id;
          username = user.username;
          passwordHash = user.passwordHash;
          coins = user.coins;
          isBlocked = false;
          lastActive = user.lastActive;
          createdAt = user.createdAt;
          ffUID = user.ffUID;
        };
        userProfiles2.add(userId, updated);
      };
    };
  };

  // GAME MODE CONFIG
  public shared ({ caller }) func setRoomCredentials(modeId : Nat, roomId : Text, roomPassword : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can set room credentials");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = mode.entryFee;
          maxPlayers = mode.maxPlayers;
          roomId;
          roomPassword;
          isRoomReady = mode.isRoomReady;
          commissionPercent = mode.commissionPercent;
          bannerUrl = mode.bannerUrl;
          timeSlot = mode.timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public shared ({ caller }) func releaseRoom(modeId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can release rooms");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = mode.entryFee;
          maxPlayers = mode.maxPlayers;
          roomId = mode.roomId;
          roomPassword = mode.roomPassword;
          isRoomReady = true;
          commissionPercent = mode.commissionPercent;
          bannerUrl = mode.bannerUrl;
          timeSlot = mode.timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public shared ({ caller }) func setEntryFee(modeId : Nat, fee : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can set entry fees");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = fee;
          maxPlayers = mode.maxPlayers;
          roomId = mode.roomId;
          roomPassword = mode.roomPassword;
          isRoomReady = mode.isRoomReady;
          commissionPercent = mode.commissionPercent;
          bannerUrl = mode.bannerUrl;
          timeSlot = mode.timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public shared ({ caller }) func setCommission(modeId : Nat, percent : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can set commission");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = mode.entryFee;
          maxPlayers = mode.maxPlayers;
          roomId = mode.roomId;
          roomPassword = mode.roomPassword;
          isRoomReady = mode.isRoomReady;
          commissionPercent = percent;
          bannerUrl = mode.bannerUrl;
          timeSlot = mode.timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public shared ({ caller }) func setBannerUrl(modeId : Nat, url : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can set banner URLs");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = mode.entryFee;
          maxPlayers = mode.maxPlayers;
          roomId = mode.roomId;
          roomPassword = mode.roomPassword;
          isRoomReady = mode.isRoomReady;
          commissionPercent = mode.commissionPercent;
          bannerUrl = url;
          timeSlot = mode.timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public shared ({ caller }) func setTimeSlot(modeId : Nat, timeSlot : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can set time slots");
    };

    switch (gameModes2.get(modeId)) {
      case null { Runtime.trap("Game mode not found") };
      case (?mode) {
        let updated : GameMode = {
          id = mode.id;
          name = mode.name;
          entryFee = mode.entryFee;
          maxPlayers = mode.maxPlayers;
          roomId = mode.roomId;
          roomPassword = mode.roomPassword;
          isRoomReady = mode.isRoomReady;
          commissionPercent = mode.commissionPercent;
          bannerUrl = mode.bannerUrl;
          timeSlot;
        };
        gameModes2.add(modeId, updated);
      };
    };
  };

  public query func getGameModes() : async [GameMode] {
    gameModes2.values().toArray();
  };

  public query func getModeConfig(modeId : Nat) : async ?GameMode {
    gameModes2.get(modeId);
  };

  // MATCH SYSTEM
  public shared ({ caller }) func joinMatch(userId : Nat, modeId : Nat) : async Result<Nat, Text> {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can join matches");
    };

    switch (getUserIdFromPrincipal(caller)) {
      case null { return #err("User not found") };
      case (?callerUserId) {
        if (callerUserId != userId) {
          Runtime.trap("Unauthorized: Can only join matches with your own user ID");
        };
      };
    };

    let mode = switch (gameModes2.get(modeId)) {
      case null { return #err("Game mode not found") };
      case (?m) { m };
    };

    let user = switch (userProfiles2.get(userId)) {
      case null { return #err("User not found") };
      case (?u) { u };
    };

    if (user.isBlocked) {
      return #err("User is blocked");
    };

    if (user.coins < mode.entryFee) {
      return #err("Insufficient coins");
    };

    var matchId : ?Nat = null;
    label findMatch for (match in matches.values()) {
      if (match.modeId == modeId and match.status == #pending and match.players.size() < mode.maxPlayers) {
        matchId := ?match.id;
        break findMatch;
      };
    };

    let finalMatchId = switch (matchId) {
      case (?id) { id };
      case null {
        let id = nextMatchId;
        nextMatchId += 1;
        let newMatch : Match = {
          id;
          modeId;
          players = [];
          entryFeesCollected = 0;
          prizePool = 0;
          commission = 0;
          status = #pending;
          createdAt = Time.now();
        };
        matches.add(id, newMatch);
        id;
      };
    };

    switch (matches.get(finalMatchId)) {
      case null { return #err("Match not found") };
      case (?match) {
        let newPlayers = match.players.concat([userId]);
        let newEntryFees = match.entryFeesCollected + mode.entryFee;
        let commission = (newEntryFees * mode.commissionPercent) / 100;
        let prizePool = newEntryFees - commission;

        let updatedMatch : Match = {
          id = match.id;
          modeId = match.modeId;
          players = newPlayers;
          entryFeesCollected = newEntryFees;
          prizePool;
          commission;
          status = if (newPlayers.size() == mode.maxPlayers) { #active } else { #pending };
          createdAt = match.createdAt;
        };
        matches.add(finalMatchId, updatedMatch);

        let updatedUser : UserProfile = {
          id = user.id;
          username = user.username;
          passwordHash = user.passwordHash;
          coins = user.coins - mode.entryFee;
          isBlocked = user.isBlocked;
          lastActive = user.lastActive;
          createdAt = user.createdAt;
          ffUID = user.ffUID;
        };
        userProfiles2.add(userId, updatedUser);

        #ok(finalMatchId);
      };
    };
  };

  public shared ({ caller }) func completeMatch(matchId : Nat, winnerId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can complete matches");
    };

    let match = switch (matches.get(matchId)) {
      case null { Runtime.trap("Match not found") };
      case (?m) { m };
    };

    let winner = switch (userProfiles2.get(winnerId)) {
      case null { Runtime.trap("Winner not found") };
      case (?w) { w };
    };

    let updatedWinner : UserProfile = {
      id = winner.id;
      username = winner.username;
      passwordHash = winner.passwordHash;
      coins = winner.coins + match.prizePool;
      isBlocked = winner.isBlocked;
      lastActive = winner.lastActive;
      createdAt = winner.createdAt;
      ffUID = winner.ffUID;
    };
    userProfiles2.add(winnerId, updatedWinner);

    let updatedMatch : Match = {
      id = match.id;
      modeId = match.modeId;
      players = match.players;
      entryFeesCollected = match.entryFeesCollected;
      prizePool = match.prizePool;
      commission = match.commission;
      status = #completed;
      createdAt = match.createdAt;
    };
    matches.add(matchId, updatedMatch);
  };

  public query func getMatchBreakdown(matchId : Nat) : async ?Match {
    matches.get(matchId);
  };

  public query func getActiveMatches() : async [Match] {
    let activeMatches = matches.values().toArray().filter(
      func(m : Match) : Bool { m.status == #active },
    );
    activeMatches;
  };

  // DEPOSIT/WITHDRAWAL
  public shared ({ caller }) func submitDepositRequest(userId : Nat, utrNumber : Text, amount : Nat) : async Result<Nat, Text> {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can submit deposit requests");
    };

    switch (getUserIdFromPrincipal(caller)) {
      case null { return #err("User not found") };
      case (?callerUserId) {
        if (callerUserId != userId) {
          Runtime.trap("Unauthorized: Can only submit deposits for your own account");
        };
      };
    };

    let requestId = nextDepositId;
    nextDepositId += 1;

    let request : DepositRequest = {
      id = requestId;
      userId;
      utrNumber;
      amount;
      createdAt = Time.now();
    };
    depositRequests.add(requestId, request);

    #ok(requestId);
  };

  public shared ({ caller }) func approveDeposit(requestId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can approve deposits");
    };

    let request = switch (depositRequests.get(requestId)) {
      case null { Runtime.trap("Deposit request not found") };
      case (?r) { r };
    };

    let user = switch (userProfiles2.get(request.userId)) {
      case null { Runtime.trap("User not found") };
      case (?u) { u };
    };

    let updatedUser : UserProfile = {
      id = user.id;
      username = user.username;
      passwordHash = user.passwordHash;
      coins = user.coins + request.amount;
      isBlocked = user.isBlocked;
      lastActive = user.lastActive;
      createdAt = user.createdAt;
      ffUID = user.ffUID;
    };
    userProfiles2.add(request.userId, updatedUser);

    depositRequests.remove(requestId);
  };

  public query ({ caller }) func getPendingDeposits() : async [DepositRequest] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view pending deposits");
    };

    depositRequests.values().toArray();
  };

  public shared ({ caller }) func submitWithdrawalRequest(userId : Nat, amount : Nat, upiId : Text) : async Result<Nat, Text> {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can submit withdrawal requests");
    };

    switch (getUserIdFromPrincipal(caller)) {
      case null { return #err("User not found") };
      case (?callerUserId) {
        if (callerUserId != userId) {
          Runtime.trap("Unauthorized: Can only submit withdrawals for your own account");
        };
      };
    };

    let user = switch (userProfiles2.get(userId)) {
      case null { return #err("User not found") };
      case (?u) { u };
    };

    if (user.coins < amount) {
      return #err("Insufficient coins");
    };

    let requestId = nextWithdrawalId;
    nextWithdrawalId += 1;

    let request : WithdrawalRequest = {
      id = requestId;
      userId;
      amount;
      upiId;
      createdAt = Time.now();
    };
    withdrawalRequests.add(requestId, request);

    #ok(requestId);
  };

  public query ({ caller }) func getPendingWithdrawals() : async [WithdrawalRequest] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view pending withdrawals");
    };

    withdrawalRequests.values().toArray();
  };

  public shared ({ caller }) func processWithdrawal(requestId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can process withdrawals");
    };

    let request = switch (withdrawalRequests.get(requestId)) {
      case null { Runtime.trap("Withdrawal request not found") };
      case (?r) { r };
    };

    let user = switch (userProfiles2.get(request.userId)) {
      case null { Runtime.trap("User not found") };
      case (?u) { u };
    };

    let newCoins = if (user.coins >= request.amount) {
      user.coins - request.amount;
    } else {
      0;
    };

    let updatedUser : UserProfile = {
      id = user.id;
      username = user.username;
      passwordHash = user.passwordHash;
      coins = newCoins;
      isBlocked = user.isBlocked;
      lastActive = user.lastActive;
      createdAt = user.createdAt;
      ffUID = user.ffUID;
    };
    userProfiles2.add(request.userId, updatedUser);

    withdrawalRequests.remove(requestId);
  };

  // ADMIN AUTH (legacy - kept for compatibility)
  public query func adminLogin(password : Text) : async Bool {
    password == "admin123";
  };

  public query func isAdmin(password : Text) : async Bool {
    password == "admin123";
  };

  public shared func adminResetGameModes(password : Text) : async () {
    if (password != "admin123") {
      Runtime.trap("Unauthorized");
    };
    let keys = gameModes2.keys().toArray();
    for (k in keys.vals()) {
      gameModes2.remove(k);
    };
    nextModeId := 1;
    initGameModes();
  };
};
