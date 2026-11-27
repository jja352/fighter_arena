import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { computeAiInput } from '../game/aiController';
import {
  createArenaRenderer,
  createArenaWorld3D,
  detectSoftwareWebGL,
} from '../game/arenaScene3D';
import {
  buildCompanionVisual,
  buildProceduralFighterRig,
  CharacterRigHandle,
  CompanionVisualHandle,
} from '../game/characterBuilder';
import { resolveFighterPushbox3D } from '../game/collisionSystem';
import {
  CombatStepContext3D,
  updateFighterCombat3D,
  updateImpactEffects3D,
  updateProjectiles3D,
} from '../game/combatSystem';
import { CHARACTER_ORDER, CHARACTERS, COMPANIONS } from '../game/gameConfig';
import { buildRigFromLoadedModel, getCustomFighterModel } from '../game/modelLoader';
import { updateFighterMovement3D } from '../game/movementSystem';
import { soundEngine } from '../game/soundEngine';
import {
  ArenaId,
  CompanionId,
  FighterCustomization,
  FighterId,
  FighterRuntime,
  GameMode,
  GameSettings,
  GraphicsQuality,
  MatchHudSnapshot,
  ScreenId,
} from '../game/types';
import { MatchSimulation } from '../hooks/useGame';

interface FightingArenaProps {
  screen: ScreenId;
  settings: GameSettings;
  equippedCustomizations: Partial<Record<FighterId, FighterCustomization>>;
  customModelRev: number;
  simRef: React.MutableRefObject<MatchSimulation>;
  consumePlayerInputs: () => {
    p1: ReturnType<() => import('../game/types').InputState>;
    p2: ReturnType<() => import('../game/types').InputState>;
  };
  onHudUpdate: (snap: MatchHudSnapshot) => void;
  onMatchComplete: (params: {
    mode: GameMode;
    winnerSlot: 1 | 2;
    score: number;
    maxCombo: number;
    isPerfect: boolean;
    survivalWave: number;
    tournamentWon: boolean;
    storyChapter?: number;
    timeAttackElapsedSec: number | null;
    timeAttackRemainingSec: number | null;
  }) => void;
}

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCur = new THREE.Vector3(0, 1.05, 0);

function resetFighterForRound(
  f: FighterRuntime,
  slot: 1 | 2,
  keepHealth = false,
  healBonus = 0,
) {
  const charDef = CHARACTERS[f.characterId];
  f.x = slot === 1 ? -2.2 : 2.2;
  f.y = 0;
  f.z = 0;
  f.vx = 0;
  f.vy = 0;
  f.vz = 0;
  f.yaw = slot === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
  f.facing = slot === 1 ? 1 : -1;
  f.maxHealth = charDef.stats.health;
  f.health = keepHealth
    ? Math.min(charDef.stats.health, f.health + healBonus)
    : charDef.stats.health;
  f.stamina = f.maxStamina;
  f.staminaExhaustedTimer = 0;
  f.specialMeter = Math.max(25, f.specialMeter * 0.5);
  f.animState = 'idle';
  f.stateTime = 0;
  f.attackKind = null;
  f.attackHitApplied = false;
  f.attackCooldown = 0;
  f.stunTimer = 0;
  f.knockdownTimer = 0;
  f.hitFlashTimer = 0;
  f.isBlocking = false;
  f.isCrouching = false;
  f.isGrounded = true;
  f.airJumpsLeft = charDef.doubleJump ? 1 : 0;
  f.dodgeTimer = 0;
  f.dodgeCooldown = 0;
  f.invulnTimer = 0;
  f.parryWindowTimer = 0;
  f.counterBuffTimer = 0;
  f.burnTimer = 0;
  f.activeShieldTimer = 0;
  f.speedBoostTimer = 0;
  f.bossPhase2 = false;
  f.comboStep = 0;
  f.comboCount = 0;
  f.landTimer = 0;
  f.lastActionLabel = '';
  f.lastActionTimer = 0;
}

const BLANK_INPUT = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jump: false,
  crouch: false,
  punch: false,
  heavyPunch: false,
  kick: false,
  heavyKick: false,
  special: false,
  block: false,
  dodgeLeft: false,
  dodgeRight: false,
};

export function FightingArena({
  screen,
  settings,
  equippedCustomizations,
  customModelRev,
  simRef,
  consumePlayerInputs,
  onHudUpdate,
  onMatchComplete,
}: FightingArenaProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<ScreenId>(screen);
  const settingsRef = useRef<GameSettings>(settings);
  const customsRef = useRef(equippedCustomizations);
  const customRevRef = useRef<number>(customModelRev);
  const consumeRef = useRef(consumePlayerInputs);
  const onHudRef = useRef(onHudUpdate);
  const onCompleteRef = useRef(onMatchComplete);

  screenRef.current = screen;
  settingsRef.current = settings;
  customsRef.current = equippedCustomizations;
  customRevRef.current = customModelRev;
  consumeRef.current = consumePlayerInputs;
  onHudRef.current = onHudUpdate;
  onCompleteRef.current = onMatchComplete;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createArenaRenderer(
      container,
      isSoftwareGl,
      settingsRef.current.graphicsQuality,
    );
    const arenaWorld = createArenaWorld3D(
      renderer,
      settingsRef.current.selectedArena,
    );

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      140,
    );
    camera.position.set(0, 2.3, 6.8);
    camera.lookAt(0, 1.05, 0);

    let activeArenaId: ArenaId = settingsRef.current.selectedArena;
    let activeQuality: GraphicsQuality = settingsRef.current.graphicsQuality;
    let activeCompanionId: CompanionId = 'none';
    let companionVisual: CompanionVisualHandle | null = null;

    let p1RigKey = '';
    let p2RigKey = '';
    let p1Rig: CharacterRigHandle | null = null;
    let p2Rig: CharacterRigHandle | null = null;

    const ensureFighterRigs = () => {
      const sim = simRef.current;
      const rev = customRevRef.current;
      const customs = customsRef.current;
      const c1 = customs[sim.p1.characterId];
      const c2 = customs[sim.p2.characterId];
      const c1Hash = c1 ? JSON.stringify(c1) : '';
      const c2Hash = c2 ? JSON.stringify(c2) : '';

      const nextP1Key = `${sim.p1.characterId}_${rev}_${c1Hash}`;
      const nextP2Key = `${sim.p2.characterId}_${rev}_${c2Hash}`;

      if (nextP1Key !== p1RigKey) {
        if (p1Rig) {
          arenaWorld.scene.remove(p1Rig.root);
          p1Rig.dispose();
        }
        const custom = getCustomFighterModel('slot-1');
        p1Rig = custom
          ? buildRigFromLoadedModel(custom)
          : buildProceduralFighterRig(sim.p1.characterId as FighterId, c1);
        arenaWorld.scene.add(p1Rig.root);
        p1RigKey = nextP1Key;
      }

      if (nextP2Key !== p2RigKey) {
        if (p2Rig) {
          arenaWorld.scene.remove(p2Rig.root);
          p2Rig.dispose();
        }
        const custom = getCustomFighterModel('slot-2');
        p2Rig = custom
          ? buildRigFromLoadedModel(custom)
          : buildProceduralFighterRig(sim.p2.characterId as FighterId, c2);
        arenaWorld.scene.add(p2Rig.root);
        p2RigKey = nextP2Key;
      }

      const desiredComp = settingsRef.current.selectedCompanion;
      if (desiredComp !== activeCompanionId) {
        if (companionVisual) {
          arenaWorld.scene.remove(companionVisual.group);
          companionVisual.dispose();
          companionVisual = null;
        }
        companionVisual = buildCompanionVisual(desiredComp);
        if (companionVisual) {
          companionVisual.group.position.set(sim.p1.x - 0.8, 0.3, sim.p1.z - 0.5);
          arenaWorld.scene.add(companionVisual.group);
        }
        activeCompanionId = desiredComp;
      }
    };

    ensureFighterRigs();

    if (!isSoftwareGl) {
      renderer.compile(arenaWorld.scene, camera);
    }

    let disposed = false;
    let frameId = 0;
    let contextLost = false;
    let lastTime = performance.now();
    let hudSyncTimer = 0;
    let lastAnnouncement = '';
    let trainingIdleHealTimer = 0;
    const nextEntityRef = { val: 1 };

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      lastTime = performance.now();
    };

    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const stepSimulation = (dt: number, nowSec: number) => {
      const sim = simRef.current;
      const curSettings = settingsRef.current;

      const targetArena =
        sim.active && sim.mode === 'story'
          ? sim.settings.selectedArena
          : curSettings.selectedArena;

      if (targetArena !== activeArenaId) {
        activeArenaId = targetArena;
        arenaWorld.applyArenaTheme(activeArenaId);
      }
      if (curSettings.graphicsQuality !== activeQuality) {
        activeQuality = curSettings.graphicsQuality;
        arenaWorld.applyGraphicsQuality(renderer, activeQuality, isSoftwareGl);
      }

      arenaWorld.syncWeather(curSettings.weatherEffect, dt, curSettings.reduceVfx);

      if (screenRef.current !== 'arena' || !sim.active) {
        sim.p1.characterId = curSettings.selectedP1;
        sim.p2.characterId = curSettings.selectedP2;
        sim.p1.x = -1.6;
        sim.p2.x = 1.6;
        sim.p1.y = 0;
        sim.p2.y = 0;
        sim.p1.z = 0;
        sim.p2.z = 0;
        sim.p1.yaw = Math.PI * 0.5;
        sim.p2.yaw = -Math.PI * 0.5;
        ensureFighterRigs();
        p1Rig?.playAnimation('idle', 0.15);
        p2Rig?.playAnimation('idle', 0.15);
        p1Rig?.update(dt, {
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: sim.p1.yaw,
          isGrounded: true,
          fighterX: sim.p1.x,
          fighterZ: sim.p1.z,
          opponentX: sim.p2.x,
          opponentZ: sim.p2.z,
        });
        p2Rig?.update(dt, {
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: sim.p2.yaw,
          isGrounded: true,
          fighterX: sim.p2.x,
          fighterZ: sim.p2.z,
          opponentX: sim.p1.x,
          opponentZ: sim.p1.z,
        });
        companionVisual?.update(nowSec, sim.p1.x, sim.p1.y, sim.p1.z, sim.p1.yaw, dt);
        arenaWorld.syncDebugVisuals(false);

        _camPosTarget.set(
          Math.sin(nowSec * 0.18) * 1.4,
          2.05,
          6.3 + Math.cos(nowSec * 0.18) * 0.4,
        );
        camera.position.lerp(_camPosTarget, Math.min(1, dt * 4));
        camera.lookAt(0, 1.05, 0);
        return;
      }

      ensureFighterRigs();
      if (sim.paused) return;

      if (sim.hitstopTimer > 0) {
        sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        return;
      }

      let simDt = dt;
      if (sim.slowMoTimer > 0 && !curSettings.reduceVfx) {
        sim.slowMoTimer = Math.max(0, sim.slowMoTimer - dt);
        simDt = dt * 0.36;
      }

      const compDef = COMPANIONS[curSettings.selectedCompanion];
      nextEntityRef.val = sim.nextEntityId;
      const combatCtx: CombatStepContext3D = {
        projectiles: sim.projectiles,
        effects: sim.effects,
        nextEntityId: nextEntityRef.val,
        cameraShake: sim.cameraShake,
        cameraZoomPulse: sim.cameraZoomPulse,
        hitstopTimer: sim.hitstopTimer,
        score: sim.score,
        companionAtkBonusPct: compDef.attackBonusPct,
        companionStaminaRegen: compDef.staminaRegenBonus,
        companionDefBonusPct: compDef.defenceBonusPct,
        onCombatEvent: (ev) => {
          if (ev.attackerSlot === 1 && ev.combo > sim.maxComboAchieved) {
            sim.maxComboAchieved = ev.combo;
          }
          if (ev.attackerSlot === 1 && ev.damage > 0) {
            trainingIdleHealTimer = 0;
            if (sim.mode === 'training') {
              sim.trainingLastHitDamage = ev.damage;
              sim.trainingTotalDamage += ev.damage;
            }
          }
          if (ev.type === 'special' && !curSettings.reduceVfx) {
            sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.24);
          }
        },
      };

      const { p1: p1Input, p2: rawP2Input } = consumeRef.current();
      const effectiveDiff =
        sim.mode === 'story' ? sim.settings.difficulty : curSettings.difficulty;
      const p2Input =
        sim.mode === 'pvp'
          ? rawP2Input
          : computeAiInput(
              sim.p2,
              sim.p1,
              sim.aiBrain,
              effectiveDiff,
              sim.survivalWave,
              simDt,
              sim.mode === 'training' ? sim.trainingDummyMode : undefined,
            );

      const canFight = sim.phase === 'fight';

      if (sim.phase === 'intro') {
        sim.phaseTimer -= simDt;
        if (sim.phaseTimer <= 0.55 && sim.announcement !== 'FIGHT!') {
          sim.announcement = 'FIGHT!';
          sim.subAnnouncement = '';
          soundEngine.playRoundStart();
        }
        if (sim.phaseTimer <= 0) {
          sim.phase = 'fight';
          sim.announcement = '';
          sim.subAnnouncement = '';
        }
      } else if (sim.phase === 'fight') {
        if (sim.mode !== 'training') {
          sim.timerSeconds = Math.max(0, sim.timerSeconds - simDt);
        }
        sim.elapsedMatchSeconds += simDt;

        updateFighterMovement3D(
          sim.p1,
          sim.p2,
          p1Input,
          simDt,
          canFight,
          sim.effects,
          nextEntityRef,
        );
        updateFighterMovement3D(
          sim.p2,
          sim.p1,
          p2Input,
          simDt,
          canFight,
          sim.effects,
          nextEntityRef,
        );
        resolveFighterPushbox3D(sim.p1, sim.p2);

        combatCtx.nextEntityId = nextEntityRef.val;
        updateFighterCombat3D(sim.p1, sim.p2, p1Input, simDt, canFight, combatCtx);
        updateFighterCombat3D(sim.p2, sim.p1, p2Input, simDt, canFight, combatCtx);
        updateProjectiles3D(sim.p1, sim.p2, simDt, combatCtx);

        if (sim.mode === 'training') {
          sim.p1.specialMeter = 100;
          trainingIdleHealTimer += simDt;
          if (sim.p1.health < sim.p1.maxHealth * 0.25) {
            sim.p1.health = sim.p1.maxHealth;
          }
          if (sim.p2.health < sim.p2.maxHealth * 0.25 || trainingIdleHealTimer > 2.2) {
            sim.p2.health = Math.min(sim.p2.maxHealth, sim.p2.health + 45 * simDt);
          }
        } else if (sim.p1.health <= 0 || sim.p2.health <= 0 || sim.timerSeconds <= 0) {
          sim.phase = 'ko';
          sim.phaseTimer = 2.05;
          sim.slowMoTimer = curSettings.reduceVfx ? 0 : 0.65;
          sim.projectiles.length = 0;

          let roundWinner: 1 | 2;
          if (sim.p1.health <= 0 && sim.p2.health > 0) {
            roundWinner = 2;
          } else if (sim.p2.health <= 0 && sim.p1.health > 0) {
            roundWinner = 1;
          } else if (sim.mode === 'time-attack' && sim.timerSeconds <= 0) {
            roundWinner = 2;
          } else {
            roundWinner =
              sim.p1.health / sim.p1.maxHealth >= sim.p2.health / sim.p2.maxHealth
                ? 1
                : 2;
          }

          const isTimedOut =
            sim.timerSeconds <= 0 && sim.p1.health > 0 && sim.p2.health > 0;
          sim.announcement = isTimedOut ? 'TIME OVER' : 'K.O.!';
          sim.subAnnouncement =
            roundWinner === 1
              ? `${sim.p1.name} TAKES THE ROUND`
              : `${sim.p2.name} TAKES THE ROUND`;
          soundEngine.playKO();

          if (roundWinner === 1) {
            sim.p1Wins += 1;
            sim.p1.animState = 'victory';
            sim.p1.stateTime = 0;
            if (sim.p2.health <= 0 && sim.p2.isGrounded) {
              sim.p2.animState = 'defeat';
            }
            if (sim.p1.health === sim.p1.maxHealth) {
              sim.perfectRoundAchieved = true;
              sim.score += 500;
              sim.subAnnouncement = 'PERFECT VICTORY!';
            }
            sim.score += 350;
          } else {
            sim.p2Wins += 1;
            sim.p2.animState = 'victory';
            sim.p2.stateTime = 0;
            if (sim.p1.health <= 0 && sim.p1.isGrounded) {
              sim.p1.animState = 'defeat';
            }
          }
        }
      } else if (sim.phase === 'ko') {
        sim.phaseTimer -= simDt;
        updateFighterMovement3D(
          sim.p1,
          sim.p2,
          BLANK_INPUT,
          simDt,
          false,
          sim.effects,
          nextEntityRef,
        );
        updateFighterMovement3D(
          sim.p2,
          sim.p1,
          BLANK_INPUT,
          simDt,
          false,
          sim.effects,
          nextEntityRef,
        );

        if (sim.phaseTimer <= 0) {
          const neededWins = Math.ceil(sim.maxRounds / 2);

          if (sim.mode === 'survival' && sim.p1.health > 0 && sim.p2.health <= 0) {
            sim.survivalWave += 1;
            const nextChar =
              CHARACTER_ORDER[sim.survivalWave % CHARACTER_ORDER.length];
            sim.p2.characterId = nextChar;
            sim.p2.name = `WAVE ${sim.survivalWave} · ${CHARACTERS[nextChar].name.toUpperCase()}`;
            resetFighterForRound(sim.p1, 1, true, 25);
            resetFighterForRound(sim.p2, 2, false);
            sim.timerSeconds = curSettings.roundDuration;
            sim.phase = 'intro';
            sim.phaseTimer = 1.65;
            sim.announcement = `WAVE ${sim.survivalWave}`;
            sim.subAnnouncement = '+25 HP RESTORED';
            soundEngine.playRoundStart();
          } else if (
            sim.mode === 'tournament' &&
            sim.p1Wins >= neededWins &&
            sim.tournamentStage < 3
          ) {
            sim.tournamentStage += 1;
            sim.round = 1;
            sim.p1Wins = 0;
            sim.p2Wins = 0;
            const stageChar: FighterId =
              sim.tournamentStage === 2 ? 'kurogane-oni' : 'titan-juggernaut';
            sim.p2.characterId = stageChar;
            sim.p2.name =
              sim.tournamentStage === 2 ? 'SEMIFINAL BOSS' : 'GRAND CHAMPION';
            resetFighterForRound(sim.p1, 1, false);
            resetFighterForRound(sim.p2, 2, false);
            sim.timerSeconds = curSettings.roundDuration;
            sim.phase = 'intro';
            sim.phaseTimer = 1.8;
            sim.announcement =
              sim.tournamentStage === 2 ? 'SEMIFINAL' : 'GRAND FINAL';
            sim.subAnnouncement = 'ROUND 1';
            soundEngine.playRoundStart();
          } else if (
            sim.p1Wins >= neededWins ||
            sim.p2Wins >= neededWins ||
            sim.mode === 'survival' ||
            sim.mode === 'time-attack'
          ) {
            const winner: 1 | 2 =
              sim.mode === 'survival'
                ? 2
                : sim.p1Wins >= sim.p2Wins
                  ? 1
                  : 2;
            sim.winnerSlot = winner;
            sim.phase = 'match-over';
            sim.announcement =
              winner === 1 ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS';
            sim.subAnnouncement =
              winner === 1 && sim.mode === 'tournament' && sim.tournamentStage === 3
                ? '3D ARENA CHAMPION!'
                : winner === 1
                  ? `${sim.p1.name} VICTORIOUS`
                  : `${sim.p2.name} VICTORIOUS`;

            if (winner === 1) {
              soundEngine.playVictory();
              if (sim.mode === 'time-attack') {
                sim.score += Math.round(sim.timerSeconds * 45);
              }
            } else {
              soundEngine.playDefeat();
            }

            if (!sim.matchRecorded) {
              sim.matchRecorded = true;
              onCompleteRef.current({
                mode: sim.mode,
                winnerSlot: winner,
                score: sim.score,
                maxCombo: sim.maxComboAchieved,
                isPerfect: sim.perfectRoundAchieved,
                survivalWave: sim.survivalWave,
                tournamentWon:
                  sim.mode === 'tournament' &&
                  winner === 1 &&
                  sim.tournamentStage === 3,
                storyChapter: sim.mode === 'story' ? sim.storyChapter : undefined,
                timeAttackElapsedSec:
                  sim.mode === 'time-attack' ? sim.elapsedMatchSeconds : null,
                timeAttackRemainingSec:
                  sim.mode === 'time-attack' ? sim.timerSeconds : null,
              });
            }
          } else {
            sim.round += 1;
            resetFighterForRound(sim.p1, 1, false);
            resetFighterForRound(sim.p2, 2, false);
            sim.timerSeconds = curSettings.roundDuration;
            sim.phase = 'intro';
            sim.phaseTimer = 1.75;
            sim.announcement = `ROUND ${sim.round}`;
            sim.subAnnouncement = 'READY';
            soundEngine.playRoundStart();
          }
        }
      }

      updateImpactEffects3D(simDt, combatCtx);

      sim.nextEntityId = combatCtx.nextEntityId;
      sim.cameraShake = Math.max(0, combatCtx.cameraShake - dt * 2.6);
      sim.cameraZoomPulse = Math.max(0, combatCtx.cameraZoomPulse - dt * 1.4);
      sim.hitstopTimer = combatCtx.hitstopTimer;
      sim.score = combatCtx.score;

      // Sync 3D Skeletal Rigs + Analytical Foot-Grounding IK & Velocity Stride Matching
      for (const [f, opp, rig, shadow] of [
        [sim.p1, sim.p2, p1Rig, arenaWorld.p1Shadow],
        [sim.p2, sim.p1, p2Rig, arenaWorld.p2Shadow],
      ] as const) {
        if (rig) {
          rig.root.position.set(f.x, f.y, f.z);
          rig.root.rotation.y = f.yaw;
          const isQuick =
            f.animState === 'punch' ||
            f.animState === 'heavyPunch' ||
            f.animState === 'kick' ||
            f.animState === 'heavyKick' ||
            f.animState === 'kneeStrike' ||
            f.animState === 'hit' ||
            f.animState === 'hitHigh' ||
            f.animState === 'hitMid' ||
            f.animState === 'hitLow' ||
            f.animState === 'dodge' ||
            f.animState === 'backwardEscape';
          rig.playAnimation(f.animState, isQuick ? 0.07 : 0.14);
          rig.setHitFlash(f.hitFlashTimer > 0);
          rig.update(simDt, {
            vx: f.vx,
            vy: f.vy,
            vz: f.vz,
            yaw: f.yaw,
            isGrounded: f.isGrounded,
            fighterX: f.x,
            fighterZ: f.z,
            opponentX: opp.x,
            opponentZ: opp.z,
          });
        }
        shadow.position.x = f.x;
        shadow.position.z = f.z;
        const airScale = Math.max(0.45, 1 - f.y * 0.25);
        shadow.scale.setScalar(airScale);
        (shadow.material as THREE.MeshBasicMaterial).opacity = 0.7 * airScale;
      }

      companionVisual?.update(nowSec, sim.p1.x, sim.p1.y, sim.p1.z, sim.p1.yaw, simDt);
      arenaWorld.syncVfx(sim.projectiles, sim.effects);
      arenaWorld.syncDebugVisuals(
        Boolean(curSettings.developerDebugMode),
        sim.p1,
        sim.p2,
        p1Rig?.root,
        p2Rig?.root,
      );

      // Camera Tracking
      const midX = (sim.p1.x + sim.p2.x) * 0.5;
      const midY = (sim.p1.y + sim.p2.y) * 0.5;
      const midZ = (sim.p1.z + sim.p2.z) * 0.5;
      const dist = Math.hypot(sim.p2.x - sim.p1.x, sim.p2.z - sim.p1.z);

      const shakeX =
        sim.cameraShake > 0 ? (Math.random() - 0.5) * sim.cameraShake * 0.28 : 0;
      const shakeY =
        sim.cameraShake > 0 ? (Math.random() - 0.5) * sim.cameraShake * 0.2 : 0;

      if (curSettings.cameraStyle === 'third-person') {
        const dx = sim.p2.x - sim.p1.x;
        const dz = sim.p2.z - sim.p1.z;
        const len = Math.hypot(dx, dz) || 1;
        const backX = -dx / len;
        const backZ = -dz / len;
        const sideX = -backZ;
        const sideZ = backX;
        const zoomPull = Math.max(3.6, dist * 0.65) - sim.cameraZoomPulse * 0.9;
        _camPosTarget.set(
          sim.p1.x + backX * zoomPull + sideX * 2.1 + shakeX,
          2.25 + midY * 0.4 + shakeY,
          sim.p1.z + backZ * zoomPull + sideZ * 2.1,
        );
        _camLookTarget.set(
          midX * 0.75 + sim.p2.x * 0.25,
          1.05 + midY * 0.55,
          midZ,
        );
      } else {
        const zoomDist =
          Math.max(4.9, Math.min(8.6, 4.3 + dist * 0.68)) -
          sim.cameraZoomPulse * 0.95;
        _camPosTarget.set(midX + shakeX, 2.12 + midY * 0.45 + shakeY, midZ + zoomDist);
        _camLookTarget.set(midX, 1.05 + midY * 0.55, midZ);
      }

      const camFollowRate = 8 * (curSettings.cameraSensitivity ?? 1);
      camera.position.lerp(_camPosTarget, Math.min(1, dt * camFollowRate));
      _camLookCur.lerp(_camLookTarget, Math.min(1, dt * (camFollowRate + 2)));
      camera.lookAt(_camLookCur);

      // Throttled HUD Sync
      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.06 || lastAnnouncement !== sim.announcement) {
        hudSyncTimer = 0;
        lastAnnouncement = sim.announcement;
        onHudRef.current({
          phase: sim.phase,
          announcement: sim.announcement,
          subAnnouncement: sim.subAnnouncement,
          round: sim.round,
          maxRounds: sim.maxRounds,
          p1Wins: sim.p1Wins,
          p2Wins: sim.p2Wins,
          timerSeconds: Math.ceil(sim.timerSeconds),
          elapsedMatchSeconds: sim.elapsedMatchSeconds,
          survivalWave: sim.survivalWave,
          tournamentStage: sim.tournamentStage,
          storyChapter: sim.storyChapter,
          score: sim.score,
          p1Health: sim.p1.health,
          p1MaxHealth: sim.p1.maxHealth,
          p1Stamina: Math.round(sim.p1.stamina),
          p1MaxStamina: sim.p1.maxStamina,
          p1Meter: Math.floor(sim.p1.specialMeter),
          p1Combo: sim.p1.comboCount,
          p1Feedback: sim.p1.lastActionLabel,
          p1Blocking: sim.p1.isBlocking,
          p1Burning: sim.p1.burnTimer > 0,
          p2Health: sim.p2.health,
          p2MaxHealth: sim.p2.maxHealth,
          p2Stamina: Math.round(sim.p2.stamina),
          p2MaxStamina: sim.p2.maxStamina,
          p2Meter: Math.floor(sim.p2.specialMeter),
          p2Combo: sim.p2.comboCount,
          p2Feedback: sim.p2.lastActionLabel,
          p2Blocking: sim.p2.isBlocking,
          p2Burning: sim.p2.burnTimer > 0,
          p2BossPhase2: sim.p2.bossPhase2,
          winnerSlot: sim.winnerSlot,
          isPerfectRound: sim.perfectRoundAchieved,
          trainingTotalDamage: sim.trainingTotalDamage,
          trainingLastHitDamage: sim.trainingLastHitDamage,
          trainingDummyMode: sim.trainingDummyMode,
        });
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = (nowMs - lastTime) / 1000;
      lastTime = nowMs;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (!contextLost) {
        stepSimulation(dt, nowMs / 1000);
        renderer.render(arenaWorld.scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (p1Rig) p1Rig.dispose();
      if (p2Rig) p2Rig.dispose();
      if (companionVisual) companionVisual.dispose();
      arenaWorld.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [simRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 h-full w-full overflow-hidden bg-[#05070D]"
    />
  );
}
