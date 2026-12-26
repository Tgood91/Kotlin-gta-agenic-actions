import { useCallback, useEffect, useRef, useState } from 'react';
import { CalgaryMapModal } from './components/CalgaryMapModal';
import { ControlsGuide } from './components/ControlsGuide';
import { GarageModal } from './components/GarageModal';
import { Hud } from './components/Hud';
import { MobileControls } from './components/MobileControls';
import { MobileHud } from './components/MobileHud';
import { PauseModal } from './components/PauseModal';
import { PhotoModeOverlay } from './components/PhotoModeOverlay';
import { TitleScreen } from './components/TitleScreen';
import { VendorModal } from './components/VendorModal';
import { DEFAULT_SAVE } from './game/catalog';
import { ChinookGameEngine } from './game/engine';
import {
  GitHubSyncReport,
  loadCachedGitHubSync,
  syncUpstreamGitHub,
} from './game/githubSync';
import { CityJobId, FoodItem, StreetGood } from './game/cityJobs';
import { DEFAULT_PHOTO_SETTINGS, getPhotoFilterPreset } from './game/photoPostFx';
import {
  AftermarketPartId,
  GameMode,
  GarageTab,
  HudSnapshot,
  LuaMarketItem,
  MapId,
  ModalType,
  OnFootWeaponId,
  PhotoSettings,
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
  const [photoSettings, setPhotoSettings] = useState<PhotoSettings>(DEFAULT_PHOTO_SETTINGS);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [gitSync, setGitSync] = useState<GitHubSyncReport>(() => loadCachedGitHubSync());
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    return coarse || mobileUa || window.innerWidth <= 900;
  });

  const modalRef = useRef<ModalType>('none');
  modalRef.current = modal;
  const photoSettingsRef = useRef<PhotoSettings>(DEFAULT_PHOTO_SETTINGS);
  photoSettingsRef.current = photoSettings;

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
          if (prev === 'photo' && next !== 'photo') {
            engine.exitPhotoMode();
          }
          if (next === 'photo') {
            engine.enterPhotoMode(photoSettingsRef.current);
          } else {
            engine.setPaused(next !== 'none');
          }
          return next;
        });
      },
      onModeChange: (nextMode) => {
        setMode(nextMode);
      },
    });

    engineRef.current = engine;
    // For automated play tests; not in the built game
    if (import.meta.env.DEV) (window as unknown as { game: ChinookGameEngine }).game = engine;
    setIsSoftwareGl(engine.isSoftwareRenderer());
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

  const openVendor = useCallback(() => {
    setModal('vendor');
    engineRef.current?.setPaused(true);
  }, []);

  const handleBuyFood = useCallback((item: FoodItem) => {
    engineRef.current?.buyFood(item);
  }, []);

  const handleTradeStreetGood = useCallback((vendorId: string, good: StreetGood, buying: boolean) => {
    engineRef.current?.tradeStreetGood(vendorId, good, buying);
  }, []);

  const handleBuyDraco = useCallback((vendorId: string) => {
    engineRef.current?.buyUndergroundDraco(vendorId);
  }, []);

  const handleStartCityJob = useCallback(
    (id: CityJobId, vendorId: string) => {
      engineRef.current?.startCityJob(id, vendorId);
    },
    [],
  );

  const openPause = useCallback(() => {
    setModal('pause');
    engineRef.current?.setPaused(true);
  }, []);

  const openControls = useCallback(() => {
    setModal('controls');
    engineRef.current?.setPaused(true);
  }, []);

  const openPhoto = useCallback(() => {
    setModal('photo');
    engineRef.current?.enterPhotoMode(photoSettingsRef.current);
  }, []);

  const closePhoto = useCallback(() => {
    engineRef.current?.exitPhotoMode();
    setModal('none');
  }, []);

  const handlePhotoSettingsChange = useCallback((next: PhotoSettings) => {
    setPhotoSettings(next);
    engineRef.current?.updatePhotoSettings(next);
  }, []);

  const handleAutoFocus = useCallback(() => {
    const dist = engineRef.current?.autoFocusPhotoCamera();
    if (typeof dist === 'number') {
      setPhotoSettings((prev) => {
        const next = { ...prev, focusDistance: dist };
        engineRef.current?.updatePhotoSettings(next);
        return next;
      });
    }
  }, []);

  const handleResetPhotoCamera = useCallback(() => {
    engineRef.current?.resetPhotoCamera(false);
  }, []);

  const handlePhotoZoom = useCallback((delta: number) => {
    engineRef.current?.adjustPhotoZoom(delta);
  }, []);

  const handleCapturePhoto = useCallback(() => {
    return engineRef.current?.capturePhotoScreenshot() ?? '';
  }, []);

  const closeModal = useCallback(() => {
    if (modalRef.current === 'photo') {
      engineRef.current?.exitPhotoMode();
    }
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

  const handleBuyAftermarketPart = useCallback((id: AftermarketPartId) => {
    engineRef.current?.buyAftermarketPart(id);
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

  const handleCycleWeapon = useCallback(() => {
    engineRef.current?.cycleOnFootWeapon();
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    setTouchControlsEnabled((prev) => !prev);
  }, []);

  const handleVirtualDriveInput = useCallback(
    (partial: { throttle?: number; steer?: number; handbrake?: boolean; boost?: boolean }) => {
      engineRef.current?.setVirtualDriveInput(partial);
    },
    [],
  );

  const handleVirtualMoveVector = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualMoveVector(x, y);
  }, []);

  const handleVirtualLook = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualLook(x, y);
  }, []);

  const handleVirtualFire = useCallback((active: boolean) => {
    engineRef.current?.setVirtualFire(active);
  }, []);

  const handleVirtualSprint = useCallback((active: boolean) => {
    engineRef.current?.setVirtualSprint(active);
  }, []);

  const handleVirtualDodge = useCallback(() => {
    engineRef.current?.triggerVirtualDodge();
  }, []);

  const handleLinkMarket = useCallback((wallet: string | null, items: Record<string, number>) => {
    engineRef.current?.linkMarket(wallet, items);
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

  const handleSpawn = useCallback((mapId: MapId, place: 'start' | 'mountain') => {
    engineRef.current?.spawnAt(mapId, place);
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

  const handleImportSave = useCallback((rawJson: string) => {
    return engineRef.current?.importSaveJson(rawJson) ?? false;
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

  const handleSyncGitHub = useCallback(async () => {
    setGitSync((prev) => ({ ...prev, state: 'syncing', message: 'Checking upstream GitHub repos...' }));
    const report = await syncUpstreamGitHub();
    setGitSync(report);
    if (report.customContentLua) {
      engineRef.current?.saveCustomContentLuaOverride(report.customContentLua);
    }
  }, []);

  // Perform one quiet background sync check on initial load (falls back cleanly if offline/private)
  useEffect(() => {
    let active = true;
    syncUpstreamGitHub().then((report) => {
      if (!active) return;
      setGitSync(report);
      if (report.customContentLua) {
        engineRef.current?.saveCustomContentLuaOverride(report.customContentLua);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const HudLayout = touchControlsEnabled ? MobileHud : Hud;
  const mapGeo = engineRef.current?.getMapRoadsAndRiver();

  // Only apply CSS color filter preview when running software WebGL (GPU browsers use live GLSL shader)
  const softwarePreviewFilter = (() => {
    if (modal !== 'photo' || !isSoftwareGl) return undefined;
    const preset = getPhotoFilterPreset(photoSettings.filter);
    const exp = `brightness(${photoSettings.exposure.toFixed(2)})`;
    return preset.cssFilter === 'none' ? exp : `${preset.cssFilter} ${exp}`;
  })();

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-ink">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasHostRef}
        className="absolute inset-0 w-full h-full"
        style={softwarePreviewFilter ? { filter: softwarePreviewFilter } : undefined}
      />

      {/* Title Screen over Live 3D Bow Valley Foothills Orbit */}
      {mode === 'title' && <TitleScreen save={save} touch={touchControlsEnabled} onLogin={handleLinkMarket} onStart={handleStart} />}

      {/* Active Playing Phone-First HUD (automatically hidden inside Photo Mode) */}
      {mode === 'playing' && modal !== 'photo' && hud && mapGeo && (
        <>
          <HudLayout
            hud={hud}
            roads2D={mapGeo.roads2D}
            riverBands={mapGeo.riverBands}
            landmarks={mapGeo.landmarks}
            onOpenVendor={openVendor}
            gitSync={gitSync}
            onSyncGitHub={handleSyncGitHub}
            onOpenGarage={openGarage}
            onOpenMap={openMap}
            onOpenPause={openPause}
            onOpenControls={openControls}
            onOpenPhoto={openPhoto}
            onToggleMute={handleToggleMute}
            onCancelMission={handleCancelMission}
            onToggleOnFoot={handleToggleOnFoot}
            onToggleCamera={handleToggleCamera}
            onReloadWeapon={handleReloadWeapon}
            onCycleWeapon={handleCycleWeapon}
            touchControlsEnabled={touchControlsEnabled}
            onToggleTouchControls={handleToggleTouchControls}
            onSpawn={handleSpawn}
          />
          {modal === 'none' && touchControlsEnabled && !hud.isWrecked && (
            <MobileControls
              isOnFoot={hud.isOnFoot}
              isReloading={hud.isReloading}
              canReload={hud.onFootAmmo < hud.onFootMagSize}
              nitro={Math.round(hud.nitro)}
              onDriveInput={handleVirtualDriveInput}
              onMoveVector={handleVirtualMoveVector}
              onLook={handleVirtualLook}
              onFire={handleVirtualFire}
              onSprint={handleVirtualSprint}
              onDodge={handleVirtualDodge}
              onReload={handleReloadWeapon}
            />
          )}
        </>
      )}

      {mode === 'playing' && modal === 'vendor' && hud?.nearVendor && engineRef.current?.getVendor(hud.nearVendor.id) && (
        <VendorModal
          vendor={engineRef.current.getVendor(hud.nearVendor.id)!}
          save={save}
          hp={hud.hp}
          maxHp={hud.maxHp}
          onBuyFood={handleBuyFood}
          onTrade={handleTradeStreetGood}
          onBuyDraco={handleBuyDraco}
          onStartCityJob={handleStartCityJob}
          onStartJob={handleStartJob}
          onStartOp={handleStartOp}
          onClose={closeModal}
        />
      )}

      {/* Cinematic Photo Mode Overlay */}
      {mode === 'playing' && modal === 'photo' && (
        <PhotoModeOverlay
          settings={photoSettings}
          isSoftwareGl={isSoftwareGl}
          onChange={handlePhotoSettingsChange}
          onAutoFocus={handleAutoFocus}
          onResetCamera={handleResetPhotoCamera}
          onZoom={handlePhotoZoom}
          onCapture={handleCapturePhoto}
          onExit={closePhoto}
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
          onBuyAftermarketPart={handleBuyAftermarketPart}
          onSelectOrBuyWeapon={handleSelectOrBuyWeapon}
          onSelectOrBuyOnFootWeapon={handleSelectOrBuyOnFootWeapon}
          onBuyTeflonArmour={handleBuyTeflonArmour}
          onRepairVehicle={handleRepairVehicle}
          onLinkMarket={handleLinkMarket}
          onStartJob={handleStartJob}
          onStartOp={handleStartOp}
          onBuyLuaItem={handleBuyLuaItem}
          onSellLuaItem={handleSellLuaItem}
          onUseLuaItem={handleUseLuaItem}
          onSaveLuaScript={handleSaveLuaScript}
          onSaveCustomContentLua={handleSaveCustomContentLua}
        />
      )}

      {/* 6-Sector Standalone World Atlas & Fast Travel */}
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

      {mode === 'playing' && modal === 'controls' && <ControlsGuide touch={touchControlsEnabled} onClose={closeModal} />}

      {/* Pause Overlay & Standalone Save Backup */}
      {mode === 'playing' && modal === 'pause' && (
        <PauseModal
          save={save}
          onResume={closeModal}
          onOpenControls={openControls}
          onResetSave={handleResetSave}
          onImportSave={handleImportSave}
        />
      )}
    </div>
  );
}
