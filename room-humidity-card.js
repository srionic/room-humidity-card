/* room-humidity-card – Temperatur, relative und absolute Luftfeuchte in einer Zeile */
export const VERSION = "0.1.0";

const DEFAULTS = { show_bar: true, min: 30, medium: 60, max: 80 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Sättigungsmenge in g/m³ bei Temperatur t in °C (Magnus-Formel). */
export function saturation(t) {
  const pressure = 6.112 * Math.exp((17.62 * t) / (243.12 + t));
  return (216.7 * pressure) / (273.15 + t);
}

/** Absolute Feuchte in g/m³ aus °C und % rel. Feuchte. */
export const absoluteHumidity = (t, rh) => (rh / 100) * saturation(t);

/** Rel. Feuchte, die sich nach dem Lüften bei gleicher Raumtemperatur einstellt. */
export const humidityAfterAiring = (tIn, tOut, rhOut) =>
  clamp((absoluteHumidity(tOut, rhOut) / saturation(tIn)) * 100, 0, 100);

/** Blau (min) → Gelb (medium) → Rot (max). */
export function hueFor(value, { min, medium, max }) {
  const hue =
    value <= medium
      ? 210 - ((value - min) / (medium - min)) * 150
      : 60 - ((value - medium) / (max - medium)) * 60;
  return clamp(hue, 0, 210);
}

export const percent = (value, { min, max }) => clamp(((value - min) / (max - min)) * 100, 0, 100);

/** Messwert als Zahl, sonst null (fehlt, unavailable, unknown). */
export function numeric(stateObj) {
  const raw = stateObj?.state;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function celsius(stateObj) {
  const value = numeric(stateObj);
  if (value === null) return null;
  return stateObj.attributes?.unit_of_measurement === "°F" ? ((value - 32) * 5) / 9 : value;
}

export function validate(config) {
  for (const key of ["temperature", "humidity"]) {
    if (!config?.[key]) throw new Error(`room-humidity-card: "${key}" fehlt`);
  }
  if (Boolean(config.outdoor_temperature) !== Boolean(config.outdoor_humidity)) {
    throw new Error('room-humidity-card: "outdoor_temperature" und "outdoor_humidity" nur zusammen angeben');
  }
  const merged = { ...DEFAULTS, ...config };
  if (!(merged.min < merged.medium && merged.medium < merged.max)) {
    throw new Error("room-humidity-card: es muss min < medium < max gelten");
  }
  return merged;
}

function formatNumber(value, locale) {
  const byFormat = { comma_decimal: "en-US", decimal_comma: "de", space_comma: "fr", quote_decimal: "de-CH", none: "en-US" };
  const format = locale?.number_format;
  const lang = format === "system" ? undefined : byFormat[format] ?? locale?.language;
  return new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

const TEMPLATE = `
<style>
  :host { display: block; height: 100%; container-type: inline-size; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ha-section-grid-column-gap, 8px); height: 100%; }
  ha-card {
    display: flex; align-items: center; gap: 10px; box-sizing: border-box;
    height: 100%; min-height: 56px; padding: 0 12px; overflow: hidden; cursor: pointer;
    line-height: 1.2; color: var(--primary-text-color);
  }
  ha-card:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  ha-icon { flex: none; color: var(--state-icon-color, var(--primary-color)); --mdc-icon-size: 24px; }
  .humidity ha-icon { --mdc-icon-size: 20px; }
  .main { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 18px; }
  .humidity .main { flex: 1 0 auto; }
  .side { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; font-weight: 500; color: var(--secondary-text-color); }
  .humidity.bar {
    border-left: 2px solid hsl(var(--rk-hue), 70%, 50%);
    background: linear-gradient(90deg,
      rgba(127, 127, 127, 0.4) 0 var(--rk-target),
      hsla(var(--rk-hue), 70%, 50%, 0.2) var(--rk-target) var(--rk-value),
      transparent var(--rk-value)
    ) border-box no-repeat, var(--ha-card-background, var(--card-background-color));
  }
  @container (max-width: 360px) {
    ha-card { gap: 6px; padding: 0 8px; }
    .main { font-size: 16px; }
    .side { font-size: 13px; }
  }
  .humidity.bar ha-icon { color: hsl(var(--rk-hue), 70%, 50%); }
</style>
<div class="row">
  <ha-card class="temperature" role="button" tabindex="0">
    <ha-icon icon="mdi:thermometer"></ha-icon><span class="main"></span><span class="side"></span>
  </ha-card>
  <ha-card class="humidity" role="button" tabindex="0">
    <ha-icon icon="mdi:water-percent"></ha-icon><span class="main"></span><span class="side"></span>
  </ha-card>
</div>`;

const TEXT = {
  de: {
    name: "Name", temperature: "Temperatur", humidity: "Relative Luftfeuchte",
    outdoor_temperature: "Außentemperatur", outdoor_humidity: "Rel. Luftfeuchte außen",
    show_bar: "Farbigen Balken anzeigen",
    min: "Minimum (blau)", medium: "Mitte (gelb)", max: "Maximum (rot)",
    help: "Für den grauen Balken: rel. Feuchte nach dem Lüften. Beide Außensensoren angeben.",
  },
  en: {
    name: "Name", temperature: "Temperature", humidity: "Relative humidity",
    outdoor_temperature: "Outdoor temperature", outdoor_humidity: "Outdoor relative humidity",
    show_bar: "Show coloured bar",
    min: "Minimum (blue)", medium: "Medium (yellow)", max: "Maximum (red)",
    help: "For the grey bar: relative humidity after airing. Set both outdoor sensors.",
  },
};
const text = (key) => {
  const lang = document.querySelector("home-assistant")?.hass?.language ?? navigator.language;
  return TEXT[lang?.startsWith("de") ? "de" : "en"][key];
};

const Base = globalThis.HTMLElement ?? class {};

export class RoomHumidityCard extends Base {
  static getStubConfig(hass, entities = []) {
    const find = (cls) =>
      entities.find((id) => id.startsWith("sensor.") && hass.states[id]?.attributes.device_class === cls) ??
      Object.keys(hass.states).find((id) => id.startsWith("sensor.") && hass.states[id].attributes.device_class === cls) ?? "";
    return { temperature: find("temperature"), humidity: find("humidity") };
  }

  static getConfigForm() {
    const sensor = (name, cls, required = false) => ({
      name, required, selector: { entity: { domain: "sensor", device_class: cls } },
    });
    const number = (name) => ({ name, default: DEFAULTS[name], selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } });
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        sensor("temperature", "temperature", true),
        sensor("humidity", "humidity", true),
        sensor("outdoor_temperature", "temperature"),
        sensor("outdoor_humidity", "humidity"),
        { name: "show_bar", default: true, selector: { boolean: {} } },
        { type: "grid", name: "", schema: [number("min"), number("medium"), number("max")] },
      ],
      computeLabel: (field) => text(field.name),
      computeHelper: (field) => (field.name === "outdoor_temperature" ? text("help") : undefined),
    };
  }

  setConfig(config) {
    this._config = validate(config);
    this._seen = undefined;
    if (!this.shadowRoot) this._build();
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._render();
  }

  getCardSize() { return 1; }
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6, min_rows: 1 }; }

  _build() {
    this.attachShadow({ mode: "open" }).innerHTML = TEMPLATE;
    this._parts = {};
    for (const key of ["temperature", "humidity"]) {
      const card = this.shadowRoot.querySelector(`.${key}`);
      this._parts[key] = { card, main: card.querySelector(".main"), side: card.querySelector(".side") };
      const open = () => this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: true, composed: true, detail: { entityId: this._config[key] },
      }));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); }
      });
    }
  }

  _render() {
    const { _config: c, _hass: hass } = this;
    const [temp, hum, tempOut, humOut] =
      [c.temperature, c.humidity, c.outdoor_temperature, c.outdoor_humidity].map((id) => hass.states[id]);

    // hass wird bei jeder Zustandsänderung im System gesetzt: nur bei eigenen Änderungen zeichnen
    const seen = [temp, hum, tempOut, humOut, hass.locale, hass.formatEntityState];
    if (this._seen?.every((value, i) => value === seen[i])) return;
    this._seen = seen;

    const show = (obj) => (obj ? hass.formatEntityState?.(obj) ?? `${obj.state} ${obj.attributes.unit_of_measurement ?? ""}` : "–");
    const { temperature, humidity } = this._parts;
    const name = c.name ?? temp?.attributes.friendly_name ?? c.temperature;
    temperature.main.textContent = name;
    temperature.side.textContent = show(temp);
    humidity.main.textContent = show(hum);

    const t = celsius(temp), rh = numeric(hum), tOut = celsius(tempOut), rhOut = numeric(humOut);
    const absolute = t !== null && rh !== null ? `${formatNumber(absoluteHumidity(t, rh), hass.locale)} g/m³` : "";
    humidity.side.textContent = absolute;
    temperature.card.setAttribute("aria-label", `${name}: ${show(temp)}`);
    humidity.card.setAttribute("aria-label", `${name}: ${show(hum)}${absolute && `, ${absolute}`}`);

    const bar = c.show_bar && rh !== null;
    humidity.card.classList.toggle("bar", bar);
    if (!bar) return;
    const target = t !== null && tOut !== null && rhOut !== null ? percent(humidityAfterAiring(t, tOut, rhOut), c) : 0;
    humidity.card.style.setProperty("--rk-hue", hueFor(rh, c));
    humidity.card.style.setProperty("--rk-target", `${target}%`);
    humidity.card.style.setProperty("--rk-value", `${percent(rh, c)}%`);
  }
}

if (globalThis.customElements && !customElements.get("room-humidity-card")) {
  customElements.define("room-humidity-card", RoomHumidityCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "room-humidity-card", name: "Room Humidity",
    description: "Temperatur, relative und absolute Luftfeuchte mit Lüftungs-Balken", preview: true,
  });
}
