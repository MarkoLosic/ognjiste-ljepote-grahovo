import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CyrillicText } from "./CyrillicText";
import { cyrillic, setLanguage } from "@/lib/language";

function Page({ text }: { text: string }) {
  return (
    <>
      <CyrillicText />
      <p data-testid="text">{text}</p>
      <p data-testid="visitor" translate="no">Hello from London</p>
      <input placeholder="Vaše ime" defaultValue="Marko" />
      <select aria-label="Selo" defaultValue="Peći">
        <option>Grahovo</option>
        <option>Peći</option>
      </select>
    </>
  );
}

describe("Ćirilica", () => {
  afterEach(() => act(() => setLanguage("bs")));

  it("preslovljava slova i digrafe", () => {
    expect(cyrillic("Njegova ljepota, Džep, LJUBAV i đak")).toBe("Његова љепота, Џеп, ЉУБАВ и ђак");
    expect(cyrillic("injekcija, konjunktura, nadživjeti")).toBe("инјекција, конјунктура, надживјети");
  });

  it("čuva nazive, jedinice i adrese", () => {
    for (const text of ["Facebook", "WhatsApp", "24 °C", "12 km/h", "GPX", "CC BY-SA 4.0", "XIX", "vas@email.com", "https://a.ba/selo", "www.ognjiste.com"])
      expect(cyrillic(text)).toBe(text);
    expect(cyrillic("Slanje e-maila")).toBe("Слање е-маила");
  });

  it("prati izmjene i vraća latinicu", async () => {
    const { rerender } = render(<Page text="Naša priča" />);
    act(() => setLanguage("sr"));
    const text = screen.getByTestId("text");
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(text.textContent).toBe("Наша прича");
    expect(screen.getByPlaceholderText("Ваше име")).toHaveProperty("value", "Marko");
    expect(screen.getByTestId("visitor").textContent).toBe("Hello from London");
    expect(select.value).toBe("Peći");
    expect(select.selectedOptions[0].text).toBe("Пећи");

    rerender(<Page text="Nova aktivnost" />);
    await waitFor(() => expect(text.textContent).toBe("Нова активност"));
    act(() => setLanguage("bs"));
    expect(text.textContent).toBe("Nova aktivnost");
    expect(screen.getByPlaceholderText("Vaše ime")).toBeTruthy();
    expect(select.selectedOptions[0].text).toBe("Peći");
  });
});
