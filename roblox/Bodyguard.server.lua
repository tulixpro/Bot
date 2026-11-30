-- Roblox Studio companion NPC (non-combat).
-- Install only in an experience you own or are authorized to edit.
-- 1) Put an R15/R6 rig named "BodyguardNPC" in ServerStorage.
--    It needs a Humanoid and HumanoidRootPart; its body parts must be unanchored.
-- 2) Put this Script in ServerScriptService.
-- 3) Replace OWNER_USER_ID with your numeric Roblox UserId (never a password).
-- This NPC follows only its configured owner in this experience. It does not
-- read chat, report players, send messages, fight, or control Roblox accounts.

local Players = game:GetService("Players")
local ServerStorage = game:GetService("ServerStorage")

local OWNER_USER_ID = 0 -- Replace with your numeric Roblox UserId.
local NPC_TEMPLATE_NAME = "BodyguardNPC"
local FOLLOW_DISTANCE = 6
local UPDATE_INTERVAL = 0.6
local FOLLOW_SPEED = 12

if OWNER_USER_ID == 0 then
    warn("[Bodyguard] Set OWNER_USER_ID before testing.")
    return
end

local template = ServerStorage:FindFirstChild(NPC_TEMPLATE_NAME)
if not template then
    warn("[Bodyguard] Add a rig named " .. NPC_TEMPLATE_NAME .. " to ServerStorage.")
    return
end

local companion
local humanoid
local root
local spawning = false

local function removeCompanion()
    if companion then
        companion:Destroy()
    end
    companion = nil
    humanoid = nil
    root = nil
end

local function spawnForCharacter(character)
    if spawning then return end
    spawning = true
    removeCompanion()

    local ownerRoot = character:WaitForChild("HumanoidRootPart", 10)
    if not ownerRoot then
        warn("[Bodyguard] Owner character has no HumanoidRootPart.")
        spawning = false
        return
    end

    local npc = template:Clone()
    local npcHumanoid = npc:FindFirstChildOfClass("Humanoid")
    local npcRoot = npc:FindFirstChild("HumanoidRootPart")
    if not npcHumanoid or not npcRoot then
        warn("[Bodyguard] NPC template needs a Humanoid and HumanoidRootPart.")
        npc:Destroy()
        spawning = false
        return
    end

    npc.Name = "YourBodyguard"
    npc.Parent = workspace
    npc:PivotTo(ownerRoot.CFrame * CFrame.new(-FOLLOW_DISTANCE, 0, FOLLOW_DISTANCE))

    companion = npc
    humanoid = npcHumanoid
    root = npcRoot
    humanoid.DisplayName = "Companion"
    humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
    humanoid.WalkSpeed = FOLLOW_SPEED
    pcall(function()
        root:SetNetworkOwner(nil)
    end)
    humanoid.Died:Connect(removeCompanion)
    spawning = false
end

local function onPlayer(player)
    if player.UserId ~= OWNER_USER_ID then return end

    player.CharacterAdded:Connect(function(character)
        task.wait(1)
        if player.Parent == Players and player.Character == character then
            spawnForCharacter(character)
        end
    end)

    if player.Character then
        task.spawn(spawnForCharacter, player.Character)
    end
end

Players.PlayerAdded:Connect(onPlayer)
Players.PlayerRemoving:Connect(function(player)
    if player.UserId == OWNER_USER_ID then
        removeCompanion()
    end
end)

for _, player in Players:GetPlayers() do
    onPlayer(player)
end

task.spawn(function()
    while task.wait(UPDATE_INTERVAL) do
        if not companion or not humanoid or humanoid.Health <= 0 or not root then
            continue
        end

        local owner = Players:GetPlayerByUserId(OWNER_USER_ID)
        local character = owner and owner.Character
        local ownerRoot = character and character:FindFirstChild("HumanoidRootPart")
        if ownerRoot then
            local offset = ownerRoot.CFrame:VectorToWorldSpace(Vector3.new(-FOLLOW_DISTANCE, 0, FOLLOW_DISTANCE))
            local destination = ownerRoot.Position + offset
            if (root.Position - destination).Magnitude > 4 then
                humanoid:MoveTo(destination)
            end
        end
    end
end)
