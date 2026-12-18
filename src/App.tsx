import { useCallback, useEffect, useRef, useState } from 'react';
import { CalgaryMapModal } from './components/CalgaryMapModal';
import { GarageModal } from './components/GarageModal';
import { Hud } from './components/Hud';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { DEFAULT_SAVE } from './game/catalog';
import { ChinookGameEngine } from './game/engine';
import {
  GameMode,
  GarageTab,
  HudSnapshot,
  LuaMarketItem,
  MapId,
  ModalType,
  OnFootWeaponId,
  SaveData,
  UpgradeKey,
  VehicleId,
  WeaponId,
} from './game/types';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChinookGameEngine | null>(null);

  const [mode, setMode] = useState<GameMode>('title');
  const [modal, setModal] = useState<ModalType>('none');
  const [garageTab, setGarageTab] = useState<GarageTab>('vehicles');
  const [save, setSave] = useState<SaveData>(DEFAULT_SAVE);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const modalRef = useRef<ModalType>('none');
  modalRef.current = modal;

  // Listen for Google Maps Platform Demo Key quota exhaustion events
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Mount Three.js WebGL engine once in an isolated ref container
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new ChinookGameEngine(host, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onSaveUpdate: (nextSave) => {
        setSave(nextSave);
      },
      onRequestModal: (requested) => {
        setModal((prev) => {
          const next = prev === requested ? 'none' : requested;
          engine.setPaused(next !== 'none');
          return next;
        });
      },
      onModeChange: (nextMode) => {
        setMode(nextMode);
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
    setMode('playing');
    setModal('none');
  }, []);

  const openGarage = useCallback((tab: GarageTab) => {
    setGarageTab(tab);
    setModal('garage');
    engineRef.current?.setPaused(true);
  }, []);

  const openMap = useCallback(() => {
    setModal('map');
    engineRef.current?.setPaused(true);
  }, []);

  const openPause = useCallback(() => {
    setModal('pause');
    engineRef.current?.setPaused(true);
  }, []);

  const closeModal = useCallback(() => {
    setModal('none');
    engineRef.current?.setPaused(false);
  }, []);

  const handleSelectOrBuyVehicle = useCallback((id: VehicleId) => {
    engineRef.current?.selectOrBuyVehicle(id);
  }, []);

  const handleSetPaint = useCallback((hex: string) => {
    engineRef.current?.setVehiclePaint(hex);
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    engineRef.current?.buyUpgrade(key);
  }, []);

  const handleSelectOrBuyWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectOrBuyWeapon(id);
  }, []);

  const handleSelectOrBuyOnFootWeapon = useCallback((id: OnFootWeaponId) => {
    engineRef.current?.selectOrBuyOnFootWeapon(id);
  }, []);

  const handleBuyTeflonArmour = useCallback(() => {
    engineRef.current?.buyTeflonArmour();
  }, []);

  const handleToggleOnFoot = useCallback(() => {
    engineRef.current?.toggleExitEnterVehicle();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleReloadWeapon = useCallback(() => {
    engineRef.current?.reloadOnFootWeapon();
  }, []);

  const handleRepairVehicle = useCallback(() => {
    engineRef.current?.repairVehicle();
  }, []);

  const handleStartJob = useCallback((jobId: string) => {
    engineRef.current?.startJob(jobId);
  }, []);

  const handleStartOp = useCallback((opId: string) => {
    engineRef.current?.startOp(opId);
  }, []);

  const handleSwitchMap = useCallback((mapId: MapId) => {
    engineRef.current?.switchMap(mapId);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleCancelMission = useCallback(() => {
    engineRef.current?.cancelMission();
  }, []);

  const handleResetSave = useCallback(() => {
    engineRef.current?.resetProgress();
  }, []);

  const handleBuyLuaItem = useCallback((item: LuaMarketItem, buyPrice: number) => {
    engineRef.current?.buyLuaMarketItem(item, buyPrice);
  }, []);

  const handleSellLuaItem = useCallback((item: LuaMarketItem, sellPrice: number) => {
    engineRef.current?.sellLuaMarketItem(item, sellPrice);
  }, []);

  const handleUseLuaItem = useCallback((item: LuaMarketItem) => {
    engineRef.current?.useLuaMarketItem(item);
  }, []);

  const handleSaveLuaScript = useCallback((script: string | null) => {
    engineRef.current?.saveLuaScriptOverride(script);
  }, []);

  const handleSaveCustomContentLua = useCallback((script: string | null) => {
    engineRef.current?.saveCustomContentLuaOverride(script);
  }, []);

  const mapGeo = engineRef.current?.getMapRoadsAndRiver();

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#11171c]">
      {/* Google Maps Platform Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen over Live 3D Bow Valley Foothills Orbit */}
      {mode === 'title' && <TitleScreen save={save} onStart={handleStart} />}

      {/* Active Playing Perimeter HUD */}
      {mode === 'playing' && hud && mapGeo && (
        <Hud
          hud={hud}
          roads2D={mapGeo.roads2D}
          riverBands={mapGeo.riverBands}
          onOpenGarage={openGarage}
          onOpenMap={openMap}
          onOpenPause={openPause}
          onToggleMute={handleToggleMute}
          onCancelMission={handleCancelMission}
          onToggleOnFoot={handleToggleOnFoot}
          onToggleCamera={handleToggleCamera}
          onReloadWeapon={handleReloadWeapon}
        />
      )}

      {/* Alpine Garage, Armory, Upgrades, Jobs, Ops & Vast Lua Marketplace */}
      {mode === 'playing' && modal === 'garage' && (
        <GarageModal
          save={save}
          activeTab={garageTab}
          onTabChange={setGarageTab}
          onClose={closeModal}
          onSelectOrBuyVehicle={handleSelectOrBuyVehicle}
          onSetPaint={handleSetPaint}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuyWeapon={handleSelectOrBuyWeapon}
          onSelectOrBuyOnFootWeapon={handleSelectOrBuyOnFootWeapon}
          onBuyTeflonArmour={handleBuyTeflonArmour}
          onRepairVehicle={handleRepairVehicle}
          onStartJob={handleStartJob}
          onStartOp={handleStartOp}
          onBuyLuaItem={handleBuyLuaItem}
          onSellLuaItem={handleSellLuaItem}
          onUseLuaItem={handleUseLuaItem}
          onSaveLuaScript={handleSaveLuaScript}
          onSaveCustomContentLua={handleSaveCustomContentLua}
        />
      )}

      {/* 6-Sector World Maps, Google Satellite Survey & Fast Travel */}
      {mode === 'playing' && modal === 'map' && hud && mapGeo && (
        <CalgaryMapModal
          hud={hud}
          roads2D={mapGeo.roads2D}
          riverBands={mapGeo.riverBands}
          landmarks={mapGeo.landmarks}
          onSwitchMap={handleSwitchMap}
          onClose={closeModal}
        />
      )}

      {/* Pause Overlay */}
      {mode === 'playing' && modal === 'pause' && (
        <PauseModal save={save} onResume={closeModal} onResetSave={handleResetSave} />
      )}
    </div>
  );
}
