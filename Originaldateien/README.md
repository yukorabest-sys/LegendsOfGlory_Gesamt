# Legends of Glory – Client-Extraktion (legendsofglory.de)

Stand: 28.12.2026 · Quelle: `https://legendsofglory.de` (Browser-Spiel, über die eigene, eingeloggte Sitzung in Opera abgerufen)

## Was hier drin ist

| Ordner/Datei | Inhalt |
|---|---|
| `pages/` | HTML der eingeloggten Spielseiten: `arena.html` (Arena-Client, ~700 KB inkl. Inline-JS/Config), `lager.html` (Lagerstätte/Konak, ~390 KB), `loader.html`, `charselect.html`, `root_public.html` |
| `site/public/` | Gespiegelte statische Dateien (543 Dateien, ~1,61 GB): 221 GLB-Modelle (1,44 GB), 163 PNG (105 MB), 47 WebP, 18 MP3 (47 MB), 30 JS, 15 CSS, 5 JSON, Terrain-Vorlagen/-Materialien, wenige MP4/WebM/GIF/SVG |
| `asset_manifest.json` | Liste der 508 statischen Dateien (URL, Größe, Content-Type) |
| `api_endpoints.txt` | PHP-Endpunkte & `page=…`-Seiten, die im Client vorkommen; WebSocket-URL |

Wichtigste Dateien:
- `site/public/assets/js/arena_game.js` – der eigentliche 3D-Arena-Client (ES-Modul, ~3,4 MB, ~71.000 Zeilen, unminifiziert): Three.js, GLTF/FBX-Loader, Skill-/Kampf-/Netzwerklogik.
- `site/public/assets/js/skills.js`, `arena_modals.js`, `arena_terrain.js`, `arena_glb_urls.js`, `arena_ws_config.js`, `asset_resolver.js`, `loader_preload.js`, `stat_glb_icons.js`, `arena_gif_texture.js`, `services` …
- `site/public/assets/vendor/three/` – Three.js (`three.module.js` + Loader/Utils wie `GLTFLoader`, `FBXLoader`, `SkeletonUtils`, `BufferGeometryUtils`, `fflate`, `DRACOLoader`, `TransformControls`).
- `site/public/assets/models/` – Spielfiguren (Priscus, Magnus, Valeria, Versus, Preafox … in Tiers/Animationen), Waffen, Kisten, Boss-Monster, Umgebung.
- `site/public/assets/images/`, `assets/sound/`, `assets/audio/`, `assets/img/`, `assets/terrain/` (Materialien + Vorlagen), `assets/textures/`.

## Technik-Überblick (aus dem Client abgeleitet)

- **Frontend:** PHP-gerenderte HTML-Seiten (`/public/index.php?page=…`, z. B. `lager`, `loader`, `arena`, `character_select`), viel Inline-JS + CSS; die Arena ist eine Three.js-ES-Modul-App.
- **Echtzeit-Arena:** eigener WebSocket-Server (`wss://legendsofglory.de/socket.io/`; laut Kommentar in `arena_ws_config.js` ein Go-WS-Server auf Port 3000 hinter Apache-Proxy).
- **APIs:** u. a. `api/gameloop.php`, `api/terrain.php`, `api/arena_ws_join_token.php`, `api/arena_net_speed.php`, `api/jackpot_battle_signup.php`, `api/weapon_attach_save.php`, `api/arena_hud_layout.php`, Chat-/Mod-Endpunkte (siehe `api_endpoints.txt`).
- **3D-Inhalte:** GLB-Modelle (Figuren mit Animationen: idle/walk/attack/dead/…), Terrain-Templates + Materialien, Texturen, Sounds; drei Sprachen (de/en/tr) in den JS-/HTML-Texten.

## Was NICHT extrahierbar war

- **PHP-Servercode** (`*.php` wird auf dem Server ausgeführt; der Browser bekommt nur HTML/JSON) – also keine Konten-, Shop-, Inventar- oder Kampf-Serverlogik.
- **Go-WebSocket-Server** (Arena-Simulation, Treffererkennung, Anti-Cheat) und **Datenbank**.
- Login-/Session-Cookies wurden nur zum Herunterladen benutzt und sind **nicht** in diesem Ordner gespeichert.

## Rechtlicher Hinweis

Code und Assets sind urheberrechtlich geschützt (Betreiber/Entwickler von Legends of Glory). Für ein eigenes Spiel: nur als Referenz/Lernmaterial nutzen oder Erlaubnis einholen bzw. Grafik, Code und Namen durch Eigenes ersetzen.

## Nächste Schritte (falls gewünscht)

- Lokalen Offline-Prototyp bauen: Three.js + Terrain + GLB-Modelle aus `site/public/` laden, Kamera/Steuerung, einfache Arena mit Bots (ohne Server).
- Bestimmte Systeme aus `arena_game.js` / `skills.js` / Seiten-Configs analysieren (Kampfwerte, Skills, Items, Preise, Gegnerlisten) und in lesbarer Form dokumentieren.
- Weitere Seiten/Ansichten über die laufende Opera-Sitzung nachziehen (z. B. Hilfe/Wiki, weitere Spielseiten), falls benötigt.
