import test from "node:test"
import assert from "node:assert/strict"
import { expiryDate, validity } from "../lib/certificate-dates.ts"

test("calcula meses calendario en finales de mes y años bisiestos", () => {
  assert.equal(expiryDate("2026-11-28", "porte_civil"), "2027-01-28")
  assert.equal(expiryDate("2026-12-31", "porte_civil"), "2027-02-28")
  assert.equal(expiryDate("2024-02-29", "seguridad_privada"), "2025-02-28")
  assert.equal(expiryDate("2023-02-28", "seguridad_privada"), "2024-02-28")
})

test("incluye el día de vencimiento y separa el estado archivado", () => {
  assert.equal(validity("2026-11-28", false, "2026-11-28"), "Próximo a vencer")
  assert.equal(validity("2026-11-27", false, "2026-11-28"), "Vencido")
  assert.equal(validity("2026-12-14", false, "2026-11-28"), "Vigente")
  assert.equal(validity("2026-12-13", false, "2026-11-28"), "Próximo a vencer")
  assert.equal(validity("2026-12-14", true, "2026-11-28"), "Archivado")
})
