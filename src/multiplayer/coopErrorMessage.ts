import { tDynamic } from "../i18n";

// Keep wire errors language-neutral; translate only at the player-facing boundary.
const errorKeys: Record<string, string> = {
  "Invalid server address": "address",
  "Room is closed": "closed",
  "Room closed or session expired": "closed",
  "Room is not available": "closed",
  "Room was replaced": "closed",
  "Steam multiplayer is closed": "closed",
  "Room not found": "notFound",
  "Room is full or already started": "full",
  "Room version mismatch or host unavailable. Use the same game build.": "version",
  "Enter the full Steam room number": "code",
  "Invalid local profile": "profile",
  "Cards are locked or exceed your slots": "cards",
  "Select cards first": "select",
  "At least two players are required and all players must be ready": "ready",
  "Invalid host level selection": "level",
  "Leave the current room first": "leave",
  "Server has too many rooms": "busy",
  "Steam multiplayer requires Steam mode": "steam",
  "A player left the room": "left",
  "Only the host can start": "host",
  "Steam snapshot timed out": "timeout"
};

export function coopErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const wireMessage = message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, "");
  const key = errorKeys[wireMessage] ?? (error instanceof Error && error.name === "TimeoutError" ? "timeout" : "failed");
  return tDynamic(`coop.error.${key}`);
}
