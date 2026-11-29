# Roblox Bodyguard companion (starter)

This folder contains a **non-combat companion for an experience you own or are allowed to edit**. It follows one configured player in that experience.

## What it does
- Spawns an NPC rig named `BodyguardNPC` from `ServerStorage`.
- Follows the configured owner in the same Roblox experience.
- Reappears when the owner's character respawns.

## What it does not do
- It is not a bot account and cannot join other people's experiences.
- It does not connect to the NPC Bot Studio website.
- It does not read or monitor Roblox chat.
- It does not report, message, threaten, or attack other players.

## Install in Roblox Studio
1. Open an experience you own or are allowed to edit.
2. In `ServerStorage`, add an NPC rig named `BodyguardNPC`. The rig must have a `Humanoid` and `HumanoidRootPart`.
3. In `ServerScriptService`, create a normal `Script`.
4. Copy the contents of [Bodyguard.server.lua](./Bodyguard.server.lua) into that Script.
5. Replace `OWNER_USER_ID = 0` with your numeric Roblox UserId. Do not enter a password or share account credentials.
6. Test the experience in Studio.

The companion is a simple starter example; it may need adjustment for your map's obstacles and rig.

## Chat and safety
Roblox's `TextChatService` is the supported in-experience chat system. With platform-integrated chat enabled, message text is not available to experience scripts. Keep Roblox's built-in report and mute tools as the way to handle player misconduct. Only report specific behavior you actually observed.
