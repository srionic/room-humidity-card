# Room Humidity Card

Home-Assistant-Karte für Temperatur, relative und absolute Luftfeuchte eines Raums in einer Zeile.
Kommt ohne card-mod, decluttering-card und Thermal Comfort aus.

- **Farbiger Balken:** aktuelle relative Feuchte (blau = trocken, gelb = mittel, rot = feucht)
- **Grauer Balken:** relative Feuchte, die sich nach dem Lüften bei gleicher Raumtemperatur einstellen würde. Ist vom farbigen Balken nichts zu sehen, trocknet Lüften gerade nicht.
- **g/m³:** absolute Feuchte, aus Temperatur und relativer Feuchte berechnet (Magnus-Formel)

## Installation

- **Ab HA 2026.11:** Einstellungen → Marketplace → *Add from link* → URL dieses Repos (verbundenes GitHub-Konto nötig)
- **Bis HA 2026.10:** HACS → Benutzerdefinierte Repositories → URL, Typ *Dashboard*
- **Manuell:** `room-humidity-card.js` nach `/config/www/` kopieren und `/local/room-humidity-card.js?v=0.1.0` als Ressource vom Typ *JavaScript-Modul* eintragen. Bei jedem Update `v` erhöhen.

## Konfiguration

```yaml
type: custom:room-humidity-card
name: Küche
temperature: sensor.kuche_temperature
humidity: sensor.kuche_humidity
outdoor_temperature: sensor.aussen_temperature
outdoor_humidity: sensor.aussen_humidity
```

| Option | Standard | Bedeutung |
|---|---|---|
| `temperature` | Pflicht | Temperatursensor (°C oder °F) |
| `humidity` | Pflicht | Sensor für relative Feuchte |
| `name` | Name des Temperatursensors | Beschriftung |
| `outdoor_temperature`, `outdoor_humidity` | – | Außensensoren für den grauen Balken, nur zusammen |
| `show_bar` | `true` | Balken und Farben anzeigen |
| `min` / `medium` / `max` | `30` / `60` / `80` | Skala und Farbverlauf in % |

## Entwicklung

`npm test` prüft die Berechnungen. Für die Demo `python3 -m http.server` starten und `/demo/` öffnen.
