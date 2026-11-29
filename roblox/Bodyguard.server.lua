-- Roblox Studio companion NPC (non-combat).
-- Setup:
-- 1) Put an R15/R6 NPC model named "BodyguardNPC" in ServerStorage.
--    It must contain a Humanoid and HumanoidRootPart.
-- 2) Put this Script in ServerScriptService.
-- 3) Replace OWNER_USER_ID with your own Roblox UserId (not your password).
-- This NPC only follows its owner inside YOUR experience. It does not read chat,
-- report players, send messages, or interact with accounts outside the experience.

local Players = game:GetService("Players")
local ServerStorage = game:GetService("ServerStorage")

local OWNER_USER_ID = 0 -- Replace 0 with your numeric Roblox UserId.
local NPC_TEMPLATE_NAME = "BodyguardNPC"
local FOLLOW_DISTANCE = 6
local UPDATE_INTERVAL = 0.6

if OWNER_USER_ID == 0 then
    warn("[Bodyguard] Set OWNER_USER_ID in this script before testing.")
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

local function removeCompanion()
    if companion then
        companion:Destroy()
        companion = nil
        humanoid = nil
        root = nil
    end
end

local function spawnFor(player)
    removeCompanion()

    local character = player.Character or player.CharacterAdded:Wait()
    local ownerRoot = character:WaitForChild("HumanoidRootPart", 10)
    if not ownerRoot then
        warn("[Bodyguard] Owner character has no HumanoidRootPart.")
        return
    end

    companion = template:Clone()
    companion.Name = "YourBodyguard"
    companion.Parent = workspace

    humanoid = companion:FindFirstChildOfClass("Humanoid")
    root = companion:FindFirstChild("HumanoidRootPart")
    if not humanoid or not root then
        warn("[Bodyguard] NPC template needs a Humanoid and HumanoidRootPart.")
        removeCompanion()
        return
    end

    root.CFrame = ownerRoot.CFrame * CFrame.new(-FOLLOW_DISTANCE, 0, FOLLOW_DISTANCE)
    humanoid.DisplayName = "Companion"
    humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
    humanoid.WalkSpeed = 12

    humanoid.Died:Connect(removeCompanion)
end

local function onPlayer(player)
    if player.UserId ~= OWNER_USER_ID then
        return
    end

    player.CharacterAdded:Connect(function()
        task.wait(1)
        if player.Parent == Players then
            spawnFor(player)
        end
    end)

    if player.Character then
        task.spawn(spawnFor, player)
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
