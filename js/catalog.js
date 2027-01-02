// Unified 46-Game Catalog for MHS Arcade · GamesPark Hub.
// Adding a future game is a single entry here (place web build under games/<id>/ and optional APK under downloads/).

const SUPER_MARIO_WORLD_CODES = ['1-1', '1-2', '1-3', '2-1', '3-1', '4-1', '5-1', '6-1'];

const DHAKA_999_ZONES = [
  { id: 'banani', name: 'Banani' },
  { id: 'airport', name: 'Airport' },
  { id: 'uttara', name: 'Uttara' },
  { id: 'tongi', name: 'Tongi' },
  { id: 'board-bazar', name: 'Board Bazar' },
  { id: 'chowrasta', name: 'Gazipur Chowrasta' },
  { id: 'joydebpur', name: 'Joydebpur' },
];

function readStorageObject(storageKey) {
  try {
    const text = localStorage.getItem(storageKey);
    if (!text) return null;
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function formatPlayCount(plays) {
  if (!plays || plays <= 0) return '';
  return `${plays} ${plays === 1 ? 'Play' : 'Plays'}`;
}

function buildProgressSummary({ hasProgress, defaultSummary, stageLabel, bestScore, plays, cleared, clearedText }) {
  if (!hasProgress) return defaultSummary;
  const parts = [];
  if (stageLabel) parts.push(stageLabel);
  if (bestScore > 0) parts.push(`Best ${bestScore.toLocaleString()}`);
  if (plays > 0) parts.push(formatPlayCount(plays));
  else if (clearedText) parts.push(clearedText);
  else if (cleared) parts.push('Cleared');
  return parts.join(' · ') || defaultSummary;
}

function makeSaveReader(storageKey, defaultSummary, stageUnit = 'Stage', totalStages = 0) {
  const defaultStageLabel = totalStages > 0 ? `${stageUnit} 1/${totalStages}` : `${stageUnit} 1`;
  const emptyResult = () => ({
    bestScore: 0,
    currentStage: 1,
    stageLabel: defaultStageLabel,
    plays: 0,
    cleared: false,
    clearedText: '',
    summary: defaultSummary,
    hasProgress: false,
    inProgress: false,
    lastPlayed: 0,
  });

  return function readProgress() {
    const raw = readStorageObject(storageKey);
    if (!raw) return emptyResult();

    const bestScore = Math.max(
      0,
      Math.floor(Number(raw.bestScore) || 0),
      Math.floor(Number(raw.highScore) || 0),
      Math.floor(Number(raw.score) || 0)
    );

    const clearedCount = Array.isArray(raw.cleared)
      ? raw.cleared.length
      : Array.isArray(raw.clearedPages)
        ? raw.clearedPages.length
        : Array.isArray(raw.clearedStages)
          ? raw.clearedStages.length
          : typeof raw.cleared === 'number'
            ? Math.max(0, Math.floor(raw.cleared))
            : raw.cleared === true
              ? (totalStages > 0 ? totalStages : 1)
              : 0;

    const cleared = Boolean(raw.cleared === true || (totalStages > 0 && clearedCount >= totalStages));
    const rawStage = Math.floor(
      Number(raw.currentStage || raw.stage || raw.level || raw.bestStage || 0) || 0
    );
    const derivedStage = rawStage >= 1
      ? rawStage
      : clearedCount > 0
        ? (totalStages > 0 ? Math.min(totalStages, clearedCount + 1) : clearedCount + 1)
        : 1;
    const currentStage = totalStages > 0
      ? Math.max(1, Math.min(totalStages, derivedStage))
      : Math.max(1, derivedStage);

    const customStageLabel = typeof raw.stageLabel === 'string' ? raw.stageLabel.trim() : '';
    const stageLabel = customStageLabel || (totalStages > 0 ? `${stageUnit} ${currentStage}/${totalStages}` : `${stageUnit} ${currentStage}`);

    const plays = Math.max(0, Math.floor(Number(raw.plays ?? raw.gamesPlayed) || 0));
    const rawTs = raw.lastPlayed || raw.updatedAt;
    const parsedTs = typeof rawTs === 'string' && rawTs.trim() && !/^\d+$/.test(rawTs.trim())
      ? Date.parse(rawTs)
      : Number(rawTs);
    const lastPlayed = Number.isFinite(parsedTs) && parsedTs > 0 ? Math.floor(parsedTs) : 0;
    const clearedText = cleared
      ? (totalStages > 0 ? `${totalStages}/${totalStages} Cleared` : 'Cleared')
      : clearedCount > 0
        ? (totalStages > 0 ? `${clearedCount}/${totalStages} Cleared` : `${clearedCount} Cleared`)
        : '';

    const hasProgress = Boolean(
      bestScore > 0 ||
      currentStage > 1 ||
      clearedCount > 0 ||
      cleared ||
      plays > 0 ||
      raw.inProgress ||
      lastPlayed > 0
    );
    const inProgress = Boolean(raw.inProgress) || (hasProgress && !cleared && currentStage > 1);
    const summary = buildProgressSummary({
      hasProgress,
      defaultSummary,
      stageLabel,
      bestScore,
      plays,
      cleared,
      clearedText,
    });

    return {
      bestScore,
      currentStage,
      stageLabel,
      plays,
      cleared,
      clearedText,
      summary,
      hasProgress,
      inProgress,
      lastPlayed,
    };
  };
}

export const GAME_CATALOG = [
  // =========================================================================
  // Flagship 3D WebGL Cinema Driving, Riding, Flight, Sports & Action Suite (16 Titles)
  // =========================================================================
  {
    id: 'skybreakers-armada',
    title: 'Skybreakers: Dieselpunk Armada',
    shortTitle: 'Skybreakers',
    tagline: 'Pilot 3 swappable dieselpunk warplanes over floating sky-islands with curling SWARM multi-lock rockets, 360° Barrel Roll rammer dodges, destructible sky-fortresses, and the colossal 78m Dreadnought Leviathan airship boss.',
    description:
      'A sunlit dieselpunk 3D WebGL aerial combat game set above riveted floating sky-islands, spinning windmills, barrage balloons, and a shimmering emerald sunset ocean. Command Squadron MHS-07 across 4 offline modes — Break Patrol (3 waves of 12 bandits), Dreadnought Leviathan (78m 6-turret armored airship boss), Fortress Siege (14 destructible sky-island targets), and Endless Ace — while swapping live between 3 sculpted dieselpunk warplanes: canary-yellow twin-boom WASP-07 (curling SWARM multi-lock rockets), armored IRONCLAD MK-II (Shockwave Bomb), and swept bi-wing ZEPHYR ACE (Overdrive Roll). Shred hostile hunters, bombers, aces, and incoming Rammers with 360° Barrel Roll dodging, Pursue target assist, live emerald 360° threat radar, and KRAKK! impact callouts while demolishing floating sky-island fortresses, radars, flak batteries, and sky-mines. Built on 10/10 Photorealism v2 with Depth SSAO, FXAA 3.11, planar emerald ocean reflections, 8 live 3D FX layers, procedural dieselpunk prop/jet Web Audio, and pro-mobile Circle D-Pad v2 + MOBA combat arc.',
    genre: 'Dieselpunk Flight',
    category: 'endless',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–15 min',
    playUrl: './games/skybreakers-armada/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/skybreakers-armada.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_skybreakers_armada_save_v1',
    tags: ['3D Dieselpunk Flight', '3 Swappable Planes', 'Leviathan Boss', '10/10 Photoreal v2'],
    highlights: [
      '3 swappable dieselpunk warplanes (WASP-07 w/ SWARM multi-lock rockets, IRONCLAD MK-II w/ Shockwave Bomb, ZEPHYR ACE w/ Overdrive Roll) across 4 offline sortie modes',
      'Colossal 78m 6-turret Dreadnought Leviathan airship boss (MHS · LEVIATHAN) plus destructible floating sky-island fortresses, radar towers, flak batteries & sky-mines',
      '360° Barrel Roll dodging (Q/E) against incoming Rammers, Pursue target lock assist (F), twin glowing cyan afterburners, live emerald 360° threat radar & KRAKK! impact pops',
      '10/10 Photorealism v2 pipeline with Depth SSAO, FXAA 3.11, planar emerald sunset ocean reflections, 8 live FX layers, procedural flight audio & pro-mobile Circle D-Pad + MOBA arc',
    ],
    controls: [
      { key: 'W A S D / Arrows', action: 'Pitch & bank warplane (or Mobile Circle D-Pad)' },
      { key: 'Space / Left-Click', action: 'Fire twin wing-mounted autocannons' },
      { key: 'X / Right-Click', action: 'Launch SWARM multi-lock rockets / Shockwave / Overdrive' },
      { key: 'Shift', action: 'Ignite twin cyan afterburner boost' },
      { key: 'Q / E', action: '360° Barrel Roll left/right to dodge incoming Rammers' },
      { key: 'F · C · P / M', action: 'Hold Pursue assist / Swap Warplane / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_skybreakers_armada_save_v1', '4 Sortie Modes · 3 Warplanes · Leviathan Boss', 'Mode', 4),
  },
  {
    id: 'ruckade-killhouse',
    title: 'Ruckade: Killhouse Protocol',
    shortTitle: 'Ruckade',
    tagline: 'Breach the sodium-lit Sector 07 industrial kill-house as Spec-Ops MHS-07 with 4 tactical firearms, shattering Jersey barriers, chain-explosive fuel barrels, and articulated multi-limb ragdolls.',
    description:
      'A high-impact top-down 3D WebGL industrial kill-house tactical shooter set across the warm sodium-lit MHS RANGE · SECTOR 07 proving ground. Deploy as snow-white Spec-Ops operator MHS-07 across 3 offline modes — Killhouse Waves, Sector Clear (3-zone breach ending in a Juggernaut Boss showdown), and Range Sandbox — wielding 4 tactical firearms (suppressed AS VAL, M4A1-S carbine, SPAS-12 breacher shotgun, and 900 RPM MP7) plus bouncing frag grenades and i-frame tactical rolls. Shred wooden MHS ARMORY crates and timber barricades into flying splinters, shatter white and orange concrete Jersey barriers into tumbling masonry slabs, chain-detonate clearcoat steel fuel barrels with fiery shockwaves and spark fountains, and send Riflemen, Breachers, Riot Shield operators, and Juggernauts tumbling in articulated multi-limb ragdoll physics. Built on 10/10 Photorealism v2 with Depth SSAO, FXAA 3.11, rain-puddle planar reflections, 8 live 3D FX layers, procedural ballistic Web Audio with brass shell clinks, and pro-mobile Circle D-Pad v2 + Smart Auto-Lock Aim + MOBA controls.',
    genre: 'Tactical Shooter',
    category: 'action',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–15 min',
    playUrl: './games/ruckade-killhouse/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/ruckade-killhouse.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_ruckade_killhouse_save_v1',
    tags: ['3D Killhouse Shooter', 'Destructible Cover', '4 Tactical Firearms', '10/10 Photoreal v2'],
    highlights: [
      'Sodium-lit 3D industrial kill-house (MHS RANGE · SECTOR 07) with destructible MHS ARMORY crates, timber barricades, shattering concrete Jersey barriers & chain-explosive fuel barrels',
      '4 tactical firearms (AS VAL, M4A1-S, SPAS-12, MP7) + bouncing frag grenades, laser sights, ejecting brass shells & articulated multi-limb enemy ragdolls across 3 offline modes',
      '4 distinct hostile archetypes (Rifleman, Breacher, ricocheting Riot Shield & Juggernaut Boss) with tactical flanking, cover pressure & live resupply drops',
      '10/10 Photorealism v2 pipeline with Depth SSAO, FXAA 3.11, rain-puddle planar mirror, 8 live FX layers, procedural ballistic audio & pro-mobile Circle D-Pad + Smart Auto-Lock Aim',
    ],
    controls: [
      { key: 'W A S D / Arrows', action: '360° tactical movement (or Mobile Circle D-Pad)' },
      { key: 'Mouse / Left-Click', action: 'Laser aim & fire active weapon (Smart Auto-Lock on Mobile)' },
      { key: 'Shift', action: 'Tactical combat roll with invulnerability frames' },
      { key: 'G / Right-Click', action: 'Throw bouncing frag grenade into cover clusters' },
      { key: 'R · 1–4 / Q', action: 'Reload magazine / Switch AS VAL · M4A1-S · SPAS-12 · MP7' },
      { key: 'P / Esc / M', action: 'Pause operation / Mute procedural ballistic audio' },
    ],
    readProgress: makeSaveReader('gamespark_ruckade_killhouse_save_v1', '3 Ops Modes · 4 Firearms · Sector 07', 'Sector', 3),
  },
  {
    id: 'bicycle-kicks',
    title: 'Bicycle Kicks: Sunset Pitch',
    shortTitle: 'Bicycle Kicks',
    tagline: 'Play sunlit 3v3 & 4v4 Mediterranean park soccer beside MHS CAFÉ with Timed Gold Shots, defender-freezing Shot Fakes, acrobatic 360° Bicycle Kicks, and Local 2P.',
    description:
      'A photoreal 3D WebGL Mediterranean town-park soccer game set on a sunlit grass pitch framed by dappled botanical shade trees, terracotta townhouses, vintage parked cars, and MHS CAFÉ. Compete solo or head-to-head in Local 2P across 5 offline modes — Quick Play, Local 2P, 3-round Sunset Cup (Afternoon → Golden Sunset → Night Floodlights), Training Cross Cannon, and Free Play — in 3v3 or 4v4 formats. Nail Timed Gold Shots in the 68%–84% sweet spot, freeze defenders with Shot Fakes, follow floating PASS! callouts, and launch airborne 360° Overhead Bicycle Kicks with micro slow-mo across Side, Action, and Pro cameras. Built on 10/10 Photorealism v2 with Depth SSAO, FXAA 3.11, live vertex-rippling goal nets, planar plaza fountain reflections, 8 live 3D FX layers, procedural park-soccer audio, and pro-mobile Circle D-Pad v2 + MOBA controls.',
    genre: 'Sports · Action',
    category: 'action',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '3–12 min',
    playUrl: './games/bicycle-kicks/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/bicycle-kicks.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_bicycle_kicks_save_v1',
    tags: ['3D Park Soccer', '360° Bicycle Kicks', '3v3 · 4v4 · Local 2P', '10/10 Photoreal v2'],
    highlights: [
      'Sunlit Mediterranean town-park pitch beside MHS CAFÉ & MHS PARK with dappled botanical shade trees, terracotta townhouses & 3 Times of Day (Afternoon, Sunset & Night Floodlights)',
      '5 offline modes — Quick Play, shared-keyboard Local 2P, 3-round Sunset Cup, Training Cross Cannon & Free Play — switchable live between 3v3 and 4v4',
      'Skillful arcade-sport timing: Timed Gold Shots (68%–84% sweet spot), defender-freezing Shot Fakes, floating PASS! callouts & airborne 360° Bicycle Kicks with micro slow-mo',
      '10/10 Photorealism v2 pipeline with Depth SSAO, FXAA 3.11, live vertex-rippling goal nets, planar fountain mirror, 8 live FX layers & pro-mobile Circle D-Pad + MOBA arc',
    ],
    controls: [
      { key: 'W A S D / Arrows', action: '360° pitch movement (or Mobile Circle D-Pad)' },
      { key: 'K / Space (Hold)', action: 'Timed Gold Shot (release on gold) · Airborne Bicycle Kick' },
      { key: 'J / U', action: 'Pass to teammate / Through ball into open space' },
      { key: 'Shift', action: 'Dash & Tackle — tap while charging to trigger Shot Fake' },
      { key: 'E', action: 'Chip / Lob cross to set up 360° Bicycle Kicks' },
      { key: 'C / T / P / M', action: 'Side · Action · Pro Cam / Day-Sunset-Night / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_bicycle_kicks_save_v1', '5 Modes · 3v3 & 4v4 · Sunset Cup', 'Round', 3),
  },
  {
    id: 'ladakh-rider',
    title: 'Ladakh Rider: Himalayan Pass',
    shortTitle: 'Ladakh Rider',
    tagline: 'Ride 6 sculpted Himalayan adventure motorcycles across 5 Manali-to-Leh sectors from Solang Valley through Atal Tunnel, Keylong, sapphire Pangong Lake, and 5,331 m Khardung La.',
    description:
      'A photoreal 3D WebGL Himalayan motorcycle expedition along the legendary Manali–Leh Highway across 5 seamless high-altitude sectors — Solang Valley, Atal Tunnel, Keylong & Glacier Nallah, Pangong Tso Blue Lake, and Khardung La summit. Crank the Turn-the-Key ignition on 6 sculpted motorcycles (Himalayan 450, Classic 350, Interceptor 650, ADV 390, Scrambler 400X, Ladakh 800 GT) wearing authentic HP 58 MHS 07 plates, manage real 17.0 L fuel tanks and tyre PSI at roadside MHS Petrol pumps, ford glacial snowmelt streams beneath fluttering Tibetan prayer flags, and experience 10/10 Photorealism v2 with Depth SSAO, FXAA 3.11, planar Pangong Lake reflections, 8 live 3D FX layers, procedural Himalayan thumper audio, and pro-mobile Circle D-Pad + MOBA controls.',
    genre: '3D Moto Expedition',
    category: 'driving',
    accent: '#0284c7',
    accentSoft: 'rgba(2, 132, 199, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–16 min',
    playUrl: './games/ladakh-rider/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/ladakh-rider.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_ladakh_rider_save_v1',
    tags: ['3D WebGL', '5 Ladakh Sectors', '6 Adventure Bikes', '10/10 Photoreal v2'],
    highlights: [
      '5 continuous Manali–Leh Himalayan sectors: Solang Valley, Atal Tunnel, Keylong Glacier Nallah, sapphire Pangong Tso planar mirror lake & Khardung La (5,331 m)',
      '6 sculpted expedition bikes (Himalayan 450, Classic 350, Interceptor 650, ADV 390, Scrambler 400X, Ladakh 800 GT) with Turn-the-Key ignition & HP 58 MHS 07 plates',
      'Authentic expedition vitals — live 17.0 L fuel consumption, roadside MHS Petrol refuel & tyre PSI air stops, Cruise Control, Chase/Cockpit cams & procedural thumper audio',
      '10/10 Photorealism v2 pipeline with Depth SSAO, FXAA 3.11, GPU-fluttering Tibetan prayer flags, glacier splash VFX, 8 live FX layers & pro-mobile Circle D-Pad',
    ],
    controls: [
      { key: 'W / ↑ · S / ↓', action: 'Throttle gas / Brake (or right-thumb GAS & BRAKE)' },
      { key: '← → / A D', action: 'Lean & carve Himalayan switchbacks (or Mobile Circle D-Pad)' },
      { key: 'I', action: 'Turn the Key Ignition to crank the thumper engine' },
      { key: 'F', action: 'Refuel & restore 32 PSI tyres at roadside MHS Petrol pumps' },
      { key: 'K / H', action: 'Toggle Cruise Control / Sound Himalayan Horn' },
      { key: 'C / P / M', action: 'Switch Chase · Cockpit Cam / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_ladakh_rider_save_v1', '5 Himalayan Sectors · 6 Bikes', 'Sector', 5),
  },
  {
    id: 'skyfront-tomcat',
    title: 'Skyfront Tomcat: Island Strike',
    shortTitle: 'Skyfront Tomcat',
    tagline: 'Catapult off CVN-07 Shihab in an F-14D variable-sweep Tomcat over a golden-sunset autumn archipelago with 3D cockpit avionics, AIM-9 locks, live amber radar, and optional Retro Pixel FX.',
    description:
      'A golden-sunset 3D WebGL naval combat flight simulator set above a luminous autumn-forested volcanic archipelago, coastal suspension bridges, and planar-mirrored ocean waves. Launch off the carrier deck in 4 sculpted combat jets led by the variable-sweep F-14D MHS-07 Tomcat (plus F-22A Raptor, Su-35S Flanker, and A-10C Warthog) across Ace Dogfight Wave, Free Island Patrol, and Canyon Ring Run modes. Shred hostile squadrons and island SAM batteries with twin 20mm Vulcan cannons, lock-on AIM-9 Sidewinders, blazing twin afterburners, and countermeasure flares. Switch live between Chase, 3D F-14D Cockpit HUD (pitch ladder, heading tape, Mach/G-force), and Dogfight cameras, and toggle 8 Photorealism v2 FX layers plus an optional Retro Pixel Mode shader.',
    genre: '3D Combat Flight',
    category: 'endless',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–14 min',
    playUrl: './games/skyfront-tomcat/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/skyfront-tomcat.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_skyfront_tomcat_save_v1',
    tags: ['3D WebGL', 'F-14D Sweep Wings', '3D Cockpit HUD', 'Retro Pixel FX'],
    highlights: [
      'Golden-sunset coastal archipelago with crimson/gold botanical island forests, volcanic canyons, suspension bridge, carrier CVN-07 & planar ocean reflections',
      '4 flyable combat jets (F-14D MHS-07 Tomcat with Mach-linked variable-sweep wings, F-22A Raptor, Su-35S Flanker, A-10C Warthog) across 3 sortie modes',
      'Live amber RWR threat radar, 3D Cockpit Avionics HUD (heading tape, pitch ladder, Mach & G-force), twin 20mm Vulcan cannons, AIM-9 lock-on & flares',
      '10/10 Photorealism v2 with Depth SSAO, FXAA 3.11, twin afterburner bloom, optional Retro Pixel Mode shader & pro-mobile flight stick + MOBA weapons arc',
    ],
    controls: [
      { key: 'W / S · A / D', action: 'Pitch nose & bank/roll jet (or Mobile Flight Stick)' },
      { key: 'Space / Left-Click', action: 'Fire twin 20mm Vulcan rotary cannons' },
      { key: 'E / Q / Right-Click', action: 'Launch locked AIM-9 Sidewinder missiles' },
      { key: 'Shift', action: 'Ignite twin afterburners & sweep F-14D wings back' },
      { key: 'F / X', action: 'Deploy countermeasure flares / Airbrake' },
      { key: 'C / P / M', action: 'Cycle Chase · 3D Cockpit · Dogfight Cam / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_skyfront_tomcat_save_v1', '3 Sortie Modes · 4 Jets', 'Mode', 3),
  },
  {
    id: 'kiro-chosen-soul',
    title: 'Kiro: The Chosen Soul',
    shortTitle: 'Kiro Soul',
    tagline: 'Wield a blazing Soul-Blade across sunlit Sky Sanctuary cliffs and descend into the volumetric cyan-rune Abyss Sanctum to vanquish the colossal Abyss Guardian.',
    description:
      'An atmospheric 3D WebGL Soul-Blade action-RPG spanning two hand-crafted realms — the sunlit cliff bridges and waterfalls of Sky Sanctuary, and the colossal planar-reflective obsidian temple of the Abyss Sanctum pierced by volumetric cyan light shafts. Master Azure Soul, Solar Ember, and Void Eclipse blade aspects to chain 3-hit crescent slash combos, unleash Flame Blast waves, zip through Void Wraiths with Spirit Dash i-frames, and deflect boss orbs with timed Soul Parries before executing a thunderous Sky-Leap Finisher on the horned Abyss Guardian. Built on 10/10 Photorealism v2 with Depth SSAO, Kawase Soul Bloom, FXAA 3.11, 8 live FX layers, procedural orchestral-blade audio, and pro-mobile 360° D-Pad + MOBA combat controls.',
    genre: '3D Action RPG',
    category: 'action',
    accent: '#22d3ee',
    accentSoft: 'rgba(34, 211, 238, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–15 min',
    playUrl: './games/kiro-chosen-soul/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/kiro-chosen-soul.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_kiro_soul_save_v1',
    tags: ['3D Action RPG', 'Soul-Blade Combat', 'Abyss Boss Fight', '10/10 Photoreal v2'],
    highlights: [
      '2 dramatic 3D realms — sunlit Sky Sanctuary floating cliff bridges & waterfalls leading into the glowing cyan-rune Abyss Sanctum boss arena',
      '3 playable Soul-Blade aspects (Azure Soul, Solar Ember, Void Eclipse) across Full Journey, Sky Sanctuary Gauntlet & Abyss Guardian Boss Rush modes',
      'Fluid 3-hit Soul-Blade combos, Flame Blast waves, Spirit Dash i-frames, timed orb-reflecting Soul Parry & stagger-triggered Sky-Leap Boss Finisher',
      '10/10 Photorealism v2 with volumetric cyan ceiling shafts, planar obsidian rune reflections, Depth SSAO, FXAA 3.11, 8 live FX layers & pro-mobile MOBA arc',
    ],
    controls: [
      { key: 'W A S D / Arrows', action: '360° sanctuary & arena movement (or Mobile Circle D-Pad)' },
      { key: 'J / Left-Click', action: '3-hit luminous Soul-Blade slash combo' },
      { key: 'K', action: 'Cast Flame Blast spirit projectile wave' },
      { key: 'Shift', action: 'Spirit Dash with invulnerability frames' },
      { key: 'E / Space', action: 'Timed Soul Parry / Jump across floating stone slabs' },
      { key: 'F / P / M', action: 'Sky-Leap Boss Finisher / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_kiro_soul_save_v1', 'Sky Sanctuary → Abyss Boss', 'Stage', 2),
  },
  {
    id: 'apex-climb-3d',
    title: 'Apex Climb: 3D Hill Physics',
    shortTitle: 'Apex Climb 3D',
    tagline: 'Launch the crimson SHIHAB 07 open-top 4×4 Jeep and 4 off-road climbers over sunlit alpine ridges with coilover suspension, mid-air backflips, +FUEL cans, and MHS Garage upgrades.',
    description:
      'A sunlit 3D WebGL off-road hill-climb physics racer blending tactile spring-damper coilover suspension with 10/10 Photorealism v2 craft across 4 streaming biomes — Alpine Hills, Canyon Gorge, Arctic Ridge, and Sunset Dunes. Pilot 5 sculpted climbers led by the crimson open-top SHIHAB 07 Jeep (plus Baja Buggy, Dirt Moto, Monster 6×6, and Arctic Cat) past wooden MHS PASS mileposts, spinning 3D gold coins, shallow planar-mirrored creek dips, and arched timber bridges. Balance gas and brake in mid-air for bonus Backflips and Frontflips, grab +FUEL cans before running dry, fire 4WD Turbo Boost up sheer slopes, and invest coins in Lv 1–5 MHS Garage Engine, Suspension, Tires, and Fuel Tank upgrades.',
    genre: '3D Hill Physics',
    category: 'driving',
    accent: '#dc2626',
    accentSoft: 'rgba(220, 38, 38, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–12 min',
    playUrl: './games/apex-climb-3d/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/apex-climb-3d.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_apex_climb_save_v1',
    tags: ['3D Hill Physics', '5 Off-Road Climbers', '4 Biomes', 'MHS Garage Upgrades'],
    highlights: [
      'Real 3D coilover spring-damper suspension, wheel slip, weight transfer & mid-air Backflip / Frontflip pitch physics across 4 photoreal streaming biomes',
      '5 sculpted off-road climbers (SHIHAB 07 Open-Top 4×4 Jeep, Baja Buggy, Dirt Moto, Monster 6×6, Arctic Cat) with animated driver & dust/mud plumes',
      'MHS Garage progression with Lv 1–5 Engine, Suspension, Tires & Fuel Tank upgrades funded by spinning 3D gold coins, wheelies, airtime & flips',
      '10/10 Photorealism v2 with botanical pine forests, planar creek puddles, Side-3/4 / Chase / Hood cams, 8 live FX layers & tactile Brake / 4WD Boost / Gas pedals',
    ],
    controls: [
      { key: 'D / →', action: 'Gas throttle & mid-air Backflip pitch (or right-thumb GAS pedal)' },
      { key: 'A / ←', action: 'Brake, reverse & mid-air Frontflip pitch (or left-thumb BRAKE)' },
      { key: 'Space', action: 'Engage 4WD Turbo Boost up steep ridges' },
      { key: 'C', action: 'Switch Side-3/4 · Chase · Hood camera views' },
      { key: 'G / R', action: 'Open MHS Garage upgrades / Restart hill climb' },
      { key: 'Q / P / M', action: 'Cycle Graphics Quality / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_apex_climb_save_v1', '4 Biomes · 5 Climbers', 'Biome', 4),
  },
  {
    id: 'alpine-moto-sim',
    title: 'Alpine Ride: Classic Moto Sim',
    shortTitle: 'Alpine Ride',
    tagline: 'Carve golden-hour alpine switchbacks on 4 heritage classic motorcycles with 6-speed auto/manual clutch, live 2-bone Rider IK, ABS/TCS/Wheelie assists, and mirrored mountain puddles.',
    description:
      'A high-realism 3D WebGL alpine motorcycle simulator along a winding golden-hour mountain pass framed by emerald pines, craggy snow-capped peaks, timber guardrails, and crystal runoff puddles. Ride 4 sculpted classic motorcycles (Bonneville 1200, Himalaya 450, Thruxton RS, Alpen 900) across Alpine Cruise, Mountain Time Trial, and 8-Rider Pack Race modes. Master 6-speed shifting with Auto or Manual Clutch lever modulation, live 2-bone Rider Inverse Kinematics, counter-steering lean physics, towering wheelies, toggleable ABS / TCS / Wheelie Control assists, Chase and Cockpit instrument views, real-time planar lake and puddle reflections, 8 live 3D visual FX layers, and pro-mobile Circle D-Pad + MOBA controls.',
    genre: '3D Moto Sim',
    category: 'driving',
    accent: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–14 min',
    playUrl: './games/alpine-moto-sim/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/alpine-moto-sim.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_alpine_moto_save_v1',
    tags: ['3D WebGL', '4 Classic Bikes', 'Manual Clutch', '8 Live FX Layers'],
    highlights: [
      'Golden-hour alpine mountain pass circuit with emerald pine slopes, snowy peaks, wet mountain puddles & real-time planar lake reflections',
      '4 sculpted heritage motorcycles (Bonneville 1200, Himalaya 450, Thruxton RS, Alpen 900) with live 2-bone Rider IK & authentic twin-cylinder sound',
      '6-speed gearbox with Auto or Manual Clutch lever, starter ignition, towering wheelies & toggleable ABS, TCS, and Wheelie Control assists',
      'Alpine Cruise, Mountain Time Trial & 8-Rider Pack Race modes with Chase/Cockpit cams, 8 live 3D FX layers & pro-mobile D-Pad + MOBA arc',
    ],
    controls: [
      { key: 'W / ↑ · S / ↓', action: 'Throttle gas / Brake (or right-thumb GAS & BRAKE)' },
      { key: '← → / A D', action: 'Counter-steer lean angle through switchbacks' },
      { key: 'Space', action: 'Pop & hold balance wheelies' },
      { key: 'Q / E · Shift', action: 'Shift Gear Down / Up · Modulate Manual Clutch' },
      { key: '1 / 2 / 3', action: 'Toggle ABS / TCS / Wheelie Control assists' },
      { key: 'I / L / C / P', action: 'Starter Ignition / High Beam / Chase-Cockpit Cam / Pause' },
    ],
    readProgress: makeSaveReader('gamespark_alpine_moto_save_v1', '4 Classic Bikes · 3 Ride Modes', 'Mode', 3),
  },
  {
    id: 'micro-turbo-gp',
    title: 'Micro Turbo: Toy House Grand Prix',
    shortTitle: 'Micro Turbo GP',
    tagline: 'Race 1:43 scale toy karts piloted by 4 animal drivers across giant kitchen counters, garden flowerbeds, and fairy-lit playroom tracks packed with stunt flips and dynamic hazards.',
    description:
      'A vibrant 3D WebGL miniature toy-house stunt racer across 3 giant household tracks — Kitchen Breakfast Bash, Garden Petal Park, and Playroom Midnight Express — playable in Sprint Race, Stunt Run, and the 3-Track Grand Prix Cup. Pick from 4 sculpted animal drivers (Pip the Mouse in a Red Roadster, Clover the Bunny in a Buggy, Mochi the Hamster in a Jeep, and Bramble the Bear in a Muscle Kart), launch off household stunt ramps for mid-air flips and Overdrive turbo boosts, trigger Bubble Shield (Q) to deflect giant tabby kitten paw swipes and wooden toy train crossings, and enjoy real-time planar floor reflections, 8 live 3D visual FX layers, and responsive mobile touch racing controls.',
    genre: '3D Toy Racer',
    category: 'driving',
    accent: '#ff4d6d',
    accentSoft: 'rgba(255, 77, 109, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–12 min',
    playUrl: './games/micro-turbo-gp/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/micro-turbo-gp.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_micro_turbo_save_v1',
    tags: ['3D WebGL', '4 Animal Racers', 'Stunt Flips', '3 Toy House Rooms'],
    highlights: [
      '3 giant 1:43 scale household tracks (Kitchen Breakfast Bash, Garden Petal Park, Playroom Midnight Express) plus full 3-Track Grand Prix Cup',
      '4 sculpted animal racers (Pip Mouse Roadster, Clover Bunny Buggy, Mochi Hamster Jeep, Bramble Bear Muscle) in Sprint Race & Stunt Run modes',
      'Interactive giant hazards — tabby kitten paw swipes & wooden toy train crossings — countered by Bubble Shield (Q), mid-air flips & Overdrive turbo',
      'Glossy planar floor & puddle reflections, giant pancakes, fairy-lit teddy bears, 8 live 3D FX layers & pro-mobile D-Pad + stunt arc',
    ],
    controls: [
      { key: 'W / S · A / D', action: 'Drive, steer & power-slide drifts (or Mobile Circle D-Pad)' },
      { key: 'Space / Shift', action: 'Ignite Overdrive turbo boost' },
      { key: 'F / E', action: 'Perform mid-air Stunt Flips for landing boost' },
      { key: 'Q', action: 'Trigger Bubble Shield pulse against paw swipes & trains' },
      { key: 'C / P / M / R', action: 'Camera view / Pause / Mute / Restart' },
    ],
    readProgress: makeSaveReader('gamespark_micro_turbo_save_v1', '3 House Tracks · Grand Prix', 'Track', 3),
  },
  {
    id: 'horizon-autumn-gt',
    title: 'Horizon Autumn: Open Road GT',
    shortTitle: 'Horizon Autumn',
    tagline: 'Tear across golden British autumn countryside, stone villages, misty lake jetties, and splashing river fords in 5 sculpted GT machines with custom plates and Horizon skill chains.',
    description:
      'A cinematic 3D WebGL open-road British autumn festival driving experience spanning four interconnected countryside zones — Autumn Woods, Stone Village, Misty Lake Jetty, and Stone-Bridge River Ford — playable in Autumn Free-Roam, Drift Challenge, and Horizon Street Race modes. Choose from 5 sculpted GT and rally machines (RS6 Avant, Apex GT-R, V10 Huracan, Rally Evo IX, Highland 4x4) wearing custom plates (SHIHAB 07, MHS 007, HORIZON), chain high-angle handbrake drifts, near misses, and speed traps for stacked Skill Chain multipliers, blast through shallow river fords with live spray and camera lens droplets, and toggle Chase/Hood/Orbit views alongside real-time planar reflections and 8 live 3D FX layers.',
    genre: '3D Open-Road GT',
    category: 'driving',
    accent: '#d97706',
    accentSoft: 'rgba(217, 119, 6, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–15 min',
    playUrl: './games/horizon-autumn-gt/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/horizon-autumn-gt.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_horizon_autumn_save_v1',
    tags: ['3D WebGL', '5 GT Machines', 'River Ford Splash', 'Skill Chains'],
    highlights: [
      '4 interconnected golden British autumn zones (Autumn Woods, Stone Village, Misty Lake Jetty & Stone-Bridge River Ford) in Free-Roam, Drift & Street Race',
      '5 sculpted open-road cars (RS6 Avant, Apex GT-R, V10 Huracan, Rally Evo IX, Highland 4x4) with 4-wheel suspension & selectable license plates',
      'Handbrake drift smoke, stacked Horizon Skill Chains, speed traps, river-ford water splashes & dynamic camera lens droplets',
      'Real-time planar river & lake reflections, autumn birch canopy, Chase/Hood/Orbit cams, 8 live 3D FX layers & pro-mobile touch controls',
    ],
    controls: [
      { key: 'W / ↑ · S / ↓', action: 'Throttle gas / Brake & Reverse (or right-thumb GAS & BRAKE)' },
      { key: '← → / A D', action: 'Steer & hold counter-steer drifts (or Mobile Circle D-Pad)' },
      { key: 'Space', action: 'Handbrake drift initiation for Skill Chains' },
      { key: 'Shift', action: 'Turbo Boost surge' },
      { key: 'C / L / H', action: 'Cycle Chase · Hood · Orbit Cam / Headlights / Horn' },
      { key: 'P / M / R', action: 'Pause / Mute / Restart' },
    ],
    readProgress: makeSaveReader('gamespark_horizon_autumn_save_v1', '4 Autumn Zones · 5 GT Cars', 'Zone', 4),
  },
  {
    id: 'road-rash-outlaws',
    title: 'Road Rash: Asphalt Outlaws',
    shortTitle: 'Road Rash',
    tagline: 'Brawl across 5 sunlit-to-sunset California highways at 160 MPH in 12-rider outlaw street races with melee weapons, police chases, nitro sparks, and an upgradeable bike shop.',
    description:
      'A high-velocity 3D WebGL street motorcycle combat racer inspired by classic California highway brawlers across 5 iconic routes — The City (San Francisco Hills), The Peninsula, Pacific Hwy, Napa Valley, and Sierra Nevada. Battle 11 named outlaw rivals with punches, boots, chains, crowbars, and weapon steals while weaving past oncoming traffic and dodging Officer O\'Leary. Bank race purses in the Outlaw Bike Shop to repair damage and unlock 4 sculpted motorcycles (Shuriken 400, Diablo 750, Kamikaze 1000, Viper GT Nitro). Features the signature dual-dial MPH/RPM fairing dashboard, sunset planar wet reflections, melee spark bursts, Chase/Fairing/Helmet cameras, 8 live 3D FX layers, and pro-mobile combat touch controls.',
    genre: '3D Moto Combat',
    category: 'driving',
    accent: '#f97316',
    accentSoft: 'rgba(249, 115, 22, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–12 min',
    playUrl: './games/road-rash-outlaws/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/road-rash-outlaws.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_road_rash_save_v1',
    tags: ['3D WebGL', '5 California Tracks', 'Melee Combat', 'Outlaw Bike Shop'],
    highlights: [
      '5 California highway tracks (The City SF hills, The Peninsula, Pacific Hwy, Napa Valley & Sierra Nevada) with 12-rider packs & police chases',
      'Full street-brawler melee combat — punches, kicks, chains, crowbars, weapon steals, wreck physics & sprint-back recovery',
      'Outlaw Bike Shop career with cash purses, bike repairs & 4 unlockable machines (Shuriken 400, Diablo 750, Kamikaze 1000, Viper GT Nitro)',
      'Classic dual-dial MPH/RPM fairing dashboard, wet sunset planar reflections, Chase/Fairing/Helmet cams, 8 live 3D FX layers & mobile combat arc',
    ],
    controls: [
      { key: 'W / ↑ · S / ↓', action: 'Throttle gas / Brake (or 1-tap Auto-Gas with G)' },
      { key: '← → / A D', action: 'Lean & weave through rivals and oncoming traffic' },
      { key: 'Space / J', action: 'Punch or swing stolen melee weapon' },
      { key: 'K / X', action: 'Side-kick adjacent outlaw rivals' },
      { key: 'Shift', action: 'Nitro boost surge' },
      { key: 'G / C / P / M', action: 'Auto-Gas / Chase-Fairing-Helmet Cam / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_road_rash_save_v1', '5 California Tracks · 12 Riders', 'Track', 5),
  },
  {
    id: 'apex-gp-superbike',
    title: 'Apex GP: Pro Superbike',
    shortTitle: 'Apex GP',
    tagline: 'Race a 16-bike 1000cc Grand Prix grid at 355 km/h with 60° knee-down lean, slipstream drafting, tunable TCS electronics, and live MotoGP broadcast telemetry across 3 world circuits.',
    description:
      'A pro-grade 3D WebGL Grand Prix superbike racing simulator across 3 world circuits — Mugello Tuscany, Silverstone Dusk, and Sepang Wet — in 3-Lap, 5-Lap, and Time Attack formats. Launch off a 5-red-light gantry grid aboard a 17,500 RPM 1000cc factory prototype across 6 team liveries led by #07 M. Shihab (MHS Factory Racing). Master 60° knee-down apex leaning, rear trail-braking, aero tuck slipstream drafting, tunable TCS levels (OFF–4), dynamic racing line projection, and live broadcast telemetry tracking front/rear tire temperatures, TCS/AW/EB bars, sector splits, and overtake tickers. Includes Chase, Helmet Visor, and Tank cameras, planar wet reflections, 8 live 3D FX layers, and pro-mobile touch controls.',
    genre: '3D Grand Prix',
    category: 'driving',
    accent: '#e11d48',
    accentSoft: 'rgba(225, 29, 72, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–12 min',
    playUrl: './games/apex-gp-superbike/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/apex-gp-superbike.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_apex_gp_save_v1',
    tags: ['3D WebGL', '16-Bike Grid', '355 km/h', '60° Knee-Down Lean'],
    highlights: [
      '3 world Grand Prix circuits (Mugello Tuscany with Italian kerbs & cypress hills, Silverstone Dusk, Sepang Wet) in 3-Lap, 5-Lap & Time Attack',
      '16-rider 1000cc prototype grid with 5-light gantry starts, 6 factory liveries led by #07 M. Shihab (MHS Factory Racing) & slipstream drafting',
      '60° knee-down lean physics, aero tuck, rear trail-braking, tunable TCS (OFF–4), dynamic racing line (L) & front/rear tire temperature telemetry',
      'MotoGP-style broadcast HUD with LED RPM shift strip, overtake ticker, Chase/Visor/Tank cams, 8 live 3D FX layers & pro-mobile controls',
    ],
    controls: [
      { key: 'W / ↑ · S / ↓', action: 'Full throttle / Front carbon brake' },
      { key: '← → / A D', action: 'Lean into 60° knee-down apexes' },
      { key: 'Space', action: 'Aero Tuck & Slipstream Draft boost' },
      { key: 'Shift', action: 'Rear Trail Brake for tight apex rotation' },
      { key: 'C / L', action: 'Switch Chase · Visor · Tank Cam / Toggle Racing Line' },
      { key: 'R / P / M', action: 'Restart Grid / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_apex_gp_save_v1', '3 GP Circuits · 16-Bike Grid', 'Circuit', 3),
  },
  {
    id: 'fury-gauntlet',
    title: 'Fury Gauntlet: Wasteland Combat',
    shortTitle: 'Fury Gauntlet',
    tagline: 'Blast through a 5-zone industrial canyon gauntlet in 8 sculpted armed war-rigs with twin roof gatlings, rockets, lethal crushers, and 6-DOF destruction physics.',
    description:
      'A high-octane 3D WebGL wasteland combat racer across a 1,559 m closed-loop 5-zone industrial canyon — Jaw Gate · Rotor Ridge, Rivet Bridge, Foundry 09, Chain Gorge, and Rockfall Pass — playable in 1-Lap Gauntlet, 3-Lap Death Circuit, and Endless Survival modes. Choose from 8 heavily sculpted armed war-rigs (Red Viper, Kostolom, Blue Thunder, Bastion, Pilorez, Toxic Crusher, Scorch, Reaper) with 4-wheel suspension, knobby mud-bogger tires, and weathered PBR steel. Shred 7 rival rigs using twin roof gatling guns with heat management (E), 3 rechargeable explosive rockets (Q), nitro boost up to 195 km/h (Shift/Space), and field repairs (T) to clear flat tires and engine fire, while dodging Saw-Gear Crushers, Foundry Spike Drums, and falling boulders. Features 6-DOF detachable parts & flying wheel debris, explosive fuel barrels, canyon PMREM lighting with smooth zone transitions, 8 live toggleable 3D FX layers, and pro-mobile Circle D-Pad + MOBA combat controls.',
    genre: '3D Combat Racing',
    category: 'driving',
    accent: '#f97316',
    accentSoft: 'rgba(249, 115, 22, 0.18)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–12 min',
    playUrl: './games/fury-gauntlet/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/fury-gauntlet.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_fury_gauntlet_save_v1',
    tags: ['3D WebGL', '8 War-Rigs', 'Combat & Destruction', '8 Live FX Layers'],
    highlights: [
      '1,559 m closed-loop 5-zone industrial canyon gauntlet (Jaw Gate, Rivet Bridge waterfall gorge, Foundry 09 molten tunnel, Chain Gorge, Rockfall Pass) in 1-Lap, 3-Lap & Endless modes',
      '8 unique sculpted armed war-rigs with 4-wheel suspension, detachable armor/wheels, 6-DOF rigid-body debris, flat-tire physics & Field Repair (T)',
      'Twin roof gatlings with soft lock-on & heat gauge (E), rechargeable explosive rockets (Q), 28 destructible fuel barrels & 3 lethal canyon crusher traps',
      '8 live 3D visual FX layers (canyon sky/fog, road PBR, shadows, bridge water/waterfall, molten foundry slag, selective bloom, destruction debris & nitro motion blur) + pro-mobile D-Pad & MOBA arc',
    ],
    controls: [
      { key: '← → / A D', action: 'Steer curves & dodge crushers (or Mobile Left Circle D-Pad)' },
      { key: 'W / ↑ · S / ↓', action: 'Manual Gas throttle / Brake & Reverse (or 1-tap Auto-Gas)' },
      { key: 'E / Left-Click', action: 'Fire Twin Roof Gatling Guns (heat gauge & soft lock-on)' },
      { key: 'Q / Right-Click', action: 'Launch Explosive Rockets (3 rechargeable charges + KO refills)' },
      { key: 'Shift / Space', action: 'Nitro boost up to 195 km/h (or right-thumb NITRO)' },
      { key: 'T / G / C / P', action: 'Field Repair (+40% hull & fix flat tire) / Auto-Gas / Cam / Pause' },
    ],
    readProgress: makeSaveReader('gamespark_fury_gauntlet_save_v1', '5 Canyon Zones · 8 War-Rigs', 'Zone', 5),
  },
  {
    id: 'night-highway-racing',
    title: 'Night Highway Racing: Neon Apex',
    shortTitle: 'Night Highway',
    tagline: 'Drive a true world-space 3D sports car along a chunk-streamed curving spline highway at 292 km/h with planar road reflections, custom body kits, and 4-wheel suspension.',
    description:
      'A true world-space 3D WebGL night highway racer on a chunk-streamed curving 3D Spline Highway across 3 circuits — Midnight Expressway, Neon Bay Bridge (with animated bay water below), and Apex Tunnel — plus Endless Night Run. Take full command with Manual Gas (W/↑), Brake/Reverse (S/↓), Nitro up to 292 km/h (Space/Shift), 1-tap AUTO-GAS (G), and CAM: CHASE / HOOD (C) toggles. Customize body kits, neon underglow, and plates while toggling 8 live 3D visual realism FX layers (HDRI & volumetric clouds, wet cracked-asphalt PBR & normal maps, real planar road reflections & bay water shader, 4-tire contact shadows, custom body kits, neon underglow & selective bloom, 4-wheel suspension roll/dive, volumetric light shafts & 292 km/h motion blur), with enlarged Mobile Left Circle D-Pad v2 analog steering and right-thumb Gas/Brake/Nitro pedals.',
    genre: '3D Racing',
    category: 'driving',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    version: '2.0.0',
    languages: ['EN'],
    playTime: '4–10 min',
    playUrl: './games/night-highway-racing/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/night-highway-racing.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_night_highway_racing_save_v1',
    tags: ['3D WebGL', 'World-Space', '292 km/h', '8 Live FX Layers'],
    highlights: [
      'True world-space driving on a chunk-streamed curving 3D Spline Highway across 3 circuits (Midnight Expressway, Neon Bay Bridge with animated water below, Apex Tunnel) + Endless',
      'Manual Gas (W/↑), Brake/Reverse (S/↓), Nitro up to 292 km/h (Space/Shift), plus 1-tap AUTO-GAS (G) and CAM: CHASE / HOOD (C) toggles',
      '8 live 3D visual realism FX layers: HDRI & volumetric clouds, wet cracked-asphalt PBR & normal maps, real planar road reflections & bay water shader, 4-tire contact shadows, custom body kits, neon underglow & selective bloom, 4-wheel suspension roll/dive, volumetric light shafts & 292 km/h motion blur',
      'Enlarged Mobile Left Circle D-Pad v2 analog steering + right-thumb Gas/Brake/Nitro pedals',
    ],
    controls: [
      { key: '← → / A D', action: 'Steer curves & drifts (or Mobile Left Circle D-Pad v2 analog steering)' },
      { key: 'W / ↑', action: 'Manual Gas throttle (or right-thumb Gas pedal)' },
      { key: 'S / ↓', action: 'Brake to standstill & Reverse (front dive; right-thumb Brake pedal)' },
      { key: 'Space / Shift', action: 'Nitro boost up to 292 km/h (or right-thumb Nitro pedal)' },
      { key: 'G / C', action: '1-tap AUTO-GAS toggle / CAM: CHASE / HOOD camera switch' },
      { key: 'P / M / R', action: 'Pause / Mute / Restart' },
    ],
    readProgress: makeSaveReader('gamespark_night_highway_racing_save_v1', '3 Circuits + Endless', 'Circuit', 3),
  },
  {
    id: 'rainy-forest-offroad',
    title: 'Rainy Forest 4×4: Mud Trail',
    shortTitle: 'Forest 4×4',
    tagline: 'Drive a true world-space 3D 4×4 SUV through chunk-streamed mud trails with planar water reflections, wind-swept pines, and 4-wheel suspension.',
    description:
      'A true world-space 3D WebGL off-road driving expedition through a storm-swept pine forest. Pilot a detailed 4×4 rig with manual gas (W/↑), smooth brake & reverse (S/↓), a 1-tap Auto-Gas toggle, and independent 4-wheel suspension across Perlin/Spline/Splat chunk-streamed mud trails, Poisson-scattered wind-swaying forests, and 5 checkpoints plus Endless Trail. Experience real planar puddle & creek water reflections, atmospheric sky with volumetric fog & drifting storm clouds, selective bloom, 7 live FX layers, and the enlarged mobile Circle D-Pad v2.',
    genre: '3D Off-Road',
    category: 'driving',
    accent: '#f97316',
    accentSoft: 'rgba(249, 115, 22, 0.16)',
    version: '2.0.0',
    languages: ['EN'],
    playTime: '5–12 min',
    playUrl: './games/rainy-forest-offroad/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/rainy-forest-offroad.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_rainy_forest_offroad_save_v1',
    tags: ['3D WebGL', '4×4 Mud Trail', 'World-Space', 'Live FX Layers'],
    highlights: [
      'True World-Space 4×4 driving: Manual Gas (W/↑), Brake/Reverse (S/↓), 1-tap Auto-Gas toggle & 4-wheel suspension',
      'Perlin/Spline/Splat chunk-streamed mud trails & Poisson-scattered wind-swaying pine forest',
      'Real planar puddle & creek water reflections, volumetric fog & drifting clouds, selective bloom & windshield rain',
      '7 live FX Layers, 4×4 Diff-Lock traction, Chase/Hood camera & enlarged mobile Circle D-Pad v2',
    ],
    controls: [
      { key: '← → / A D', action: 'Steer (or enlarged mobile Circle D-Pad v2)' },
      { key: 'W / ↑', action: 'Manual Gas throttle (or toggle Auto-Gas in HUD)' },
      { key: 'S / ↓', action: 'Brake to standstill & engage Reverse' },
      { key: 'Space', action: '4×4 Diff-Lock traction boost' },
      { key: 'P / M / R', action: 'Pause / Mute / Restart' },
    ],
    readProgress: makeSaveReader('gamespark_rainy_forest_offroad_save_v1', '5 Checkpoints + Endless', 'Stage', 5),
  },
  {
    id: 'dhaka-rain-moto',
    title: 'Dhaka Rain Rider: Monsoon Street',
    shortTitle: 'Dhaka Moto',
    tagline: 'Ride a true world-space 3D commuter bike with live Rider IK & wind scarf through curving rain-drenched Dhaka avenues.',
    description:
      'A true world-space 3D WebGL monsoon-night motorcycle ride across 5 chunk-streamed curving Dhaka corridors (Farmgate, Gulistan, Dhanmondi, Mirpur 10, Old Dhaka) plus Endless Monsoon. Launch from standstill with Manual Gas (W/↑), Brake & walk-back Reverse (S/↓), Boost up to 128 km/h (Space/Shift), 1-tap AUTO-GAS (G), and CAM: CHASE / RIDER (C). Features live 3D 2-Bone Rider Inverse Kinematics locking hands to turning handlebars and boots to footpegs, a crimson-gold Bengali Verlet wind scarf, real planar reflections & animated puddle ripples, Poisson sidewalk monsoon trees swaying in GPU wind, glowing Bangla neon shop signboards (মায়ের দোয়া, ঢাকা বিরিয়ানি, চা ঘর), 8 bilingual EN/বাংলা live FX layers, 4-Way Circle D-Pad, and MOBA right-hand action arc.',
    genre: '3D Moto Ride',
    category: 'driving',
    accent: '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    version: '2.0.0',
    languages: ['EN', 'বাংলা'],
    playTime: '5–12 min',
    playUrl: './games/dhaka-rain-moto/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/dhaka-rain-moto.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'gamespark_dhaka_rain_moto_save_v1',
    tags: ['3D WebGL', 'World-Space', 'Rider IK', 'EN / বাংলা'],
    highlights: [
      'True world-space curving Dhaka SplineRoad & 448m chunk streaming across 5 corridors + Endless Monsoon with zero UV scrolling',
      'Live 3D 2-Bone Rider Inverse Kinematics (hands locked to turning handlebars, boots on pegs) & crimson-gold Verlet wind scarf',
      'Manual Gas, Brake/Reverse (-12 km/h), Boost (112–128 km/h), 1-tap AUTO-GAS, Chase/Rider Cam, 4-Way Circle D-Pad & MOBA arc',
      'Real planar wet reflections, puddle splash ripples, GPU-wind Poisson sidewalk trees, Bangla neon bloom & 8 bilingual EN/বাংলা FX layers',
    ],
    controls: [
      { key: '← → / A D', action: 'Lean, steer & weave through Dhaka traffic (or 4-Way Circle D-Pad)' },
      { key: 'W / ↑', action: 'Manual Gas throttle (or D-Pad ▲ / right-thumb GAS)' },
      { key: 'S / ↓', action: 'Brake to standstill & Reverse (or D-Pad ▼ / BRAKE)' },
      { key: 'Space / Shift', action: 'Monsoon Boost up to 128 km/h (or right-thumb BOOST)' },
      { key: 'G / C', action: '1-tap AUTO-GAS toggle / CAM: CHASE / RIDER cockpit switch' },
      { key: 'L / P / M', action: 'Switch EN/বাংলা / Pause / Mute' },
    ],
    readProgress: makeSaveReader('gamespark_dhaka_rain_moto_save_v1', '5 Dhaka Corridors + Endless', 'Corridor', 5),
  },

  // =========================================================================
  // Core 5 Hub Originals
  // =========================================================================
  {
    id: 'super-mario',
    title: 'Super Mario: Prism Kingdom',
    shortTitle: 'Super Mario',
    tagline: 'Run, wall-jump, power up, and conquer 8 colorful 2D worlds to topple King Magma Bowser.',
    description:
      'An ultra-colorful 60 FPS HD 2D side-scrolling platformer spanning 8 hand-crafted themed worlds — from Sunlit Mushroom Plains (with a secret Golden Warp Pipe Coin Vault) through Crystal Cavern, Sunburst Desert, Coral Reef, Frostpeak Glacier, and Starlight Cloud Kingdom to the Obsidian Lava Fortress Boss Fight.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#ff3b4e',
    accentSoft: 'rgba(255, 59, 78, 0.16)',
    version: '1.1.0',
    languages: ['EN'],
    playTime: '10–20 min',
    playUrl: './games/super-mario/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/super-mario.jpg',
    apkUrl: './downloads/SuperMario-v1.0.0.apk',
    apkName: 'SuperMario-v1.0.0.apk',
    apkSize: '2.57 MB',
    androidPkg: 'com.supermario.prism',
    saveKey: 'supermario_prism_save_v1',
    tags: ['8 Worlds', 'Boss Fight', 'Power-Ups', 'Gamepad'],
    highlights: [
      '8 unique parallax worlds + Secret Sapphire Coin Vault',
      'Super Mushroom, Fire Flower fireballs, Super Star & 1-UP',
      'Variable jump, coyote time, wall-jump, ground-pound & shell combos',
      'Procedural world soundtracks, multi-touch gamepad & offline APK',
    ],
    controls: [
      { key: '← → / A D', action: 'Move left & right' },
      { key: 'Space / W / ↑', action: 'Variable jump & wall-jump' },
      { key: 'Shift / X / F', action: 'Sprint & throw fireballs' },
      { key: '↓ / S', action: 'Crouch, warp pipe, ground-pound' },
      { key: 'Esc / M', action: 'Pause / Mute audio' },
    ],
    readProgress() {
      const defaultSummary = '8 Worlds Ready';
      const raw = readStorageObject('supermario_prism_save_v1');
      if (!raw) {
        return {
          bestScore: 0,
          currentStage: 1,
          stageLabel: 'World 1-1',
          plays: 0,
          cleared: false,
          clearedText: '',
          summary: defaultSummary,
          hasProgress: false,
          inProgress: false,
          lastPlayed: 0,
        };
      }
      const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0));
      const clearedArr = Array.isArray(raw.cleared)
        ? raw.cleared.map((n) => Math.floor(Number(n))).filter((n) => Number.isFinite(n) && n >= 0 && n < 8)
        : [];
      const clearedSet = new Set(clearedArr);
      const clearedCount = clearedSet.size;
      const cleared = Boolean(raw.cleared === true || clearedCount >= 8);

      let worldIndex = 0;
      if (Number.isFinite(Number(raw.currentStage)) && Number(raw.currentStage) >= 1) {
        worldIndex = Math.min(7, Math.max(0, Math.floor(Number(raw.currentStage)) - 1));
      } else if (Number.isFinite(Number(raw.worldIndex)) && Number(raw.worldIndex) >= 0) {
        worldIndex = Math.min(7, Math.max(0, Math.floor(Number(raw.worldIndex))));
      } else if (Number.isFinite(Number(raw.stage)) && Number(raw.stage) >= 1) {
        worldIndex = Math.min(7, Math.max(0, Math.floor(Number(raw.stage)) - 1));
      } else if (clearedCount > 0) {
        const nextUncleared = SUPER_MARIO_WORLD_CODES.findIndex((_, i) => !clearedSet.has(i));
        worldIndex = nextUncleared >= 0 ? nextUncleared : 7;
      }

      const currentStage = worldIndex + 1;
      const customLabel = typeof raw.stageLabel === 'string' ? raw.stageLabel.trim() : '';
      const stageLabel = customLabel || `World ${SUPER_MARIO_WORLD_CODES[worldIndex] || `${currentStage}-1`}`;
      const plays = Math.max(0, Math.floor(Number(raw.plays ?? raw.gamesPlayed) || 0));
      const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed || raw.updatedAt) || 0));
      const clearedText = clearedCount > 0 ? `${clearedCount}/8 Worlds` : (cleared ? '8/8 Worlds' : '');
      const hasProgress = Boolean(bestScore > 0 || clearedCount > 0 || currentStage > 1 || plays > 0 || raw.inProgress || lastPlayed > 0);
      const inProgress = Boolean(raw.inProgress) || (hasProgress && !cleared && currentStage > 1);
      const summary = buildProgressSummary({
        hasProgress,
        defaultSummary,
        stageLabel,
        bestScore,
        plays,
        cleared,
        clearedText,
      });
      return { bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed };
    },
  },
  {
    id: 'space-shoot-math',
    title: 'SpaceShootMath',
    shortTitle: 'SpaceShootMath',
    tagline: 'Solve descending mental-math meteors to pivot your interceptor and defend Earth with plasma lasers.',
    description:
      'A high-velocity orbital math arcade shooter set above a sunlit Earth horizon. Enter exact answers to rotate your metallic starship, lock on, and blast rocky and golden-veined meteors with combo multipliers up to ×8, shield repairs, and cryo-slow waves across 5 Campaign waves or Endless Arcade.',
    genre: 'Arcade Math',
    category: 'arcade',
    accent: '#4ef2ff',
    accentSoft: 'rgba(78, 242, 255, 0.15)',
    version: '1.1.0',
    languages: ['EN'],
    playTime: '3–8 min',
    playUrl: './games/space-shoot-math/index.html',
    orientation: 'any',
    coverUrl: './assets/covers/space-shoot-math.jpg',
    apkUrl: './downloads/SpaceShootMath-v1.0.0.apk',
    apkName: 'SpaceShootMath-v1.0.0.apk',
    apkSize: '2.67 MB',
    androidPkg: 'com.spaceshootmath.game',
    saveKey: 'gamespark_space_shoot_math_save_v1',
    legacySaveKey: 'spaceshootmath_best_v1',
    tags: ['Mental Math', '5 Waves + Endless', 'Touch Numpad', 'Combo ×8'],
    highlights: [
      'Instant auto-fire on exact match with zero duplicate active answers',
      'Cadet / Pilot / Ace difficulty + Mix, +−, ×, ÷ operation filters',
      'Golden plasma meteors grant 2× score + Shield Repair or Cryo Slow',
      'Built-in mobile 4×3 numeric keypad & procedural Web Audio SFX',
    ],
    controls: [
      { key: '0 – 9', action: 'Type answer (auto-fires on match)' },
      { key: 'Backspace / Del', action: 'Edit or clear typed answer' },
      { key: 'Enter', action: 'Manual submit / launch mission' },
      { key: 'Esc / M', action: 'Pause / Mute audio' },
    ],
    readProgress() {
      const defaultSummary = '5 Waves + Endless';
      const raw = readStorageObject('gamespark_space_shoot_math_save_v1');
      let legacyBest = 0;
      try {
        legacyBest = Math.max(0, parseInt(localStorage.getItem('spaceshootmath_best_v1') || '0', 10) || 0);
      } catch {}

      if (!raw && legacyBest <= 0) {
        return {
          bestScore: 0,
          currentStage: 1,
          stageLabel: 'Wave 1',
          plays: 0,
          cleared: false,
          clearedText: '',
          summary: defaultSummary,
          hasProgress: false,
          inProgress: false,
          lastPlayed: 0,
        };
      }

      const bestScore = Math.max(
        legacyBest,
        Math.floor(Number(raw?.bestScore) || 0),
        Math.floor(Number(raw?.highScore) || 0)
      );
      const currentStage = Math.max(
        1,
        Math.floor(Number(raw?.currentStage || raw?.wave || raw?.bestWave || raw?.stage) || 1)
      );
      const customLabel = typeof raw?.stageLabel === 'string' ? raw.stageLabel.trim() : '';
      const isEndless = String(raw?.mode || '').toLowerCase() === 'endless';
      const stageLabel = customLabel || (isEndless ? `Endless · Wave ${currentStage}` : `Wave ${currentStage}`);
      const plays = Math.max(0, Math.floor(Number(raw?.plays ?? raw?.gamesPlayed) || 0));
      const lastPlayed = Math.max(0, Math.floor(Number(raw?.lastPlayed || raw?.updatedAt) || 0));
      const cleared = Boolean(raw?.cleared === true || Number(raw?.cleared) > 0 || currentStage > 5);
      const clearedText = cleared ? 'Campaign Cleared' : '';
      const hasProgress = Boolean(bestScore > 0 || currentStage > 1 || plays > 0 || cleared || raw?.inProgress || lastPlayed > 0);
      const inProgress = Boolean(raw?.inProgress) || (hasProgress && !cleared && currentStage > 1);
      const summary = buildProgressSummary({
        hasProgress,
        defaultSummary,
        stageLabel,
        bestScore,
        plays,
        cleared,
        clearedText,
      });
      return { bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed };
    },
  },
  {
    id: 'dhaka-999',
    title: 'Dhaka 999: N3 Ambulance Rush',
    shortTitle: 'Dhaka 999',
    tagline: 'Part Dhaka–Mymensingh N3 highway traffic with your 999 siren and reach the hospital bay in time.',
    description:
      'A cel-shaded top-down emergency driving rush set along Bangladesh’s iconic Dhaka–Mymensingh Highway (N3) from Banani through Tongi Bridge to Joydebpur. Trigger your 999 siren boost to part buses, CNGs, and rickshaws, weave through busy intersections, and deliver patients safely in English or Bengali.',
    genre: 'Driving',
    category: 'driving',
    accent: '#f2c94c',
    accentSoft: 'rgba(242, 201, 76, 0.16)',
    version: '1.1.0',
    languages: ['EN', 'বাংলা'],
    playTime: '5–10 min',
    playUrl: './games/dhaka-999/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/dhaka-999.jpg',
    apkUrl: './downloads/Dhaka999-AmbulanceRush.apk',
    apkName: 'Dhaka999-AmbulanceRush.apk',
    apkSize: '0.17 MB',
    androidPkg: 'com.carambu.dhaka999',
    saveKey: 'dhaka999_n3_save_v1',
    tags: ['Dhaka N3 Highway', 'EN / বাংলা', '999 Siren Boost', 'Top-Down'],
    highlights: [
      'Authentic Dhaka–Mymensingh N3 route: Banani, Kurmitola, Tongi Bridge & Joydebpur',
      'Full English and Bengali (বাংলা) live language switching',
      'Interactive 999 siren wave parts nearby traffic lanes dynamically',
      'Ultra-lightweight 178 KB offline signed Android APK',
    ],
    controls: [
      { key: '← → / A D', action: 'Steer ambulance across lanes' },
      { key: '↑ ↓ / W S', action: 'Accelerate / Brake' },
      { key: 'Space', action: 'Trigger 999 Siren Boost' },
      { key: 'H / P', action: 'Horn / Pause' },
    ],
    readProgress() {
      const defaultSummary = 'EN / বাংলা Ready';
      const raw = readStorageObject('dhaka999_n3_save_v1');
      if (!raw) {
        return {
          bestScore: 0,
          currentStage: 1,
          stageLabel: 'Zone 1 · Banani',
          plays: 0,
          cleared: false,
          clearedText: '',
          summary: defaultSummary,
          hasProgress: false,
          inProgress: false,
          lastPlayed: 0,
        };
      }

      const stageBest = raw.bestScores && typeof raw.bestScores === 'object'
        ? Math.max(0, ...Object.values(raw.bestScores).map((n) => Math.floor(Number(n) || 0)))
        : 0;
      const bestScore = Math.max(
        Math.floor(Number(raw.bestScore || raw.highScore || 0)),
        Math.floor(Number(raw.endlessBest || 0)),
        stageBest
      );

      const stars = raw.stars && typeof raw.stars === 'object' ? raw.stars : {};
      const clearedCount = DHAKA_999_ZONES.filter((z) => Number(stars[z.id]) > 0).length;
      const cleared = Boolean(raw.cleared === true || clearedCount >= DHAKA_999_ZONES.length);

      const explicitId = String(raw.currentStageId || raw.stageId || raw.lastStageId || '');
      let zoneIdx = -1;
      if (explicitId && explicitId !== 'endless') {
        zoneIdx = DHAKA_999_ZONES.findIndex((z) => z.id === explicitId);
      }
      if (zoneIdx < 0 && Number.isFinite(Number(raw.currentStage || raw.stage)) && Number(raw.currentStage || raw.stage) >= 1) {
        zoneIdx = Math.min(DHAKA_999_ZONES.length - 1, Math.floor(Number(raw.currentStage || raw.stage)) - 1);
      }
      if (zoneIdx < 0) {
        const nextIdx = DHAKA_999_ZONES.findIndex((z) => !(Number(stars[z.id]) > 0));
        zoneIdx = nextIdx >= 0 ? nextIdx : DHAKA_999_ZONES.length - 1;
      }

      const currentStage = zoneIdx + 1;
      const customLabel = typeof raw.stageLabel === 'string' ? raw.stageLabel.trim() : '';
      const stageLabel = customLabel || (
        explicitId === 'endless'
          ? 'Endless N3 Rush'
          : `Zone ${currentStage} · ${DHAKA_999_ZONES[zoneIdx].name}`
      );
      const plays = Math.max(0, Math.floor(Number(raw.plays ?? raw.gamesPlayed) || 0));
      const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed || raw.updatedAt) || 0));
      const clearedText = clearedCount > 0 ? `${clearedCount}/${DHAKA_999_ZONES.length} Zones` : '';
      const hasProgress = Boolean(bestScore > 0 || clearedCount > 0 || currentStage > 1 || plays > 0 || raw.inProgress || lastPlayed > 0);
      const inProgress = Boolean(raw.inProgress) || (hasProgress && !cleared && currentStage > 1);
      const summary = buildProgressSummary({
        hasProgress,
        defaultSummary,
        stageLabel,
        bestScore,
        plays,
        cleared,
        clearedText,
      });
      return { bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed };
    },
  },
  {
    id: 'block-buster',
    title: 'Block Buster: Hex & Square',
    shortTitle: 'Block Buster',
    tagline: 'Drag, rotate, and drop jewel blocks across 10×10 Square and 61-cell Hexagon boards to smash lines, crack ice, and blast bombs.',
    description:
      'A crisp, tactile geometric block puzzle combining classic 10×10 Square and 3-axis 61-cell Honeycomb Hexagon modes with zero timer pressure. Rotate pieces on demand, shatter 2-layer frosted Ice Blocks, detonate radial Bombs across tight grids, and unlock 6 procedural block skins including 3D Gem and Neon Wireframe.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#ff8b2b',
    accentSoft: 'rgba(255, 139, 43, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–15 min',
    playUrl: './games/block-buster/index.html',
    orientation: 'any',
    coverUrl: './assets/covers/block-buster.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'blockbuster_hexsq_save_v1',
    tags: ['Square & Hex', 'Rotate Pieces', 'Ice & Bombs', '6 Skins'],
    highlights: [
      'Dual Square (10×10) and Honeycomb Hexagon (3-axis, 61-cell) puzzle boards',
      'Per-piece 90° / 60° rotation buttons + live full-line clear ghost preview',
      '2-stage frosted Ice Blocks to crack & shatter plus radial Blast Bombs',
      '6 procedural skins (Classic, 3D Gem, Neon Wireframe, Ceramic, Prism, Retro)',
    ],
    controls: [
      { key: 'Drag / Tap', action: 'Place pieces from tray onto the board' },
      { key: '↻ / R', action: 'Rotate piece (90° Square / 60° Hex)' },
      { key: 'B', action: 'Arm or cancel Blast Bomb power-up' },
      { key: '1 / 2 / 3', action: 'Quick-select tray piece slot' },
      { key: 'Esc / M', action: 'Menu / Mute sound effects' },
    ],
    readProgress() {
      const defaultSummary = 'Square & Hex Ready';
      const raw = readStorageObject('blockbuster_hexsq_save_v1');
      if (!raw) {
        return {
          bestScore: 0,
          currentStage: 1,
          stageLabel: 'Square · Lv.1',
          plays: 0,
          cleared: false,
          clearedText: '',
          summary: defaultSummary,
          hasProgress: false,
          inProgress: false,
          lastPlayed: 0,
        };
      }
      const bestSquare = Math.max(0, Math.floor(Number(raw.bestSquare) || 0));
      const bestHex = Math.max(0, Math.floor(Number(raw.bestHex) || 0));
      const bestScore = Math.max(bestSquare, bestHex, Math.floor(Number(raw.bestScore) || 0));
      const currentStage = Math.max(1, Math.floor(Number(raw.currentStage || raw.level || raw.stage) || 1));
      const modeVal = String(raw.currentMode || raw.mode || raw.lastMode || '').toLowerCase();
      const modeName = modeVal === 'hex' ? 'Hex' : modeVal === 'square' ? 'Square' : (bestHex > bestSquare ? 'Hex' : 'Square');
      const customLabel = typeof raw.stageLabel === 'string' ? raw.stageLabel.trim() : '';
      const stageLabel = customLabel || `${modeName} · Lv.${currentStage}`;
      const plays = Math.max(0, Math.floor(Number(raw.plays ?? raw.gamesPlayed) || 0));
      const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed || raw.updatedAt) || 0));
      const skinsUnlocked = Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins.length : 0;
      const cleared = Boolean(raw.cleared === true || skinsUnlocked >= 6);
      const clearedText = skinsUnlocked > 1 ? `${skinsUnlocked}/6 Skins` : '';
      const hasProgress = Boolean(bestScore > 0 || currentStage > 1 || plays > 0 || raw.inProgress || lastPlayed > 0);
      const inProgress = Boolean(raw.inProgress) || (hasProgress && currentStage > 1);
      const summary = buildProgressSummary({
        hasProgress,
        defaultSummary,
        stageLabel,
        bestScore,
        plays,
        cleared,
        clearedText,
      });
      return { bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed };
    },
  },
  {
    id: 'color-arrow-escape',
    title: 'Color Arrow Escape',
    shortTitle: 'Arrow Escape',
    tagline: 'Untangle densely woven colored arrow mazes in the right order so every arrow slithers cleanly off the dot grid.',
    description:
      'A hypnotic, 100% mathematically guaranteed-solvable logic puzzle inspired by the viral colored arrow maze challenge. Tap unblocked arrows to watch them glide around their own bends and shoot off the dot-matrix board with soothing musical chimes—avoiding blocked collisions across Easy through dense 24×28 Viral Master labyrinths.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#22c55e',
    accentSoft: 'rgba(34, 197, 94, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '3–15 min',
    playUrl: './games/color-arrow-escape/index.html',
    orientation: 'any',
    coverUrl: './assets/covers/color-arrow-escape.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    saveKey: 'colorarrow_escape_save_v1',
    tags: ['Arrow Maze', '100% Solvable', 'Zoom & Pan', 'Smart Hints'],
    highlights: [
      'Acyclic DAG-verified maze generator — zero deadlocks on every level & seed',
      'True arc-length path-following slither exit animations & kalimba chimes',
      'Scales from 8×9 Warmup boards to dense 24×28 Viral Master labyrinths',
      'Smooth zoom slider, drag-to-pan, smart Hint spotlight, Zen & Dark modes',
    ],
    controls: [
      { key: 'Click / Tap', action: 'Release an arrow along its facing direction' },
      { key: 'Drag / Wheel', action: 'Pan & zoom smoothly across large mazes' },
      { key: 'H', action: 'Highlight a guaranteed-free arrow (Hint)' },
      { key: '+ / −', action: 'Zoom in or out on the dot grid' },
      { key: 'R / M / Esc', action: 'Restart / Mute / Pause menu' },
    ],
    readProgress() {
      const defaultSummary = '50+ Mazes Ready';
      const raw = readStorageObject('colorarrow_escape_save_v1');
      if (!raw) {
        return {
          bestScore: 0,
          currentStage: 1,
          stageLabel: 'Level 1',
          plays: 0,
          cleared: false,
          clearedText: '',
          summary: defaultSummary,
          hasProgress: false,
          inProgress: false,
          lastPlayed: 0,
        };
      }
      const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0));
      const clearedCount = Array.isArray(raw.clearedLevels)
        ? raw.clearedLevels.length
        : Math.max(0, Math.floor(Number(raw.clearedLevels) || 0));
      const currentStage = Math.max(
        1,
        Math.floor(Number(raw.currentStage || raw.currentLevel || raw.maxLevel || (clearedCount > 0 ? clearedCount + 1 : 1)) || 1)
      );
      const customLabel = typeof raw.stageLabel === 'string' ? raw.stageLabel.trim() : '';
      const stageLabel = customLabel || `Level ${currentStage}`;
      const plays = Math.max(0, Math.floor(Number(raw.plays ?? raw.gamesPlayed) || 0));
      const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed || raw.updatedAt) || 0));
      const cleared = Boolean(raw.cleared === true || clearedCount >= 50);
      const clearedText = clearedCount > 0 ? `${clearedCount} Cleared` : '';
      const hasProgress = Boolean(
        bestScore > 0 ||
        clearedCount > 0 ||
        currentStage > 1 ||
        plays > 0 ||
        Number(raw.totalArrows || 0) > 0 ||
        raw.inProgress ||
        lastPlayed > 0
      );
      const inProgress = Boolean(raw.inProgress) || (hasProgress && currentStage > 1);
      const summary = buildProgressSummary({
        hasProgress,
        defaultSummary,
        stageLabel,
        bestScore,
        plays,
        cleared,
        clearedText,
      });
      return { bestScore, currentStage, stageLabel, plays, cleared, clearedText, summary, hasProgress, inProgress, lastPlayed };
    },
  },

  // =========================================================================
  // Squad 1 — PC Action & Combat Showcase
  // =========================================================================
  {
    id: 'lost-crown',
    title: 'Lost Crown: Sands of Time',
    shortTitle: 'Lost Crown',
    tagline: 'Slash, air-dash, wall-jump, and timed-parry through sunlit Persian temple ruins in an acrobatic dual-scimitar adventure.',
    description:
      'Race across golden sandstone palace halls, fluttering desert tapestries, and crumbling stone traps as an agile dual-scimitar warrior. Chain cyan blade arcs, leap off temple columns with fluid wall-jumps and air-dashes, and land golden timed parries against royal guardians across 3 stages and a palace boss duel.',
    genre: 'Metroidvania',
    category: 'metroidvania',
    accent: '#00e5ff',
    accentSoft: 'rgba(0, 229, 255, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/lost-crown/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/lost-crown.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Dual Scimitars', 'Timed Parry', 'Air-Dash', 'Persian Ruins'],
    highlights: [
      'Sunlit sandstone temple parallax, desert pillars & flowing tapestries',
      'Glowing cyan dual-scimitar slash arcs with crisp hitstop feedback',
      'Acrobatic wall-jump, directional air-dash & timed parry counter-stuns',
      '3 progressive temple stages culminating in an armored Guardian Boss',
    ],
    controls: [
      { key: '← → / A D', action: 'Run & climb walls' },
      { key: 'Space / W / ↑', action: 'Jump, double-jump & wall-jump' },
      { key: 'J', action: 'Dual-scimitar combo slash' },
      { key: 'K / Shift', action: 'Air-dash & evade' },
      { key: 'L', action: 'Timed golden parry counter' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_lost_crown_save_v1',
    readProgress: makeSaveReader('gamespark_lost_crown_save_v1', '3 Temple Stages + Boss', 'Stage', 3),
  },
  {
    id: 'cannoli-fury',
    title: 'Cannoli Fury 2',
    shortTitle: 'Cannoli Fury 2',
    tagline: 'Blast through comic-inked 1940s gangster warehouses with 360° aim, Tommy Gun, Shotgun, grenades, and explosive barrels.',
    description:
      'Step into bold hand-inked 1940s noir catwalks swaying beneath industrial lamps as an unstoppable mobster hero. Sweep 360° with mouse or mobile auto-aim, swap cleanly between Tommy Gun, Shotgun, and Frag Grenades, send brass shell casings flying, and detonate red barrels to clear wave after wave of rival thugs and bosses.',
    genre: 'Action',
    category: 'action',
    accent: '#ff6b2b',
    accentSoft: 'rgba(255, 107, 43, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–10 min',
    playUrl: './games/cannoli-fury/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/cannoli-fury.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['360° Aim', 'Tommy Gun', 'Comic Ink', 'Explosive Barrels'],
    highlights: [
      'Bold comic-book inked 1940s gangster warehouse & swaying ceiling lamps',
      '360° mouse aiming on Desktop + smart target-lock on Mobile & Tablet',
      'Instant switching between Tommy Gun, Shotgun & parabolic Grenades',
      'Flying shell casings, chain-reaction explosive barrels & boss waves',
    ],
    controls: [
      { key: '← → / A D', action: 'Run across warehouse catwalks' },
      { key: 'Space / W / ↑', action: 'Jump & double-jump' },
      { key: 'Mouse / J', action: '360° aim & fire active weapon' },
      { key: 'K / Q / 1–3', action: 'Switch Tommy Gun / Shotgun' },
      { key: 'L / Shift', action: 'Toss explosive grenade' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_cannoli_fury_save_v1',
    readProgress: makeSaveReader('gamespark_cannoli_fury_save_v1', 'Gangster Waves Ready', 'Stage', 3),
  },
  {
    id: 'neon-rage',
    title: 'Neon Rage 4',
    shortTitle: 'Neon Rage 4',
    tagline: 'Brawl through glowing neon-noir city alleys in a 2.5D belt-scroller with punch-kick chains and electric guitar AoE specials.',
    description:
      'Clean up rain-slicked neon avenues in a hand-drawn 2.5D arcade beat-’em-up with true horizontal and depth-lane movement. Chain snappy jab-cross-kick combos, launch aerial jump-kicks, pick up street food to restore health, and unleash a screen-shaking electric guitar shockwave special when punks surround you.',
    genre: 'Action',
    category: 'action',
    accent: '#e040fb',
    accentSoft: 'rgba(224, 64, 251, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–12 min',
    playUrl: './games/neon-rage/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/neon-rage.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['2.5D Belt-Scroller', 'Guitar Special', 'Combo Chains', 'Neon Noir'],
    highlights: [
      'True 2.5D depth-lane street brawling under glowing neon signage',
      'Multi-hit punch & kick combo chains plus flying jump-kick knockdowns',
      'Screen-clearing Electric Guitar AoE special with meter management',
      'Health crate pickups, escalating street gangs & zone boss fights',
    ],
    controls: [
      { key: 'WASD / Arrows', action: 'Move across street X & depth Y' },
      { key: 'Space', action: 'Jump & flying jump-kick' },
      { key: 'J', action: 'Punch & kick combo chain' },
      { key: 'K / Shift', action: 'Electric Guitar AoE Special' },
      { key: 'L', action: 'Quick dash / grab' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_neon_rage_save_v1',
    readProgress: makeSaveReader('gamespark_neon_rage_save_v1', 'Neon Alley Waves Ready', 'Stage', 3),
  },
  {
    id: 'yomi-blade',
    title: 'Yomi Blade',
    shortTitle: 'Yomi Blade',
    tagline: 'Master rain-swept Kurosawa monochrome katana duels with directional parries, stagger strikes, and stamina discipline.',
    description:
      'Walk a cinematic black-and-white samurai trail inspired by classic Kurosawa cinema, complete with slanting rain, drifting village mist, wooden torii silhouettes, and subtle film grain. Read enemy telegraphs, balance stamina between swift and heavy katana strokes, deflect blades at the last instant to stagger foes, and face the master ronin.',
    genre: 'Action',
    category: 'action',
    accent: '#e2e8f0',
    accentSoft: 'rgba(226, 232, 240, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–10 min',
    playUrl: './games/yomi-blade/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/yomi-blade.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Monochrome Cinema', 'Katana Parry', 'Stamina Duels', 'Ronin Boss'],
    highlights: [
      'High-contrast Kurosawa black-and-white cinema with rain, mist & film grain',
      'Deliberate light & heavy katana slashes governed by a tactical stamina bar',
      'Last-second directional parry sparks that stagger & open lethal counters',
      'Atmospheric wooden torii village stages leading to a Boss Ronin duel',
    ],
    controls: [
      { key: '← → / A D', action: 'Advance, retreat & face attacker' },
      { key: 'J', action: 'Swift katana slash' },
      { key: 'K', action: 'Heavy guard-breaking strike' },
      { key: 'L / Space / Shift', action: 'Directional parry & roll evade' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_yomi_blade_save_v1',
    readProgress: makeSaveReader('gamespark_yomi_blade_save_v1', 'Ronin Duels Ready', 'Act', 3),
  },
  {
    id: 'shank-fury',
    title: 'Shank Fury 2',
    shortTitle: 'Shank Fury 2',
    tagline: 'Chain dual knives, machete slashes, chain-whip aerial juggles, and timed red-prompt counters in a gritty comic-noir yard.',
    description:
      'Tear through an industrial comic-noir scrapyard with relentless multi-weapon flow. Carve enemies with twin knives, cleave armor with heavy machete swings, launch foes skyward with a chain-whip for soaring aerial JUGGLE combos, watch for the flashing red ! COUNTER prompt to turn enemy attacks around, and rack up huge HIT counters.',
    genre: 'Action',
    category: 'action',
    accent: '#ff2e4c',
    accentSoft: 'rgba(255, 46, 76, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–10 min',
    playUrl: './games/shank-fury/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/shank-fury.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Aerial Juggle', 'Red ! Counter', 'Chain-Whip', 'Comic Noir'],
    highlights: [
      'Gritty graphic-novel comic-noir industrial yard & dramatic hit flashes',
      'Seamless dual-knife, machete & chain-whip aerial JUGGLE combos',
      'Flashing red ! COUNTER prompts above lunging enemies for brutal reversals',
      'Live HIT-combo multiplier, grenade tosses & heavy brawler waves',
    ],
    controls: [
      { key: '← → / A D', action: 'Move & reposition' },
      { key: 'Space / W / ↑', action: 'Jump & aerial juggle follow-up' },
      { key: 'J', action: 'Fast dual-knife slash combo' },
      { key: 'K', action: 'Heavy machete & chain-whip launcher' },
      { key: 'L / Shift', action: 'Red ! Counter / Dodge-roll / Grenade' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_shank_fury_save_v1',
    readProgress: makeSaveReader('gamespark_shank_fury_save_v1', 'Scrapyard Waves Ready', 'Stage', 3),
  },

  // =========================================================================
  // Squad 2 — Iconic 2D Adventures
  // =========================================================================
  {
    id: 'little-orpheus',
    title: 'Little Orpheus: Core Quest',
    shortTitle: 'Little Orpheus',
    tagline: 'Parachute-glide and vine-swing as a retro cosmonaut across technicolor subterranean dino-jungles and ancient idols.',
    description:
      'Plunge beneath the Earth’s crust in a vibrant retro-Soviet technicolor expedition! Guide your red-and-cream cosmonaut across bioluminescent dinosaur jungles, glowing giant mushrooms, and towering stone idols—popping open your parachute mid-air to ride thermal currents and grabbing swinging jungle vines over chasm hazards.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#ff5252',
    accentSoft: 'rgba(255, 82, 82, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/little-orpheus/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/little-orpheus.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Parachute Glide', 'Vine Swing', 'Technicolor', 'Dino Jungle'],
    highlights: [
      'Theatrical sunrise-cavern parallax with giant stone idols & glowing flora',
      'Responsive hold-to-open parachute glide across wide subterranean chasms',
      'Pendulum jungle vine swings, bouncing mushrooms & rolling boulder chases',
      'Multi-act subterranean expedition with collectibles & checkpoints',
    ],
    controls: [
      { key: '← → / A D', action: 'Run & swing momentum' },
      { key: 'Space / W / ↑', action: 'Jump & hold to open parachute' },
      { key: 'J / Shift', action: 'Grab vine / Sprint dash' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_little_orpheus_save_v1',
    readProgress: makeSaveReader('gamespark_little_orpheus_save_v1', 'Subterranean Acts Ready', 'Act', 3),
  },
  {
    id: 'unruly-heroes',
    title: 'Unruly Heroes: Jade Path',
    shortTitle: 'Unruly Heroes',
    tagline: 'Unleash golden Monkey King staff combos and whirlwind air-spins across painterly misty pagoda cliffs and stone demons.',
    description:
      'Leap across floating jade pagodas suspended in sunlit Chinese mountain mist as the agile Monkey King. Weave glowing golden bo-staff strike chains, spin into an airborne whirlwind vortex to cross gaps and juggle stone demons, collect radiant spirit orbs, and clash with an ancient mountain guardian.',
    genre: 'Action',
    category: 'action',
    accent: '#ffb300',
    accentSoft: 'rgba(255, 179, 0, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/unruly-heroes/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/unruly-heroes.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Golden Staff', 'Kung-Fu Combos', 'Whirlwind Spin', 'Jade Pagodas'],
    highlights: [
      'Painterly misty mountain silhouettes, floating jade cliffs & cherry blossoms',
      'Glowing golden staff martial arts combos & acrobatic double-jump',
      'Whirlwind air-spin attack that extends airtime & shreds stone demons',
      'Spirit orb collectibles, shrine checkpoints & mythical boss encounter',
    ],
    controls: [
      { key: '← → / A D', action: 'Move across jade cliffs' },
      { key: 'Space / W / ↑', action: 'Jump & agile double-jump' },
      { key: 'J', action: 'Golden staff kung-fu combo' },
      { key: 'K / Shift', action: 'Whirlwind air-spin special' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_unruly_heroes_save_v1',
    readProgress: makeSaveReader('gamespark_unruly_heroes_save_v1', 'Jade Pagodas Ready', 'Stage', 3),
  },
  {
    id: 'oddmar-viking',
    title: 'Oddmar: Viking Forest',
    shortTitle: 'Oddmar Viking',
    tagline: 'Bounce off giant glowing forest mushrooms, shield-slam hazards, and slash through a hand-painted Nordic storybook realm.',
    description:
      'Prove your worth to Valhalla across sunbeam-drenched Nordic pine forests rendered like an animated fairy tale. Launch sky-high off bouncy bioluminescent mushrooms, dive down with a heavy Viking shield-slam to crush crates and spring even higher, cleave woodland foes with your axe, and gather golden Valhalla runes.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/oddmar-viking/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/oddmar-viking.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Mushroom Bounce', 'Shield Slam', 'Nordic Forest', 'Valhalla Runes'],
    highlights: [
      'Lush hand-painted Nordic pine canopy with golden sunbeams & rolling logs',
      'Elastic giant mushroom bounce chains & heavy mid-air Shield-Slam dive',
      'Crisp Viking battle-axe slashes & glowing golden Valhalla rune trails',
      'Charming storybook platforming tuned for Desktop & touch gamepads',
    ],
    controls: [
      { key: '← → / A D', action: 'Run through the Viking forest' },
      { key: 'Space / W / ↑', action: 'Jump & super-bounce off mushrooms' },
      { key: 'J', action: 'Viking battle-axe slash' },
      { key: '↓ / S / K', action: 'Heavy shield-slam bounce' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_oddmar_viking_save_v1',
    readProgress: makeSaveReader('gamespark_oddmar_viking_save_v1', 'Nordic Stages Ready', 'Stage', 3),
  },
  {
    id: 'huntdown-cyber',
    title: 'Huntdown: Neon Bounty',
    shortTitle: 'Huntdown',
    tagline: 'Duck behind cover crates and collect shotguns & plasma rifles in a rain-soaked 16-bit cyberpunk bounty run-and-gun.',
    description:
      'Hunt outlaw rooftop gangs across neon-drenched cyberpunk streets shimmering with wet billboard reflections. Snap behind tactical cover crates to dodge enemy laser sights, snag dropped heavy shotguns and plasma cannons mid-firefight, and take down an armored sector boss for your bounty payout.',
    genre: 'Action',
    category: 'action',
    accent: '#ff2a85',
    accentSoft: 'rgba(255, 42, 133, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–10 min',
    playUrl: './games/huntdown-cyber/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/huntdown-cyber.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Cover Ducking', 'Cyberpunk Rain', 'Weapon Pickups', 'Bounty Boss'],
    highlights: [
      'Crisp 16-bit cyberpunk skyline with animated rain & neon puddle reflections',
      'Tactical duck-behind-cover mechanic to evade laser-sighted enemy volleys',
      'Pick up heavy shotguns, plasma rifles & rapid-fire submachine guns',
      'Rooftop punk waves leading to an armored Cyberpunk Bounty Boss',
    ],
    controls: [
      { key: '← → / A D', action: 'Move along neon rooftops' },
      { key: 'Space / W / ↑', action: 'Jump over gunfire & gaps' },
      { key: '↓ / S', action: 'Duck behind tactical cover crates' },
      { key: 'J', action: 'Fire active weapon' },
      { key: 'K / Shift', action: 'Combat dash / Weapon swap' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_huntdown_cyber_save_v1',
    readProgress: makeSaveReader('gamespark_huntdown_cyber_save_v1', 'Bounty Contracts Ready', 'Sector', 3),
  },
  {
    id: 'leos-fortune',
    title: "Leo's Fortune: Gold Trail",
    shortTitle: "Leo's Fortune",
    tagline: 'Inflate to float over spikes and heavy-drop down curved mossy hills as a mustachioed fuzzball chasing trails of gold.',
    description:
      'Roll through richly painted mossy forests and steampunk clockwork valleys as Leo, an expressive green mustachioed fuzzball on the trail of his stolen fortune. Puff up into a buoyant balloon to glide past spike traps and spinning gears, then heavy-drop onto curved ramps to build exhilarating downhill speed and smash weight switches.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#4ade80',
    accentSoft: 'rgba(74, 222, 128, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/leos-fortune/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/leos-fortune.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Inflate Float', 'Heavy Drop', 'Slope Physics', 'Gold Trails'],
    highlights: [
      'Richly painted mossy forest & steampunk clockwork gear scenery',
      'Signature inflate-to-float glide physics over thorns & chasms',
      'Heavy-drop slam to press floor triggers & boost momentum on curved hills',
      'Shimmering gold coin trails & expressive squash-and-stretch animation',
    ],
    controls: [
      { key: '← → / A D', action: 'Roll along mossy slopes' },
      { key: 'Space / W / ↑', action: 'Jump & hold to inflate and glide' },
      { key: '↓ / S / K', action: 'Heavy-drop slam & speed dive' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_leos_fortune_save_v1',
    readProgress: makeSaveReader('gamespark_leos_fortune_save_v1', 'Gold Trail Stages Ready', 'Stage', 3),
  },

  // =========================================================================
  // Squad 3 — Roguelite, Polarity & Artistic Platformers
  // =========================================================================
  {
    id: 'dead-cells-crypt',
    title: 'Dead Cells: Crypt Run',
    shortTitle: 'Dead Cells',
    tagline: 'Dodge-roll with i-frames, slash with blades, loose arrows, and toss grenades across torchlit roguelite crypts for blue Cells.',
    description:
      'Race through flickering torchlit stone crypts as a blazing-flame-headed prisoner in a lightning-fast roguelite run. Phase cleanly through enemy swings with an i-frame dodge-roll, chain rapid sword combos with bow volleys and cooldown grenades, harvest glowing blue Cells from fallen foes, and challenge the Elite Crypt Warden.',
    genre: 'Metroidvania',
    category: 'metroidvania',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–15 min',
    playUrl: './games/dead-cells-crypt/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/dead-cells-crypt.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Roguelite Run', 'Dodge-Roll', 'Sword + Bow', 'Blue Cells'],
    highlights: [
      'Blazing-flame prisoner hero in torchlit gothic stone crypt chambers',
      'Invulnerability dodge-roll, crisp sword combo, bow shot & frag grenade',
      'Glowing blue Cell drops, scroll upgrades & multi-room procedural runs',
      'Escalating crypt enemies culminating in an Elite Warden showdown',
    ],
    controls: [
      { key: '← → / A D', action: 'Move through crypt corridors' },
      { key: 'Space / W / ↑', action: 'Jump & double-jump' },
      { key: 'J', action: 'Fast sword slash combo' },
      { key: 'K', action: 'Fire ranged bow / throw grenade' },
      { key: 'Shift / E', action: 'I-frame dodge-roll / Grenade skill' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_dead_cells_crypt_save_v1',
    readProgress: makeSaveReader('gamespark_dead_cells_crypt_save_v1', 'Crypt Run Ready', 'Biome', 4),
  },
  {
    id: 'teslagrad-spark',
    title: 'Teslagrad: Polarity Tower',
    shortTitle: 'Teslagrad',
    tagline: 'Toggle Red (+) and Blue (−) electromagnetic polarity to attract, repel, and blink-dash up a steampunk Tesla Tower.',
    description:
      'Ascend a hand-painted European steampunk tower pulsing with living magnetism. Flip your Teslamancer cloak between Red (+) and Blue (−) polarity to soar upward inside magnetic fields, cling to energized ceilings, repel across giant copper coils, and blink-dash right through lethal electric grates.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#60a5fa',
    accentSoft: 'rgba(96, 165, 250, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/teslagrad-spark/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/teslagrad-spark.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Polarity Fields', 'Magnet Physics', 'Blink-Dash', 'Steampunk'],
    highlights: [
      'Hand-painted European steampunk Tesla Tower with glowing magnetic coils',
      'Instant Red (+) / Blue (−) polarity cloak toggle for attract & repel flight',
      'Electric blink-dash that phases safely through energized barrier grates',
      'Handcrafted magnetic puzzle chambers & tower scroll collectibles',
    ],
    controls: [
      { key: '← → / A D', action: 'Move & steer inside magnet fields' },
      { key: 'Space / W / ↑', action: 'Jump' },
      { key: 'J / E', action: 'Toggle Red (+) / Blue (−) polarity' },
      { key: 'K / Shift', action: 'Electric blink-dash through grates' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_teslagrad_spark_save_v1',
    readProgress: makeSaveReader('gamespark_teslagrad_spark_save_v1', 'Tower Floors Ready', 'Floor', 4),
  },
  {
    id: 'gris-bloom',
    title: 'GRIS: Watercolor Bloom',
    shortTitle: 'GRIS Bloom',
    tagline: 'Collect Starlight to restore watercolor hues from monochrome ruins, turn to heavy stone in windstorms, and glide on star-wings.',
    description:
      'Drift through an ethereal hand-painted watercolor world where each Starlight orb blooms new color across delicate ink architecture — awakening Crimson, Emerald, Azure, and Gold. Transform your flowing dress into a Heavy Geometric Stone Block to stand firm against howling desert winds and shatter cracked temple floors.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#f472b6',
    accentSoft: 'rgba(244, 114, 182, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/gris-bloom/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/gris-bloom.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Watercolor Art', 'Color Restore', 'Heavy Stone Block', 'Star-Wings'],
    highlights: [
      'Dynamic watercolor bloom restoring Monochrome → Crimson → Emerald → Azure → Gold',
      'Heavy Geometric Stone Block form resists windstorms & smashes cracked stone',
      'Starlight double-jump & graceful star-wing glide across ink ruins',
      'Meditative procedural chimes & atmospheric particle petals',
    ],
    controls: [
      { key: '← → / A D', action: 'Move through watercolor ruins' },
      { key: 'Space / W / ↑', action: 'Jump & glide on star-wings' },
      { key: '↓ / S / K', action: 'Transform into Heavy Stone Block' },
      { key: 'J / E', action: 'Resonate / Bloom nearby flora' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_gris_bloom_save_v1',
    readProgress: makeSaveReader('gamespark_gris_bloom_save_v1', '4 Color Chapters Ready', 'Chapter', 4),
  },
  {
    id: 'never-alone',
    title: 'Never Alone: Spirit Fox',
    shortTitle: 'Never Alone',
    tagline: 'Journey across Arctic blizzards under the Aurora with your Spirit Fox to reveal spirit platforms and shatter ice with a bola.',
    description:
      'Traverse a windswept Arctic tundra lit by shimmering curtains of Aurora Borealis alongside your loyal luminous Spirit Fox. Command the fox to materialize glowing cyan spirit platforms across icy chasms, brace low whenever howling blizzard gusts sweep the snowfield, and sling your carved bola to shatter frozen barriers.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#67e8f9',
    accentSoft: 'rgba(103, 232, 249, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/never-alone/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/never-alone.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Spirit Fox', 'Blizzard Brace', 'Bola Throw', 'Aurora Tundra'],
    highlights: [
      'Atmospheric Arctic snowfield beneath dancing Aurora Borealis skies',
      'Luminous Arctic Spirit Fox companion reveals glowing blue spirit platforms',
      'Dynamic howling blizzard winds requiring timed crouch-bracing & tailwind leaps',
      'Aimed bola throw shatters frozen ice walls & clears the tundra path',
    ],
    controls: [
      { key: '← → / A D', action: 'Move Nuna across snow & ice' },
      { key: 'Space / W / ↑', action: 'Jump & ride blizzard tailwinds' },
      { key: '↓ / S', action: 'Brace low against fierce blizzard gusts' },
      { key: 'K / E', action: 'Call Spirit Fox to reveal spirit platforms' },
      { key: 'J', action: 'Hurl bola to shatter ice barriers' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_never_alone_save_v1',
    readProgress: makeSaveReader('gamespark_never_alone_save_v1', 'Tundra Journey Ready', 'Chapter', 4),
  },
  {
    id: 'lost-words',
    title: 'Lost Words: Living Journal',
    shortTitle: 'Lost Words',
    tagline: 'Run across handwritten diary pages and drag magic words like RISE, BREAK, BRIGHT, and REPAIR to reshape the living story.',
    description:
      'Step right onto the cream parchment of an open watercolor diary where handwritten sentences become platforms beneath your feet. Tap or drag glowing words — RISE, BREAK, BRIGHT, and REPAIR — directly onto inked obstacles to raise bridges, shatter dark barriers, illuminate shadow ink, and gather drifting fireflies.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/lost-words/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/lost-words.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Living Journal', 'Magic Words', 'Touch Drag', 'Firefly Quest'],
    highlights: [
      'Playable open storybook pages with handwritten ink lines & watercolor art',
      'Drag or cast RISE, BREAK, BRIGHT & REPAIR words onto world elements',
      'Direct touch-drag & mouse-drag interaction plus keyboard quick-cast',
      'Collect glowing golden fireflies across enchanted diary chapters',
    ],
    controls: [
      { key: '← → / A D', action: 'Run along handwritten journal lines' },
      { key: 'Space / W / ↑', action: 'Jump across pages & ink gaps' },
      { key: 'Drag / Click / E', action: 'Cast magic word onto target object' },
      { key: 'J / K', action: 'Select active magic word' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_lost_words_save_v1',
    readProgress: makeSaveReader('gamespark_lost_words_save_v1', 'Journal Pages Ready', 'Page', 4),
  },

  // =========================================================================
  // Squad 4 — Gothic, Stealth & Shadow Action
  // =========================================================================
  {
    id: 'dead-rain',
    title: 'Dead Rain 2: Storm Outbreak',
    shortTitle: 'Dead Rain 2',
    tagline: 'Fight tree-infected zombies through lightning-lit rainstorms using melee combos, shotgun blasts, and flying jump-kicks.',
    description:
      'Survive an endless storm where eerie forest roots sprout from the infected. Dash past overturned streetcars and shattered crates beneath slanted sheets of rain and crackling lightning, chaining brutal pipe-blade melee strikes, pump-shotgun blasts, and flying jump-kicks to earn high combo star ratings.',
    genre: 'Action',
    category: 'action',
    accent: '#22d3ee',
    accentSoft: 'rgba(34, 211, 238, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–10 min',
    playUrl: './games/dead-rain/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/dead-rain.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Storm Outbreak', 'Melee + Shotgun', 'Jump-Kick', 'Combo Stars'],
    highlights: [
      'Moody rain-lashed urban ruins with lightning flashes & ruined streetcars',
      'Fluid pipe/blade melee combos, heavy shotgun blast & aerial jump-kick',
      'Tree-infected zombie variants, supply crates & high-score combo stars',
      'Responsive multi-touch combat controls & punchy storm audio',
    ],
    controls: [
      { key: '← → / A D', action: 'Move through storm-swept streets' },
      { key: 'Space / W / ↑', action: 'Jump & aerial jump-kick' },
      { key: 'J', action: 'Melee blade/pipe combo' },
      { key: 'K', action: 'Pump-shotgun blast' },
      { key: 'Shift / E', action: 'Dash evade / Special strike' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_dead_rain_save_v1',
    readProgress: makeSaveReader('gamespark_dead_rain_save_v1', 'Storm Sectors Ready', 'Stage', 3),
  },
  {
    id: 'ebenezer-ghosts',
    title: 'Ebenezer: Phantom London',
    shortTitle: 'Ebenezer',
    tagline: 'Slash greed-phantoms across snowy lamplit Victorian London and summon a Spectral Ghost ally to phase through barriers.',
    description:
      'Patrol foggy, snow-dusted Victorian cobblestones beneath gas streetlamps and Big Ben’s towering silhouette. Wield Ebenezer’s enchanted cane to banish haunted greed-phantoms, summon your luminous Spectral Ghost Ally to unleash spirit blasts and phase-dash straight through locked iron gates, and kindle warm lantern checkpoints.',
    genre: 'Metroidvania',
    category: 'metroidvania',
    accent: '#a78bfa',
    accentSoft: 'rgba(167, 139, 250, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/ebenezer-ghosts/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/ebenezer-ghosts.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Victorian Gothic', 'Ghost Ally', 'Phase-Dash', 'Lantern Checkpoints'],
    highlights: [
      'Hand-painted snowy Victorian London with warm gaslights & Big Ben backdrop',
      'Enchanted cane combos paired with a summonable Spectral Ghost Ally',
      'Ethereal phase-dash passes through iron barriers & phantom projectiles',
      'Glowing lantern checkpoints & gothic greed-phantom boss encounters',
    ],
    controls: [
      { key: '← → / A D', action: 'Stride across Victorian streets' },
      { key: 'Space / W / ↑', action: 'Jump & double-jump' },
      { key: 'J', action: 'Enchanted cane slash combo' },
      { key: 'K / E', action: 'Summon Spectral Ghost spirit-blast' },
      { key: 'Shift', action: 'Spectral phase-dash' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_ebenezer_ghosts_save_v1',
    readProgress: makeSaveReader('gamespark_ebenezer_ghosts_save_v1', 'London Districts Ready', 'District', 3),
  },
  {
    id: 'nyxquest-wings',
    title: 'NyxQuest: Wings of Sun',
    shortTitle: 'NyxQuest',
    tagline: 'Soar across ancient Greek golden desert ruins on warm updraft thermals and wield Zeus Telekinesis to shift marble pillars.',
    description:
      'Take flight as winged Nyx across sun-scorched ancient Greek temple ruins searching for Icarus. Flap and glide over shimmering desert thermals to stay above blistering sands, then channel golden Zeus Telekinesis to lift marble pillars into bridges or hurl crackling sun-bolts at swooping harpies.',
    genre: 'Platformer',
    category: 'platformer',
    accent: '#facc15',
    accentSoft: 'rgba(250, 204, 21, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/nyxquest-wings/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/nyxquest-wings.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Wing Glide', 'Desert Thermals', 'Zeus Telekinesis', 'Greek Ruins'],
    highlights: [
      'Sun-drenched Greek desert temples, marble arches & shimmering heat haze',
      'Multi-flap wing flight & buoyant warm updraft thermal gliding',
      'Zeus Telekinesis shifts heavy marble blocks & redirects fireballs at harpies',
      'Seamless mouse/touch drag telekinesis plus full keyboard controls',
    ],
    controls: [
      { key: '← → / A D', action: 'Run & steer flight path' },
      { key: 'Space / W / ↑', action: 'Flap wings & hold to glide' },
      { key: 'Click / Drag / E', action: 'Zeus Telekinesis (move pillars & orbs)' },
      { key: 'J / K', action: 'Cast sun bolt / Pull pillar' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_nyxquest_wings_save_v1',
    readProgress: makeSaveReader('gamespark_nyxquest_wings_save_v1', 'Greek Ruins Ready', 'Temple', 3),
  },
  {
    id: 'little-nightmares',
    title: 'Little Nightmares: Lantern Run',
    shortTitle: 'Little Nightmares',
    tagline: 'Creep through eerie shadowed ship corridors in a yellow raincoat with a flickering brass lighter, dodging sweeping searchlights.',
    description:
      'Guide a miniature hero in an iconic bright yellow raincoat through towering, creaking ship-hull kitchens and shadowed passages. Flick on your warm brass lighter to pierce the darkness with dynamic radial light, slip beneath wooden tables to hide from sweeping searchlights and reaching shadow-hands, push crates, pull wall levers, and escape.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#fde047',
    accentSoft: 'rgba(253, 224, 71, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/little-nightmares/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/little-nightmares.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Dynamic Lantern', 'Stealth Horror', 'Crate Puzzles', 'Yellow Raincoat'],
    highlights: [
      'Atmospheric miniature dark-fantasy corridors with dynamic radial lighter glow',
      'Crouch-stealth under tables to evade sweeping searchlights & shadow hands',
      'Tactile pushable crates, climbable ledges & mechanical door levers',
      'Tense creaking-hull sound design & lantern checkpoint progression',
    ],
    controls: [
      { key: '← → / A D', action: 'Walk, sprint & push crates' },
      { key: 'Space / W / ↑', action: 'Jump & climb ledges' },
      { key: '↓ / S', action: 'Crouch & hide beneath tables' },
      { key: 'E / J', action: 'Toggle brass lighter / Pull lever' },
      { key: 'K / Shift', action: 'Grab crate / Sprint' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_little_nightmares_save_v1',
    readProgress: makeSaveReader('gamespark_little_nightmares_save_v1', 'Ship Corridors Ready', 'Deck', 3),
  },
  {
    id: 'ninja-arashi',
    title: 'Ninja Arashi: Shadow Blade',
    shortTitle: 'Ninja Arashi',
    tagline: 'Carve through crimson moonlit pagoda silhouettes with wall-jumps, razor shurikens, and lightning dash-slashes past lethal traps.',
    description:
      'Become a razor-sharp shadow shinobi silhouetted against blazing crimson, amber, and indigo Japanese moonlit skies. Trail your fluttering red scarf through double-jumps and crisp wall-slides, snipe distant traps with throwing shurikens, and cleave straight through enemies and wooden barricades with a blinding lightning dash-slash.',
    genre: 'Action',
    category: 'action',
    accent: '#ef4444',
    accentSoft: 'rgba(239, 68, 68, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '5–12 min',
    playUrl: './games/ninja-arashi/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/ninja-arashi.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Shadow Silhouette', 'Shurikens', 'Dash-Slash', 'Wall-Jump'],
    highlights: [
      'High-contrast shadow silhouette art against crimson & indigo moonlit pagodas',
      'Flowing red scarf physics, double-jump & snappy wall-slide / wall-jump',
      'Precision throwing shurikens & lethal lightning dash-slash burst',
      'Spinning sawblades, spike pits, arrow traps & scroll checkpoints',
    ],
    controls: [
      { key: '← → / A D', action: 'Sprint & wall-slide' },
      { key: 'Space / W / ↑', action: 'Double-jump & wall-jump' },
      { key: 'J', action: 'Throw razor shuriken' },
      { key: 'K / Shift', action: 'Lightning dash-slash' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_ninja_arashi_save_v1',
    readProgress: makeSaveReader('gamespark_ninja_arashi_save_v1', 'Shadow Stages Ready', 'Stage', 3),
  },

  // =========================================================================
  // Squad 5 — Alpine Endless, Souls, Word & Noir Indies
  // =========================================================================
  {
    id: 'altos-adventure',
    title: "Alto's Adventure: Alpine Rush",
    shortTitle: "Alto's Adventure",
    tagline: 'Carve endless Bezier alpine slopes, chain backflips, grind village bunting ropes, and chase llamas through dynamic day-to-night skies.',
    description:
      'Glide down serene endless alpine ridges sculpted from smooth Bezier snow slopes, silhouette pine forests, and mountain villages strung with colorful bunting. Tap to leap chasms and boulders, hold mid-air to pull off graceful backflips for golden scarf speed boosts, grind rooftops and bunting lines, catch runaway llamas, and watch dawn fade through sunset into starry blizzards.',
    genre: 'Endless & Flight',
    category: 'endless',
    accent: '#fb923c',
    accentSoft: 'rgba(251, 146, 60, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '3–10 min',
    playUrl: './games/altos-adventure/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/altos-adventure.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Downhill Snowboard', 'Backflip Boost', 'Rope Grinding', 'Dynamic Weather'],
    highlights: [
      'Smooth Bezier snow slopes, silhouette villages & fluttering bunting ropes',
      'One-touch jump + hold-to-backflip with golden scarf speed boost on clean landing',
      'Grind bunting wires & slate rooftops while rounding up runaway llamas',
      'Seamless dynamic day-to-night cycle from dawn to sunset, starry night & storm',
    ],
    controls: [
      { key: 'Tap / Space / ↑', action: 'Jump across chasms & boulders' },
      { key: 'Hold in Air', action: 'Spin backflip (land cleanly for boost)' },
      { key: 'Esc / P', action: 'Pause run' },
      { key: 'M / R', action: 'Mute audio / Quick restart' },
    ],
    saveKey: 'gamespark_altos_adventure_save_v1',
    readProgress: makeSaveReader('gamespark_altos_adventure_save_v1', 'Endless Alpine Run', 'Cycle', 0),
  },
  {
    id: 'grimvalor-souls',
    title: 'Grimvalor: Dark Citadel',
    shortTitle: 'Grimvalor',
    tagline: 'Unleash 3-hit greatsword combos, charge-cleaves, and perfect shadow-dodges through a torchlit citadel toward the Guardian Knight.',
    description:
      'Enter the gothic torchlit halls of Vallaris as a lone armored slayer. Master fluid souls-like combat featuring rapid 3-hit greatsword combos, devastating charge-cleaves, and timed shadow-dodges that trigger a gleaming perfect-dodge counter flash against telegraphed strikes—sipping soul-shard healing flasks on your march to the Guardian Knight boss.',
    genre: 'Metroidvania',
    category: 'metroidvania',
    accent: '#c084fc',
    accentSoft: 'rgba(192, 132, 252, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–15 min',
    playUrl: './games/grimvalor-souls/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/grimvalor-souls.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Souls-Like Combat', 'Perfect Dodge', 'Soul Flasks', 'Guardian Boss'],
    highlights: [
      'Torchlit gothic stone citadel with glowing weapon trails & enemy telegraphs',
      'Fast 3-hit greatsword combo & armor-shattering heavy charge-cleave',
      'Directional shadow-dodge with golden perfect-dodge counter flash',
      'Soul-shard healing flasks & an epic multi-phase Guardian Knight boss',
    ],
    controls: [
      { key: '← → / A D', action: 'Move through citadel halls' },
      { key: 'Space / W / ↑', action: 'Jump & aerial strike' },
      { key: 'J', action: '3-hit greatsword combo' },
      { key: 'K', action: 'Heavy charge-cleave' },
      { key: 'Shift', action: 'Directional shadow-dodge' },
      { key: 'E', action: 'Drink Soul-Shard healing flask' },
    ],
    saveKey: 'gamespark_grimvalor_souls_save_v1',
    readProgress: makeSaveReader('gamespark_grimvalor_souls_save_v1', 'Citadel Halls Ready', 'Act', 3),
  },
  {
    id: 'typoman-words',
    title: 'Typoman: Living Letters',
    shortTitle: 'Typoman',
    tagline: 'Guide a hero built of H-E-R-O through misty industrial ruins, pushing and swapping physical Letter Blocks to spell reality-bending words.',
    description:
      'Navigate foggy monochrome industrial chasms as a nimble figure crafted from the letters H-E-R-O. Push, pull, and reorder heavy 3D-shaded Letter Blocks (or use the one-tap mobile word scrambler) to spell words like ON, UP, OPEN, GOOD, RISE, and BRIDGE—transforming machinery and purifying shadowy DOOM and HATE creatures across 5 clever puzzles.',
    genre: 'Puzzle',
    category: 'puzzle',
    accent: '#94a3b8',
    accentSoft: 'rgba(148, 163, 184, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/typoman-words/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/typoman-words.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Word Physics', 'Letter Blocks', 'Ink Silhouette', '5 Puzzles'],
    highlights: [
      'Atmospheric ink-silhouette industrial world with volumetric fog & sparks',
      'Physical 3D-shaded Letter Blocks that reshape gates, lifts & bridges',
      'Spell ON, UP, OPEN, GOOD, RISE & BRIDGE to neutralize DOOM & HATE foes',
      '5 handcrafted linguistic puzzles with mobile word-scrambler controls',
    ],
    controls: [
      { key: '← → / A D', action: 'Move H-E-R-O & push letter blocks' },
      { key: 'Space / W / ↑', action: 'Jump over industrial hazards' },
      { key: 'J / E', action: 'Grab / Carry / Place letter block' },
      { key: 'K / Shift', action: 'Swap adjacent letters / Word scrambler' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_typoman_words_save_v1',
    readProgress: makeSaveReader('gamespark_typoman_words_save_v1', '5 Word Puzzles Ready', 'Puzzle', 5),
  },
  {
    id: 'haak-wasteland',
    title: 'HAAK: Hook of Ruins',
    shortTitle: 'HAAK Ruins',
    tagline: 'Swing across neon-cyber wasteland chasms with an Energy Grappling Claw, pull power switches, and slash rogue drones.',
    description:
      'Explore a post-apocalyptic neon-cyber wasteland as an agile scavenger armed with an Energy Grappling Hook and plasma blade. Latch onto glowing overhead anchor nodes to zip and swing above bubbling acid pits, yank distant power conduits open, chain directional air-dashes, and dismantle patrolling rogue drones.',
    genre: 'Metroidvania',
    category: 'metroidvania',
    accent: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '6–12 min',
    playUrl: './games/haak-wasteland/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/haak-wasteland.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Energy Grapple', 'Plasma Blade', 'Air-Dash', 'Cyber Wasteland'],
    highlights: [
      'Neon-cyber wasteland ruins with glowing conduits & bubbling acid trenches',
      'Signature Energy Grappling Hook zips to anchor nodes & pulls switches',
      'Glowing plasma blade slashes + omnidirectional air-dash mobility',
      'Rogue patrol drones, security gates & multi-zone ruin exploration',
    ],
    controls: [
      { key: '← → / A D', action: 'Run & aim grapple swing' },
      { key: 'Space / W / ↑', action: 'Jump & release grapple boost' },
      { key: 'J', action: 'Plasma blade slash' },
      { key: 'K / E', action: 'Fire Energy Grappling Hook' },
      { key: 'Shift', action: 'Directional air-dash' },
      { key: 'Esc / M / R', action: 'Pause / Mute / Restart' },
    ],
    saveKey: 'gamespark_haak_wasteland_save_v1',
    readProgress: makeSaveReader('gamespark_haak_wasteland_save_v1', 'Wasteland Zones Ready', 'Zone', 3),
  },
  {
    id: 'grayland-flight',
    title: 'Grayland: Noir Wings',
    shortTitle: 'Grayland',
    tagline: 'Flap and glide as a silhouetted bird through rainy neon-noir factories, dodging swaying cranes and shadow-crows for golden feathers.',
    description:
      'Take wing in a poignant silhouetted noir journey across rain-soaked twilight cities and neon-lit industrial smokestacks. Feel gentle, responsive wing-flap and glide physics as you weave past swaying cranes, sweeping factory lasers, and hostile shadow-crows—collecting luminous golden light feathers across 4 atmospheric zones to reunite with your partner bird.',
    genre: 'Endless & Flight',
    category: 'endless',
    accent: '#fde68a',
    accentSoft: 'rgba(253, 230, 138, 0.16)',
    version: '1.0.0',
    languages: ['EN'],
    playTime: '4–10 min',
    playUrl: './games/grayland-flight/index.html',
    orientation: 'landscape',
    coverUrl: './assets/covers/grayland-flight.jpg',
    apkUrl: null,
    apkName: null,
    apkSize: null,
    androidPkg: null,
    tags: ['Noir Bird Flight', 'Flap & Glide', '4 Zones', 'Golden Feathers'],
    highlights: [
      'Atmospheric rainy twilight skyline with neon factory lights & silhouette depth',
      'Silky responsive wing-flap & gentle glide physics tuned for 1-finger or keys',
      'Swaying cranes, laser grids & patrolling shadow-crows across 4 distinct zones',
      'Collect glowing golden feathers on your quest to reunite with your partner',
    ],
    controls: [
      { key: 'Tap / Space / ↑', action: 'Flap wings upward' },
      { key: 'Hold / ← →', action: 'Glide smoothly & adjust speed' },
      { key: 'Esc / P', action: 'Pause flight' },
      { key: 'M / R', action: 'Mute audio / Quick restart' },
    ],
    saveKey: 'gamespark_grayland_flight_save_v1',
    readProgress: makeSaveReader('gamespark_grayland_flight_save_v1', '4 Noir Zones Ready', 'Zone', 4),
  },
];

export function getAllGameSaveKeys() {
  const keys = [];
  const seen = new Set();
  for (const game of GAME_CATALOG) {
    if (game.saveKey && !seen.has(game.saveKey)) {
      seen.add(game.saveKey);
      keys.push(game.saveKey);
    }
    if (game.legacySaveKey && !seen.has(game.legacySaveKey)) {
      seen.add(game.legacySaveKey);
      keys.push(game.legacySaveKey);
    }
  }
  return keys;
}
