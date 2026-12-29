# Legends of Glory – lokale Arbeitsfassung

`Starten.cmd` doppelklicken. Der Browser öffnet die Lagerstätte automatisch. Das Serverfenster geöffnet lassen. Ein laufender lokaler Server wird wiederverwendet.

## Moderne Oberfläche

Die aktuelle UI-Auffrischung liegt in `gamer-theme.css` und wird über die gespeicherten Ansichten gelegt. Sie macht Rahmen, Panels, Tabs, Karten, Eingabefelder und Arena-HUD runder und lesbarer und passt die Lagerstätte bei schmalen Fenstern in die verfügbare Breite ein. Unten auf den Seiten gibt es den Umschalter „DESIGN: DUNKEL“ bzw. „DESIGN: HELL“; die Wahl bleibt im Browser gespeichert (`gamer-theme.js`). Rote Glut- und Funkenpartikel sind ausgeblendet. **Textur-, Modell-, Icon- und Kartenbilddateien wurden nicht geändert.** Bedienelemente, IDs, Klickabläufe, Kampfberechnung und Spielstand bleiben unverändert.

- [Lagerstätte](http://127.0.0.1:8766/index.php?page=lager)
- [Originalmarkt](http://127.0.0.1:8766/index.php?page=markt&cat=items)
- [Kampfplätze und Karten](http://127.0.0.1:8766/index.php?page=liga)
- [Originaler 3D-Editor](http://127.0.0.1:8766/index.php?page=editor&map=156)
- [Grundriss und Kartendaten](http://127.0.0.1:8766/index.php?page=editor&view=data&map=156)
- [Modellansicht](http://127.0.0.1:8766/viewer.html)

## Eingebunden

24 gesicherte Originalansichten liegen unter `original/`: Lagerstätte, acht Marktkategorien, Kampfplätze mit Clan-Ligen, Missionen und Turnier, Bank, Katakomben mit Profil-Unterseiten, Rangliste, Söldner, Feilschen, Nachrichten, Hilfe und Editor. Das Logo ist auf Wunsch entfernt. Die blaue Originalgestaltung und die originalen Markticons werden verwendet.

Der Händlerkatalog enthält 52 Ausrüstungs- und Itemangebote sowie vier Gladiatoren. Preise und Beschreibungen stammen aus den gespeicherten Seiten. Deren aktiver Rabatt wird berücksichtigt. Käufe, Inventar, Gürtelslots, Ausrüstungswechsel und ein Teil der Arena-Itemeffekte sind an die lokale Speicherung angeschlossen.

Bank: Gold-Silber-Tausch 1:10 und Gutscheine aus einer optionalen `vouchers.json`. Zahlungsanbieter sind nicht angeschlossen. Profiltext, Profilbildwahl und eine lokale Clangründung sind gespeichert. Nachrichten bleiben lokal; andere Live-Spieler sind nicht erreichbar.

Söldner: 1–72 Stunden, Kisten-/SP-Aufträge, Training und einmaliges Abholen. Vorschauformeln stammen aus der gespeicherten Seite; die tatsächliche serverseitige Zufallsverteilung ist nicht überliefert. Die vier Originalmissionen besitzen lokale Zielprüfung und einmalige Belohnung.

## Maps ändern

Sieben Original-Layouts der zugänglichen Liga 5 sind gesichert:

| ID | Name |
| --- | --- |
| 106 | Arena Mortiferum |
| 143 | Scylla’s Schlund |
| 144 | Arena Solis Invicti |
| 145 | Pulvis et Umbra |
| 156 | Locus Damnatorum |
| 157 | Pit of Orcus |
| 159 | Porta Libitinae |

Jede Karte enthält zehn Gegner und zwölf Kisten, Dekorationen, Bodenbilder, Wegbilder, Kollisionsmasken und Grenzen. Originale unter `captured/maps/` bleiben erhalten. Änderungen landen unter `map_copies/`, auch beim Speichern im originalen 3D-Editor.

Im 3D-Editor oben rechts die Karte wählen. Die ergänzende JSON-/Grundrissansicht ermöglicht auch Änderungen an Gegnern, Kisten und Grenzen. Vorschau verändert keinen Spielstand. Der normale Arenabesuch speichert Fortschritt.

Andere Ligen sind nicht enthalten: Der Live-Server verweigerte die getestete fremde Liga. Drei zusätzliche Modelle aus der Editorpalette waren am angegebenen Pfad nicht verfügbar; siehe `captured/asset-check.json`.

Die Arena-Auswahl verwendet dieselbe Liga und dieselben sieben Karten wie die lokale Karten-API. Ein Kartenwechsel aktualisiert auch die gespeicherte Karten-ID für Gegnerbelohnungen und die Adresse für erneutes Laden.

Die lokale Nahkampfberechnung stammt aus dem gelieferten Arena-JavaScript, einschließlich Zufallsanteil, Legierungen und kritischer Treffer. Im Browser wurde ein Treffer mit 2.838 Schaden und einer HP-Abnahme von 1.049.247 auf 1.046.409 nachgewiesen. Das belegt den lokalen Trefferpfad, aber keine Übereinstimmung mit allen Prüfungen des Originalservers. Der lokale Startcharakter ist Stufe 1; die gesicherten Liga-5-Gegner besitzen teilweise über eine Million HP. Die Karten und Gegnerwerte der Einstiegsliga fehlen noch. Werte wurden zur vermeintlichen Angleichung nicht heruntergesetzt.

## Speicherung und Grenzen

`savegame.json` enthält den Fortschritt. Für eine Sicherung diese Datei und `map_copies/` kopieren. Der Desktop-Extrakt wird nur gelesen. Der Server läuft auf `127.0.0.1`.

Dies ist eine Arbeitsfassung des gelieferten Legends-of-Glory-Clients. Originale Serverprogramme, Datenbank und WebSocket-Mehrspielerdienst fehlen. PvP, vollständige Clanverwaltung, laufende Auktionen und sämtliche exakten Kampf-/Wirtschaftsformeln sind noch nicht vollständig wiederhergestellt. Die Originalansichten allein belegen keine vollständige 1:1-Spielmechanik des alten Bigpoint-Spiels. Im gesicherten Live-Zustand waren Turnier und Auktionshaus geschlossen.

## Entwicklung

Start: `python server.py`. Anderer Extrakt: `python server.py --source "D:\Pfad\zum\Extrakt"`. Tests: `python -m unittest -v`.

`game.py` verwaltet den Spielstand; `original_pages.py` liefert Originalansichten; `original.js` verbindet Bedienelemente; `maps.py` trennt Originale und eigene Kopien; `editor_api.py` übersetzt das Format des Originaleditors. `prepare.py` erzeugt die lokale Kopie des Arena-Clients. Draco-Decoder inklusive Lizenz liegen unter `vendor/draco/`.
