import { describe, expect, it } from "vitest";

import { camposPendentes, type Responsavel } from "./responsavel";

const completo: Responsavel = {
  nome: "Fulana de Tal",
  documento: "000.000.000-00",
  endereco: "Rua Exemplo, 1, São Paulo/SP",
  emailContato: "contato@exemplo.com",
  encarregadoNome: "Fulana de Tal",
  encarregadoEmail: "privacidade@exemplo.com",
};

describe("camposPendentes", () => {
  it("não aponta nada quando tudo está preenchido", () => {
    expect(camposPendentes(completo)).toEqual([]);
  });

  it("aponta campos nulos ou só com espaços, na ordem dos rótulos", () => {
    expect(camposPendentes({ ...completo, encarregadoEmail: null, documento: "   " })).toEqual([
      "documento",
      "encarregadoEmail",
    ]);
  });
});
