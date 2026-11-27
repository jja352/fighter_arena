import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Lock,
  Palette,
  RotateCcw,
  Sparkles,
  Swords,
  TrendingUp,
  Upload,
} from 'lucide-react';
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
import {
  ARENA_ORDER,
  ARENAS,
  CHARACTER_ORDER,
  CHARACTERS,
  COMPANIONS,
} from '../game/gameConfig';
import {
  buildRigFromLoadedModel,
  getCustomFighterModel,
  parse3DModelFile,
  setCustomFighterModel,
} from '../game/modelLoader';
import { soundEngine } from '../game/soundEngine';
import {
  AccessoryType,
  ArenaId,
  CharacterUpgradeLevels,
  CompanionId,
  FighterAnimState,
  FighterCategory,
  FighterCustomization,
  FighterId,
  GameSettings,
  HairVariant,
  ModelInspectionReport,
  SaveDataV2,
  WeaponType,
} from '../game/types';

interface CharacterSelectionProps {
  saveData: SaveDataV2;
  customModelRev: number;
  onCustomModelChange: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUnlockFighter: (id: FighterId) => boolean;
  onUnlockArena: (id: ArenaId) => boolean;
  onEquipCustomization: (id: FighterId, patch: Partial<FighterCustomization>) => void;
  onUpgradeStat: (id: FighterId, stat: keyof CharacterUpgradeLevels) => void;
  onConfirmFight: () => void;
  onBack: () => void;
}

const PREVIEW_ANIMS: { id: FighterAnimState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'punch', label: 'Punch' },
  { id: 'heavyPunch', label: 'Heavy Hook' },
  { id: 'kick', label: 'Kick' },
  { id: 'heavyKick', label: 'Roundhouse' },
  { id: 'kneeStrike', label: 'Knee' },
  { id: 'uppercut', label: 'Uppercut' },
  { id: 'block', label: 'Block' },
  { id: 'dodge', label: 'Dodge' },
  { id: 'special', label: 'Special' },
  { id: 'victory', label: 'Victory' },
];

const CATEGORIES: ('All' | FighterCategory)[] = [
  'All',
  'Tactical Soldier',
  'Female Warrior',
  'Martial Artist',
  'Assassin',
  'Ninja',
  'Elemental',
  'Fantasy Boss',
  'Heavy Boss',
];

const HAIR_OPTIONS: { id: HairVariant; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'dreads', label: 'Dreads' },
  { id: 'hooded', label: 'Hooded' },
  { id: 'crowned', label: 'Crowned' },
];

const ACCESSORY_OPTIONS: { id: AccessoryType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'headband', label: 'Headband' },
  { id: 'visor', label: 'Visor' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'oni-horns', label: 'Oni Horns' },
  { id: 'cyber-halo', label: 'Cyber Halo' },
];

const WEAPON_OPTIONS: { id: WeaponType; label: string }[] = [
  { id: 'none', label: 'Unarmed' },
  { id: 'baton', label: 'Baton' },
  { id: 'katana', label: 'Katana' },
  { id: 'daggers', label: 'Daggers' },
  { id: 'staff', label: 'Staff' },
  { id: 'gauntlets', label: 'Gauntlets' },
  { id: 'odachi', label: 'Odachi' },
];

const TRIM_SWATCHES = ['#F59E0B', '#38BDF8', '#F43F5E', '#10B981', '#A855F7', '#FDE047'];

export function CharacterSelection({
  saveData,
  customModelRev,
  onCustomModelChange,
  onUpdateSettings,
  onUnlockFighter,
  onUnlockArena,
  onEquipCustomization,
  onUpgradeStat,
  onConfirmFight,
  onBack,
}: CharacterSelectionProps) {
  const { settings } = saveData;
  const [activeSlot, setActiveSlot] = useState<1 | 2>(1);
  const [panelTab, setPanelTab] = useState<'roster' | 'customize' | 'upgrades' | 'arenas'>('roster');
  const [categoryFilter, setCategoryFilter] = useState<'All' | FighterCategory>('All');
  const [p1Anim, setP1Anim] = useState<FighterAnimState>('idle');
  const [p2Anim, setP2Anim] = useState<FighterAnimState>('idle');
  const [importReport, setImportReport] =
    useState<ModelInspectionReport | null>(null);
  const [importError, setImportError] = useState<string>('');
  const [importing, setImporting] = useState(false);

  const stageMountRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stateRef = useRef({
    p1Id: settings.selectedP1,
    p2Id: settings.selectedP2,
    p1Anim,
    p2Anim,
    arenaId: settings.selectedArena,
    companionId: settings.selectedCompanion,
    customs: saveData.equippedCustomizations,
    customModelRev,
  });
  stateRef.current = {
    p1Id: settings.selectedP1,
    p2Id: settings.selectedP2,
    p1Anim,
    p2Anim,
    arenaId: settings.selectedArena,
    companionId: settings.selectedCompanion,
    customs: saveData.equippedCustomizations,
    customModelRev,
  };

  useEffect(() => {
    const container = stageMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createArenaRenderer(container, isSoftwareGl, settings.graphicsQuality);
    const world = createArenaWorld3D(renderer, stateRef.current.arenaId);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      100,
    );
    camera.position.set(0, 1.8, 4.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.minDistance = 2.8;
    controls.maxDistance = 8.2;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    let activeArena: ArenaId = stateRef.current.arenaId;
    let p1Key = '';
    let p2Key = '';
    let compKey: CompanionId = 'none';
    let p1Rig: CharacterRigHandle | null = null;
    let p2Rig: CharacterRigHandle | null = null;
    let compVis: CompanionVisualHandle | null = null;

    const syncRigs = () => {
      const st = stateRef.current;
      if (st.arenaId !== activeArena) {
        activeArena = st.arenaId;
        world.applyArenaTheme(activeArena);
      }

      const c1 = st.customs[st.p1Id];
      const nextP1 = `${st.p1Id}_${st.customModelRev}_${c1 ? JSON.stringify(c1) : ''}`;
      if (nextP1 !== p1Key) {
        if (p1Rig) {
          world.scene.remove(p1Rig.root);
          p1Rig.dispose();
        }
        const custom1 = getCustomFighterModel('slot-1');
        p1Rig = custom1
          ? buildRigFromLoadedModel(custom1)
          : buildProceduralFighterRig(st.p1Id, c1);
        p1Rig.root.position.set(-1.15, 0, 0);
        p1Rig.root.rotation.y = Math.PI * 0.34;
        world.scene.add(p1Rig.root);
        world.p1Shadow.position.set(-1.15, 0.015, 0);
        p1Key = nextP1;
      }

      const c2 = st.customs[st.p2Id];
      const nextP2 = `${st.p2Id}_${st.customModelRev}_${c2 ? JSON.stringify(c2) : ''}`;
      if (nextP2 !== p2Key) {
        if (p2Rig) {
          world.scene.remove(p2Rig.root);
          p2Rig.dispose();
        }
        const custom2 = getCustomFighterModel('slot-2');
        p2Rig = custom2
          ? buildRigFromLoadedModel(custom2)
          : buildProceduralFighterRig(st.p2Id, c2);
        p2Rig.root.position.set(1.15, 0, 0);
        p2Rig.root.rotation.y = -Math.PI * 0.34;
        world.scene.add(p2Rig.root);
        world.p2Shadow.position.set(1.15, 0.015, 0);
        p2Key = nextP2;
      }

      if (st.companionId !== compKey) {
        if (compVis) {
          world.scene.remove(compVis.group);
          compVis.dispose();
          compVis = null;
        }
        compVis = buildCompanionVisual(st.companionId);
        if (compVis) {
          compVis.group.position.set(-1.9, 0.3, -0.4);
          world.scene.add(compVis.group);
        }
        compKey = st.companionId;
      }
    };

    syncRigs();

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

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
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      syncRigs();
      p1Rig?.playAnimation(stateRef.current.p1Anim, 0.12);
      p2Rig?.playAnimation(stateRef.current.p2Anim, 0.12);
      p1Rig?.update(dt, {
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: Math.PI * 0.34,
        isGrounded: true,
        fighterX: -1.15,
        fighterZ: 0,
        opponentX: 1.15,
        opponentZ: 0,
      });
      p2Rig?.update(dt, {
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: -Math.PI * 0.34,
        isGrounded: true,
        fighterX: 1.15,
        fighterZ: 0,
        opponentX: -1.15,
        opponentZ: 0,
      });
      compVis?.update(now / 1000, -1.15, 0, 0, Math.PI * 0.34, dt);
      controls.update();
      renderer.render(world.scene, camera);

      if (isSoftwareGl) {
        afterDraw(loop);
      } else {
        frameId = window.requestAnimationFrame(loop);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(loop, 16);
    } else {
      frameId = window.requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      if (p1Rig) p1Rig.dispose();
      if (p2Rig) p2Rig.dispose();
      if (compVis) compVis.dispose();
      world.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [settings.graphicsQuality]);

  const currentCharId =
    activeSlot === 1 ? settings.selectedP1 : settings.selectedP2;
  const charDef = CHARACTERS[currentCharId];
  const currentCustom = saveData.equippedCustomizations[currentCharId] ?? {};
  const currentUpgrades: CharacterUpgradeLevels = saveData.characterUpgrades[
    currentCharId
  ] ?? { attack: 0, defence: 0, speed: 0 };

  const slotKey = activeSlot === 1 ? 'slot-1' : 'slot-2';
  const hasCustomModel = Boolean(getCustomFighterModel(slotKey));

  const filteredRoster = CHARACTER_ORDER.filter(
    (id) => categoryFilter === 'All' || CHARACTERS[id].category === categoryFilter,
  );

  const selectCharacter = (id: FighterId) => {
    const unlocked =
      activeSlot === 2 || saveData.unlockedFighters.includes(id);
    if (!unlocked) return;
    soundEngine.playUiClick();
    if (activeSlot === 1) {
      onUpdateSettings({ selectedP1: id });
    } else {
      onUpdateSettings({ selectedP2: id });
    }
  };

  const triggerPreview = (anim: FighterAnimState) => {
    soundEngine.playUiClick();
    if (activeSlot === 1) setP1Anim(anim);
    else setP2Anim(anim);
  };

  const handleImportModel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setImportError('');
    try {
      const asset = await parse3DModelFile(file);
      setImportReport(asset.report);
      if (asset.report.isRigged) {
        setCustomFighterModel(slotKey, asset);
        onCustomModelChange();
      }
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Failed to parse .GLB / .GLTF / .FBX file. Verify model export.',
      );
    } finally {
      setImporting(false);
    }
  };

  const statRows = [
    {
      label: 'Health',
      value: Math.round((charDef.stats.health / 145) * 100),
      raw: charDef.stats.health,
      color: 'bg-emerald-400',
    },
    {
      label: 'Attack',
      value: Math.min(100, charDef.stats.attack + currentUpgrades.attack * 2),
      raw: charDef.stats.attack + currentUpgrades.attack * 2,
      color: 'bg-orange-400',
    },
    {
      label: 'Defence',
      value: Math.min(100, charDef.stats.defence + currentUpgrades.defence * 2),
      raw: charDef.stats.defence + currentUpgrades.defence * 2,
      color: 'bg-cyan-400',
    },
    {
      label: 'Speed',
      value: Math.min(100, charDef.stats.speed + currentUpgrades.speed * 2),
      raw: charDef.stats.speed + currentUpgrades.speed * 2,
      color: 'bg-amber-400',
    },
  ];

  return (
    <div className="relative z-10 flex h-full w-full flex-col bg-[#05070D] text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            onBack();
          }}
          className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
        >
          <ArrowLeft size={15} />
          <span>Menu</span>
        </button>

        <h1 className="font-display text-base sm:text-xl font-bold tracking-wider text-white whitespace-nowrap">
          3D FIGHTER HANGAR
        </h1>

        <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins size={14} /> {saveData.coins}
          </span>
          <span className="font-mono-num text-cyan-300 hidden sm:inline">
            {saveData.xp} XP
          </span>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1.1fr_1fr]">
        {/* Interactive 3D Orbit Stage */}
        <div className="relative min-h-[300px] border-b border-white/10 bg-[#070B16] lg:border-b-0 lg:border-r">
          <div ref={stageMountRef} className="h-full w-full" />

          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-between px-4 text-xs">
            <div className="rounded border border-cyan-400/40 bg-[#05070D]/90 px-2.5 py-1 font-display font-bold text-cyan-300">
              P1: {CHARACTERS[settings.selectedP1].name}
            </div>
            <div className="rounded border border-red-400/40 bg-[#05070D]/90 px-2.5 py-1 font-display font-bold text-red-300">
              P2: {CHARACTERS[settings.selectedP2].name}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1.5 px-4">
            <div className="text-[11px] text-slate-300 bg-[#05070D]/85 px-2.5 py-0.5 rounded">
              Drag 3D viewport to orbit 360° · Test Skeletal Martial Animations
            </div>
            <div className="flex flex-wrap justify-center gap-1 rounded-lg border border-white/10 bg-[#05070D]/90 p-1.5">
              {PREVIEW_ANIMS.map((anim) => {
                const current = activeSlot === 1 ? p1Anim : p2Anim;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => triggerPreview(anim.id)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      current === anim.id
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hangar Tabs & Controls */}
        <div className="arena-scroll flex flex-col gap-3.5 overflow-y-auto p-4 sm:p-5">
          {/* P1 / P2 Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#0B1120] p-1">
            <button
              type="button"
              onClick={() => setActiveSlot(1)}
              className={`h-9 rounded-md font-display text-xs sm:text-sm font-bold tracking-wide transition-colors ${
                activeSlot === 1
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              P1: {CHARACTERS[settings.selectedP1].name}
            </button>
            <button
              type="button"
              onClick={() => setActiveSlot(2)}
              className={`h-9 rounded-md font-display text-xs sm:text-sm font-bold tracking-wide transition-colors ${
                activeSlot === 2
                  ? 'bg-red-500 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              P2: {CHARACTERS[settings.selectedP2].name}
            </button>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-white/10 bg-[#0B1120] p-1 text-xs">
            {(
              [
                { id: 'roster', label: 'Roster (10)' },
                { id: 'customize', label: 'Customize' },
                { id: 'upgrades', label: 'Upgrades' },
                { id: 'arenas', label: 'Arenas (8)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setPanelTab(t.id);
                }}
                className={`h-8 rounded font-semibold whitespace-nowrap ${
                  panelTab === t.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {panelTab === 'roster' && (
            <>
              {/* Category Filter */}
              <div className="flex flex-wrap gap-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded border px-2 py-1 text-[10px] font-semibold whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200'
                        : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filteredRoster.map((id) => {
                  const c = CHARACTERS[id];
                  const isSelected = currentCharId === id;
                  const unlocked =
                    activeSlot === 2 || saveData.unlockedFighters.includes(id);

                  return (
                    <div
                      key={id}
                      className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-amber-400 bg-amber-950/30'
                          : unlocked
                            ? 'border-white/10 bg-[#0B1120] hover:border-white/25'
                            : 'border-white/5 bg-slate-950/75'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => selectCharacter(id)}
                        className="flex flex-col items-start text-left w-full"
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: c.accentColor }}
                          />
                          <div className="flex items-center gap-1">
                            {c.isBoss && <Crown size={12} className="text-orange-400" />}
                            {isSelected && <Check size={14} className="text-amber-400" />}
                            {!unlocked && <Lock size={12} className="text-slate-400" />}
                          </div>
                        </div>
                        <span className="mt-1.5 font-display text-xs sm:text-sm font-bold text-white truncate w-full">
                          {c.name}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate w-full">
                          {c.category}
                        </span>
                      </button>

                      {!unlocked && (
                        <button
                          type="button"
                          disabled={saveData.coins < c.unlockCostCoins}
                          onClick={() => {
                            soundEngine.playUiClick();
                            onUnlockFighter(id);
                          }}
                          className={`mt-2 flex h-7 w-full items-center justify-center gap-1 rounded text-[11px] font-bold ${
                            saveData.coins >= c.unlockCostCoins
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Coins size={11} />
                          <span>{c.unlockCostCoins}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Fighter Bio & Stats */}
              <div className="rounded-lg border border-white/10 bg-[#0B1120] p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-white">
                    {charDef.name} · <span className="text-xs text-slate-400">{charDef.title}</span>
                  </h2>
                  <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                    {charDef.stats.specialName}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {charDef.description}
                </p>
                <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
                  <div className="text-emerald-300">+ {charDef.strengths}</div>
                  <div className="text-red-300">- {charDef.weakness}</div>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {statRows.map((s) => (
                    <div key={s.label} className="flex items-center gap-3">
                      <span className="w-14 text-xs text-slate-400">{s.label}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900">
                        <div className={`h-full ${s.color}`} style={{ width: `${s.value}%` }} />
                      </div>
                      <span className="font-mono-num w-8 text-right text-xs font-bold text-slate-200">
                        {s.raw}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom .GLB / .GLTF / .FBX Importer */}
              <div className="rounded-lg border border-cyan-400/25 bg-[#08101E] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold tracking-wider text-cyan-300">
                      CUSTOM 3D MODEL (.GLB / .GLTF / .FBX) · P{activeSlot}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Load any rigged humanoid .GLB, .GLTF, or .FBX character into the 3D arena.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".glb,.gltf,.fbx"
                      onChange={handleImportModel}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-8 items-center gap-1.5 rounded-md border border-cyan-400/40 bg-cyan-950/70 px-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900 whitespace-nowrap"
                    >
                      <Upload size={13} />
                      <span>{importing ? 'Inspecting...' : 'Import 3D Model'}</span>
                    </button>
                    {hasCustomModel && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomFighterModel(slotKey, null);
                          setImportReport(null);
                          onCustomModelChange();
                        }}
                        className="flex h-8 items-center gap-1 rounded-md border border-white/15 bg-slate-900 px-2 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <RotateCcw size={12} />
                        <span>Default</span>
                      </button>
                    )}
                  </div>
                </div>

                {importError && <div className="mt-2 text-xs text-red-400">{importError}</div>}

                {importReport && (
                  <div className="mt-2.5 rounded border border-white/10 bg-slate-950/80 p-2.5 text-[11px]">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      {importReport.isRigged ? (
                        <CheckCircle2 size={14} className="text-emerald-400" />
                      ) : (
                        <AlertTriangle size={14} className="text-amber-400" />
                      )}
                      <span>
                        {importReport.fileName} ({importReport.format.toUpperCase()}) · {importReport.boneCount} bones ·{' '}
                        {importReport.skinnedMeshCount} skinned · {importReport.animationCount} clips
                      </span>
                    </div>
                    {importReport.warnings.map((note, idx) => (
                      <div key={idx} className="mt-1 text-slate-300">
                        • {note}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {panelTab === 'customize' && (
            <div className="space-y-4 rounded-lg border border-white/10 bg-[#0B1120] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-300">
                  <Palette size={15} />
                  <span>CUSTOMIZE {charDef.name.toUpperCase()}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onEquipCustomization(currentCharId, {
                      outfitColorOverride: undefined,
                      accentColorOverride: undefined,
                      hairVariant: 'default',
                      hairColorOverride: undefined,
                      weaponOverride: undefined,
                      accessory: 'none',
                    })
                  }
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Reset Look
                </button>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-slate-400">HAIRSTYLE</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HAIR_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() =>
                        onEquipCustomization(currentCharId, { hairVariant: h.id })
                      }
                      className={`h-8 rounded border text-xs font-medium ${
                        (currentCustom.hairVariant ?? 'default') === h.id
                          ? 'border-amber-400 bg-amber-950/40 text-amber-200'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-slate-400">ACCESSORY</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ACCESSORY_OPTIONS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() =>
                        onEquipCustomization(currentCharId, { accessory: acc.id })
                      }
                      className={`h-8 rounded border text-xs font-medium ${
                        (currentCustom.accessory ?? 'none') === acc.id
                          ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-slate-400">WEAPON LOADOUT</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {WEAPON_OPTIONS.map((w) => {
                    const active = (currentCustom.weaponOverride ?? charDef.weaponType) === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          onEquipCustomization(currentCharId, { weaponOverride: w.id })
                        }
                        className={`h-8 rounded border text-xs font-medium ${
                          active
                            ? 'border-orange-400 bg-orange-950/40 text-orange-200'
                            : 'border-white/10 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-slate-400">ACCENT / GLOW COLOR</div>
                <div className="flex gap-2">
                  {TRIM_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        onEquipCustomization(currentCharId, { accentColorOverride: hex })
                      }
                      className={`h-8 w-8 rounded-md border-2 ${
                        currentCustom.accentColorOverride === hex
                          ? 'border-white scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs text-slate-400">
                  <Sparkles size={13} className="text-cyan-400" />
                  <span>3D COMPANION PET (P1)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(COMPANIONS) as CompanionId[]).map((cid) => {
                    const comp = COMPANIONS[cid];
                    const unlocked = saveData.unlockedCompanions.includes(cid);
                    const active = settings.selectedCompanion === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onUpdateSettings({ selectedCompanion: cid });
                        }}
                        className={`rounded-lg border p-2 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-950/35'
                            : unlocked
                              ? 'border-white/10 bg-slate-900 hover:border-white/25'
                              : 'border-white/5 bg-slate-950 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-white">
                          <span>{comp.name}</span>
                          {!unlocked && <Lock size={11} />}
                        </div>
                        <div className="text-[10px] text-cyan-300">{comp.perkLabel}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {panelTab === 'upgrades' && (
            <div className="space-y-3 rounded-lg border border-white/10 bg-[#0B1120] p-4">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-emerald-300">
                <TrendingUp size={15} />
                <span>TRAINING UPGRADES · {charDef.name.toUpperCase()}</span>
              </div>
              <p className="text-xs text-slate-400">
                Invest earned Arena Coins into balanced +2% per-tier mastery upgrades (Max Lv.5).
              </p>

              {(['attack', 'defence', 'speed'] as const).map((stat) => {
                const lvl = currentUpgrades[stat];
                const cost = 120 + lvl * 90;
                const maxed = lvl >= 5;
                return (
                  <div
                    key={stat}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/80 p-3"
                  >
                    <div>
                      <div className="font-display text-sm font-bold capitalize text-white">
                        {stat} Mastery (Lv.{lvl}/5)
                      </div>
                      <div className="text-xs text-emerald-300">
                        Current Bonus: +{lvl * 2}%
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || saveData.coins < cost}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onUpgradeStat(currentCharId, stat);
                      }}
                      className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-bold whitespace-nowrap ${
                        maxed
                          ? 'bg-emerald-950 text-emerald-300'
                          : saveData.coins >= cost
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? (
                        <span>MAXED</span>
                      ) : (
                        <>
                          <Coins size={12} />
                          <span>Upgrade ({cost})</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {panelTab === 'arenas' && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2">
              {ARENA_ORDER.map((aId) => {
                const arena = ARENAS[aId];
                const unlocked =
                  saveData.unlockedArenas.includes(aId) || saveData.xp >= arena.unlockXp;
                const active = settings.selectedArena === aId;
                return (
                  <div
                    key={aId}
                    className={`flex flex-col justify-between rounded-lg border p-3 text-left text-xs ${
                      active
                        ? 'border-amber-400 bg-amber-950/25'
                        : unlocked
                          ? 'border-white/10 bg-[#0B1120]'
                          : 'border-white/5 bg-slate-950/75'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onUpdateSettings({ selectedArena: aId });
                      }}
                      className="text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="h-3 w-3 rounded-sm"
                          style={{ backgroundColor: arena.trimColor }}
                        />
                        {!unlocked && <Lock size={12} className="text-slate-400" />}
                        {active && <Check size={14} className="text-amber-400" />}
                      </div>
                      <div className="mt-1.5 font-display text-sm font-bold text-white">
                        {arena.name}
                      </div>
                      <div className="text-[11px] text-slate-400">{arena.subtitle}</div>
                    </button>

                    {!unlocked && (
                      <button
                        type="button"
                        disabled={saveData.coins < arena.unlockCoins}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onUnlockArena(aId);
                        }}
                        className={`mt-2 flex h-7 w-full items-center justify-center gap-1 rounded text-[11px] font-bold ${
                          saveData.coins >= arena.unlockCoins
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        <Coins size={11} />
                        <span>Unlock {arena.unlockCoins} (or {arena.unlockXp} XP)</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onConfirmFight();
            }}
            className="mt-auto flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 font-display text-base font-bold tracking-wider text-slate-950 hover:brightness-110"
          >
            <Swords size={18} />
            <span>ENTER 3D ARENA</span>
          </button>
        </div>
      </div>
    </div>
  );
}
