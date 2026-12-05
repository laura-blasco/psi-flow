import { describe, expect, it } from "vitest";

import { findSamePatient, normalizeName } from "./paciente-rapida";
import { NEW_PATIENT, appointmentSchema } from "./schemas";

const base = { modality: "online", date: "2026-12-04", time: "14:00" };

describe("paciente nova na marcação", () => {
  it("'nova' no seletor não é paciente; o nome digitado basta", () => {
    const r = appointmentSchema.parse({ ...base, patientId: NEW_PATIENT, newPatientName: "  Júlia Prado " });
    expect(r.patientId).toBeNull();
    expect(r.newPatientName).toBe("Júlia Prado");
  });

  it("sem nome da nova paciente, pede paciente ou nome da avulsa", () => {
    const r = appointmentSchema.safeParse({ ...base, patientId: NEW_PATIENT, newPatientName: "   " });
    expect(r.success).toBe(false);
  });

  it("nome longo demais é recusado", () => {
    const r = appointmentSchema.safeParse({ ...base, patientId: NEW_PATIENT, newPatientName: "a".repeat(161) });
    expect(r.success).toBe(false);
  });

  it("id inválido continua recusado", () => {
    expect(appointmentSchema.safeParse({ ...base, patientId: "outra-coisa" }).success).toBe(false);
  });
});

describe("evitar paciente duplicada", () => {
  const patients = [
    { id: "1", name: "Júlia Prado" },
    { id: "2", name: "Ana  Lima" },
  ];

  it("ignora acentos, maiúsculas e espaços", () => {
    expect(normalizeName("  JULIA   prado ")).toBe("julia prado");
    expect(findSamePatient(patients, "julia prado")?.id).toBe("1");
    expect(findSamePatient(patients, "Ana Lima")?.id).toBe("2");
  });

  it("nome diferente ou curto demais não acusa", () => {
    expect(findSamePatient(patients, "Julia")).toBeNull();
    expect(findSamePatient(patients, "an")).toBeNull();
  });
});
