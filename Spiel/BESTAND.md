# Geprüfte Grundlage für den weiteren Nachbau

Quelle: der vom Nutzer bereitgestellte Ordner `C:\Users\apexl\Desktop\LegendsOfGlory_Extrakt`.

## Nutzbares Material

Der Ordner enthält rund 1,7 GB Dateien. Der GLB-Katalog in `models.json` erfasst mehr als 220 Modelle einschließlich einer ungewöhnlich benannten Datei `.glb`.

- Priscus, Magnus und Versus mit mehreren Körperstufen; außerdem weitere Charaktere des Fanprojekts.
- Zusammengefasste Charakterdateien mit Animationen `idle`, `walk`, `attack`, `dead`; teilweise zusätzliche Bewegungen.
- Gladius, Kriegs-Gladius/Gold-Gladius, Lanze, Kampfbeil, Cornu-Äxte, Knochenbrecher, Blutkeule, Falcata-Klinge, Barbarenschwert, Halbmond-Axt, Wuthammer und weitere Waffenvarianten.
- Kisten, Münzen, Tiere, Bäume, Steine, Krüge, Statuen/Säulen und Wände.
- Historisch angelehnte Lagergrafiken, Vorhänge, Navigationsleisten, Schaltflächen, Ausrüstungsfelder und Legierungsfelder.
- Audio, einzelne Videos sowie 3D-Lader und das Three.js-Laufzeitsystem.
- Der Arena-Client: etwa 3,47 MB JavaScript und über 70.000 Zeilen; zusätzlich HTML-Seiten und Nebenskripte.

Die GLB-Header, Animationsnamen und Erweiterungen wurden aus den Dateien gelesen. Eingebettete Bilder ausgewählter Figuren, Kisten, Bäume und Statuen wurden auf Dekodierbarkeit geprüft. Der Priscus-Viewer wurde im Browser mit sichtbarer Textur und auswählbarer Laufanimation geprüft.

## Konkrete Werte im gelieferten Client

Diese Werte sind für die gelieferte Legends-of-Glory-Fassung belegt. Ihre Übereinstimmung mit einem bestimmten früheren Bigpoint-Spielstand ist noch nicht bestätigt.

| Parameter | Im Extrakt hinterlegt |
|---|---|
| Nahkampfreichweite | 2,2 m |
| Fernkampfreichweite | 14 m |
| Speer-Wurfabstand in der Zeit | 1,5 s Abklingzeit |
| Kampfbeil-Wurfabstand in der Zeit | 1,2 s Abklingzeit |
| Kampfbeil-Projektiltempo | 22 |
| Gegner-Trefferabstand | 800 ms |
| Spezialfähigkeit | 60 s |
| Akute Stärke | Angriff ×2 |
| Magnus-Verteidigung | eingehender Schaden ×0,5 |
| Versus-Geschwindigkeit | Bewegung ×1,3; Angriff ×1,5 |
| Zinn-Legierung | Schaden ×2 |
| Feuer-Legierung | Schaden ×4 |
| Silberbonus je besiegtem Gegner | 9 % |
| Körperstufen im Lager | Usitatus, Validus, Robustus |

Die Lagerseite enthält außerdem konkrete Preis- und Haltbarkeitseinträge, aber nur für den zum Extraktionszeitpunkt angezeigten Zustand. Das ersetzt keine vollständigen Aufwertungstabellen.

## Fehlende Teile

1. PHP-Quellcode und Datenbank.
2. WebSocket-Serversimulation.
3. Originale Antworten von `get_level.php` mit vollständigen Arena-Platzierungen und Gegnereinstellungen.
4. Vollständige Inventar-, Preis- und Fortschrittstabellen aller Charaktere.
5. Einige erst dynamisch angeforderte JavaScript-Dateien und der Draco-Decoder.
6. Ein systematischer Abgleich des Fanprojekts mit dem historischen Bigpoint-Original.

Die Behauptung „alles ist jetzt exakt das Original“ wäre deshalb weiterhin nicht belegt. Die verfügbaren Assets und der Client ermöglichen aber eine wesentlich genauere Wiederherstellung als Zeichnungen nach kleinen Screenshots.
