import test from "node:test";
import assert from "node:assert/strict";
import * as rk from "../room-humidity-card.js";

const scale = { min: 30, medium: 60, max: 80 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test("absolute Feuchte entspricht Tabellenwerten", () => {
  near(rk.saturation(20), 17.3, 0.1);
  near(rk.saturation(0), 4.85, 0.05);
  near(rk.absoluteHumidity(20, 50), 8.65, 0.05);
});
test("Lüften: gleiche Luft ändert nichts, kalte Luft trocknet, Ergebnis ≤ 100", () => {
  near(rk.humidityAfterAiring(21, 21, 55), 55, 1e-9);
  assert.ok(rk.humidityAfterAiring(21, 3, 89) < 35);
  assert.equal(rk.humidityAfterAiring(10, 30, 90), 100);
});
test("Farbton an den Stützstellen und außerhalb", () => {
  assert.deepEqual([10, 30, 60, 80, 95].map((v) => rk.hueFor(v, scale)), [210, 210, 60, 0, 0]);
});
test("Balkenposition wird begrenzt", () => {
  assert.deepEqual([20, 30, 55, 80, 99].map((v) => rk.percent(v, scale)), [0, 0, 50, 100, 100]);
});
test("nicht verfügbare Werte werden nicht zu 0", () => {
  for (const state of ["unavailable", "unknown", ""]) assert.equal(rk.numeric({ state }), null);
  assert.equal(rk.numeric(undefined), null);
  assert.equal(rk.numeric({ state: "0" }), 0);
});
test("Fahrenheit wird umgerechnet", () => {
  near(rk.celsius({ state: "68", attributes: { unit_of_measurement: "°F" } }), 20, 1e-9);
});
test("Konfiguration wird geprüft", () => {
  const ok = { temperature: "sensor.t", humidity: "sensor.h" };
  assert.equal(rk.validate(ok).show_bar, true);
  assert.throws(() => rk.validate({ temperature: "sensor.t" }));
  assert.throws(() => rk.validate({ ...ok, outdoor_humidity: "sensor.o" }));
  assert.throws(() => rk.validate({ ...ok, min: 70 }));
});
