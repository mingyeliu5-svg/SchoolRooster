
(() => {
  "use strict";

  const API = "/api/toetsen";

  const form = document.getElementById("toetsForm");
  const formTitel = document.getElementById("toetsFormTitel");

  const toetsnaamInput = document.getElementById("toetsnaam");
  const klasSelect = document.getElementById("toetsKlas");
  const vakSelect = document.getElementById("toetsVak");
  const datumInput = document.getElementById("toetsDatum");
  const tijdInput = document.getElementById("toetsTijd");
  const omschrijvingInput = document.getElementById("toetsOmschrijving");

  const opslaanKnop = document.getElementById("toetsOpslaan");
  const annulerenKnop = document.getElementById("toetsAnnuleren");

  const toetsenTbody = document.getElementById("toetsenTbody");
  const toetsenAantal = document.getElementById("toetsenAantal");
  const toetsenLeeg = document.getElementById("toetsenLeeg");

  const filterKlas = document.getElementById("filterToetsKlas");
  const filterDatum = document.getElementById("filterToetsDatum");
  const zoekInput = document.getElementById("toetsZoeken");

  let toetsen = [];
  let klassen = [];
  let vakken = [];
  let wijzigToetsId = null;


  // ==========================================
  // HULPFUNCTIES
  // ==========================================

  function escapeHtml(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, teken => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[teken]);
  }


  function toonMelding(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      console[type === "error" ? "error" : "log"](
        `${titel}: ${bericht}`
      );
    }
  }


  async function apiAanvraag(url, opties = {}) {
    const response = await fetch(url, {
      ...opties,
      headers: {
        "Content-Type": "application/json",
        ...(opties.headers || {})
      }
    });

    const resultaat = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        resultaat.fout || "Er is iets misgegaan. Probeer het opnieuw."
      );
    }

    return resultaat;
  }


  function formatteerDatum(datum) {
    if (!datum) return "-";

    const [jaar, maand, dag] = datum.split("-").map(Number);

    const waarde = new Date(jaar, maand - 1, dag);

    return new Intl.DateTimeFormat("nl-NL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(waarde);
  }


  function formatteerTijd(tijd) {
    return tijd ? String(tijd).slice(0, 5) : "Niet opgegeven";
  }


  function relationNaam(relatie, veld) {
    if (Array.isArray(relatie)) {
      return relatie[0]?.[veld] || "";
    }

    return relatie?.[veld] || "";
  }


  // ==========================================
  // GEGEVENS OPHALEN
  // ==========================================

  async function laadGegevens() {
    try {
      const gegevens = await apiAanvraag(`${API}/opties`);

      toetsen = gegevens.toetsen || [];
      klassen = gegevens.klassen || [];
      vakken = gegevens.vakken || [];

      vulSelecties();
      toonToetsen();

    } catch (error) {
      console.error("Fout bij laden van toetsen:", error);

      toetsenTbody.innerHTML = `
        <tr>
          <td colspan="6">De toetsen konden niet worden geladen.</td>
        </tr>
      `;

      toonMelding("Fout", error.message, "error");
    }
  }


  function vulSelecties() {
    klasSelect.innerHTML = `
      <option value="">Klas selecteren...</option>
      ${klassen.map(klas => `
        <option value="${klas.klas_id}">
          ${escapeHtml(klas.klasnaam)}
        </option>
      `).join("")}
    `;

    vakSelect.innerHTML = `
      <option value="">Vak selecteren...</option>
      ${vakken.map(vak => `
        <option value="${vak.vak_id}">
          ${escapeHtml(vak.vaknaam)}
        </option>
      `).join("")}
    `;

    const huidigeFilter = filterKlas.value;

    filterKlas.innerHTML = `
      <option value="">Alle klassen</option>
      ${klassen.map(klas => `
        <option value="${klas.klas_id}">
          ${escapeHtml(klas.klasnaam)}
        </option>
      `).join("")}
    `;

    filterKlas.value = huidigeFilter;
  }


  // ==========================================
  // TOETSEN WEERGEVEN
  // ==========================================

  function toonToetsen() {
    const zoekterm = zoekInput.value.trim().toLowerCase();
    const gekozenKlas = filterKlas.value;
    const gekozenDatum = filterDatum.value;

    const gefilterdeToetsen = toetsen.filter(toets => {
      const klasnaam = relationNaam(toets.klas, "klasnaam");
      const vaknaam = relationNaam(toets.vak, "vaknaam");

      const zoektekst = [
        toets.toetsnaam,
        klasnaam,
        vaknaam
      ].join(" ").toLowerCase();

      const voldoetAanZoeken = zoektekst.includes(zoekterm);

      const voldoetAanKlas =
        !gekozenKlas || String(toets.klas_id) === gekozenKlas;

      const voldoetAanDatum =
        !gekozenDatum || toets.toetsdatum === gekozenDatum;

      return voldoetAanZoeken &&
        voldoetAanKlas &&
        voldoetAanDatum;
    });

    gefilterdeToetsen.sort((a, b) => {
      const datumVergelijking = a.toetsdatum.localeCompare(b.toetsdatum);

      if (datumVergelijking !== 0) {
        return datumVergelijking;
      }

      return String(a.toetstijd || "").localeCompare(
        String(b.toetstijd || "")
      );
    });

    toetsenAantal.textContent =
      `${gefilterdeToetsen.length} ${
        gefilterdeToetsen.length === 1 ? "toets" : "toetsen"
      }`;

    toetsenLeeg.hidden = gefilterdeToetsen.length > 0;
    toetsenTbody.innerHTML = "";

    if (gefilterdeToetsen.length === 0) {
      return;
    }

    toetsenTbody.innerHTML = gefilterdeToetsen.map(toets => {
      const klasnaam = relationNaam(toets.klas, "klasnaam");
      const vaknaam = relationNaam(toets.vak, "vaknaam");

      return `
        <tr>
          <td>${escapeHtml(formatteerDatum(toets.toetsdatum))}</td>
          <td>${escapeHtml(formatteerTijd(toets.toetstijd))}</td>
          <td>${escapeHtml(klasnaam)}</td>
          <td>${escapeHtml(vaknaam)}</td>
          <td>${escapeHtml(toets.toetsnaam)}</td>
          <td>
            <div class="toets-actieknoppen">
              <button
                type="button"
                class="toets-actie wijzigen"
                data-actie="wijzigen"
                data-id="${toets.toets_id}"
              >
                Wijzigen
              </button>

              <button
                type="button"
                class="toets-actie verwijderen"
                data-actie="verwijderen"
                data-id="${toets.toets_id}"
              >
                Verwijderen
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }


  // ==========================================
  // TOETS TOEVOEGEN / WIJZIGEN
  // ==========================================

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const gegevens = {
      toetsnaam: toetsnaamInput.value.trim(),
      klas_id: klasSelect.value,
      vak_id: vakSelect.value,
      toetsdatum: datumInput.value,
      toetstijd: tijdInput.value && tijdInput.value !== "00:00"
          ? tijdInput.value
          : null,
      omschrijving: omschrijvingInput.value.trim()
    };

    if (
      !gegevens.toetsnaam ||
      !gegevens.klas_id ||
      !gegevens.vak_id ||
      !gegevens.toetsdatum
    ) {
      toonMelding(
        "Niet alles ingevuld",
        "Vul de naam, klas, het vak en de datum in.",
        "error"
      );
      return;
    }

    opslaanKnop.disabled = true;

    try {
      if (wijzigToetsId) {
        await apiAanvraag(`${API}/${wijzigToetsId}`, {
          method: "PUT",
          body: JSON.stringify(gegevens)
        });

        toonMelding(
          "Toets gewijzigd",
          "De toetsgegevens zijn bijgewerkt."
        );

      } else {
        await apiAanvraag(API, {
          method: "POST",
          body: JSON.stringify(gegevens)
        });

        toonMelding(
          "Toets toegevoegd",
          "De nieuwe toets is opgeslagen."
        );
      }

      resetFormulier();
      await laadGegevens();

    } catch (error) {
      console.error("Fout bij opslaan toets:", error);
      toonMelding("Opslaan mislukt", error.message, "error");

    } finally {
      opslaanKnop.disabled = false;
    }
  });


  // ==========================================
  // WIJZIGEN / VERWIJDEREN
  // ==========================================

  toetsenTbody.addEventListener("click", async event => {
    const knop = event.target.closest("button[data-actie]");

    if (!knop) return;

    const toetsId = Number(knop.dataset.id);
    const actie = knop.dataset.actie;

    const toets = toetsen.find(item => item.toets_id === toetsId);

    if (!toets) return;

    if (actie === "wijzigen") {
      vulFormulierVoorWijzigen(toets);
    }

    if (actie === "verwijderen") {
      await verwijderToets(toets);
    }
  });


  function vulFormulierVoorWijzigen(toets) {
    wijzigToetsId = toets.toets_id;

    toetsnaamInput.value = toets.toetsnaam || "";
    klasSelect.value = String(toets.klas_id);
    vakSelect.value = String(toets.vak_id);
    datumInput.value = toets.toetsdatum || "";
    tijdInput.value = toets.toetstijd
      ? String(toets.toetstijd).slice(0, 5)
      : "";
    omschrijvingInput.value = toets.omschrijving || "";

    formTitel.textContent = "Toets wijzigen";
    opslaanKnop.textContent = "Wijzigingen opslaan";
    annulerenKnop.hidden = false;

    form.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }


  async function verwijderToets(toets) {
    const bevestiging = window.confirm(
      `Weet je zeker dat je de toets "${toets.toetsnaam}" wilt verwijderen?`
    );

    if (!bevestiging) return;

    try {
      await apiAanvraag(`${API}/${toets.toets_id}`, {
        method: "DELETE"
      });

      if (wijzigToetsId === toets.toets_id) {
        resetFormulier();
      }

      toonMelding(
        "Toets verwijderd",
        "De toets is uit het overzicht verwijderd."
      );

      await laadGegevens();

    } catch (error) {
      console.error("Fout bij verwijderen toets:", error);
      toonMelding("Verwijderen mislukt", error.message, "error");
    }
  }


  // ==========================================
  // FORMULIER RESETTEN
  // ==========================================

  function resetFormulier() {
    form.reset();

    wijzigToetsId = null;

    formTitel.textContent = "Nieuwe toets toevoegen";
    opslaanKnop.textContent = "Toets toevoegen";

    annulerenKnop.hidden = true;
  }


  annulerenKnop.addEventListener("click", resetFormulier);


  // ==========================================
  // FILTERS
  // ==========================================

  filterKlas.addEventListener("change", toonToetsen);
  filterDatum.addEventListener("change", toonToetsen);

  zoekInput.addEventListener("input", toonToetsen);


  // ==========================================
  // START
  // ==========================================

  laadGegevens();

})();
