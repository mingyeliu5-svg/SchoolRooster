
(() => {
  const API_URL = "/api/docenten";

  const docentForm = document.getElementById("docentForm");
  const docentFormTitel = document.getElementById("docentFormTitel");
  const voornaamInput = document.getElementById("voornaam");
  const achternaamInput = document.getElementById("achternaam");
  const emailInput = document.getElementById("email");
  const docentOpslaan = document.getElementById("docentOpslaan");
  const docentAnnuleren = document.getElementById("docentAnnuleren");

  const docentenTbody = document.getElementById("docentenTbody");
  const docentenAantal = document.getElementById("docentenAantal");
  const docentenLeeg = document.getElementById("docentenLeeg");
  const docentZoeken = document.getElementById("docentZoeken");

  const geselecteerdeDocentTekst = document.getElementById(
    "geselecteerdeDocentTekst"
  );
  const docentVakkenInhoud = document.getElementById(
    "docentVakkenInhoud"
  );
  const docentVakForm = document.getElementById("docentVakForm");
  const vakKiezen = document.getElementById("vakKiezen");
  const docentVakkenLijst = document.getElementById(
    "docentVakkenLijst"
  );

  let docenten = [];
  let vakken = [];
  let docentVakken = [];
  let lessen = [];

  let bewerkDocentId = null;
  let geselecteerdeDocentId = null;
  let aanvraagBezig = false;


  // ==========================================
  // HULPFUNCTIES
  // ==========================================

  function escapeHtml(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, (teken) => {
      const tekens = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      };

      return tekens[teken];
    });
  }

  function toonMelding(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      alert(`${titel}\n${bericht}`);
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
        resultaat.message || "Er is iets misgegaan."
      );
    }

    return resultaat;
  }

  function docentNaam(docent) {
    return `${docent.voornaam} ${docent.achternaam}`;
  }

  function vakkenVanDocent(docentId) {
    const gekoppeldeVakIds = docentVakken
      .filter((koppeling) => koppeling.docent_id === docentId)
      .map((koppeling) => koppeling.vak_id);

    return vakken.filter((vak) =>
      gekoppeldeVakIds.includes(vak.vak_id)
    );
  }

  function aantalLessenVanDocent(docentId) {
    return lessen.filter(
      (les) => les.docent_id === docentId
    ).length;
  }


  // ==========================================
  // GEGEVENS OPHALEN
  // ==========================================

  async function laadGegevens() {
    try {
      const resultaat = await apiAanvraag(`${API_URL}/opties`);

      docenten = resultaat.data.docenten || [];
      vakken = resultaat.data.vakken || [];
      docentVakken = resultaat.data.docentVakken || [];
      lessen = resultaat.data.lessen || [];

      toonDocenten();
      vulVakSelectie();

      if (geselecteerdeDocentId !== null) {
        const bestaatNog = docenten.some(
          (docent) => docent.docent_id === geselecteerdeDocentId
        );

        if (bestaatNog) {
          toonDocentVakken();
        } else {
          geselecteerdeDocentId = null;
          resetDocentVakken();
        }
      }

    } catch (error) {
      console.error("Fout bij laden docenten:", error);

      toonMelding(
        "Laden mislukt",
        error.message,
        "error"
      );

      docentenTbody.innerHTML = `
        <tr>
          <td colspan="4">De docenten konden niet worden geladen.</td>
        </tr>
      `;
    }
  }


  // ==========================================
  // DOCENTENOVERZICHT
  // ==========================================

  function toonDocenten() {
    const zoekterm = docentZoeken.value
      .trim()
      .toLowerCase();

    const gefilterdeDocenten = docenten.filter((docent) => {
      const volledigeNaam = docentNaam(docent).toLowerCase();
      const email = docent.email.toLowerCase();

      return (
        volledigeNaam.includes(zoekterm) ||
        email.includes(zoekterm)
      );
    });

    docentenAantal.textContent = docenten.length;

    docentenLeeg.hidden = gefilterdeDocenten.length > 0;

    if (gefilterdeDocenten.length === 0) {
      docentenTbody.innerHTML = "";
      return;
    }

    docentenTbody.innerHTML = gefilterdeDocenten.map((docent) => {
      const vakkenLijst = vakkenVanDocent(docent.docent_id);

      const vakNamen = vakkenLijst.length
        ? vakkenLijst.map((vak) => escapeHtml(vak.vaknaam)).join(", ")
        : "Nog geen vakken";

      const geselecteerd =
        docent.docent_id === geselecteerdeDocentId
          ? "docent-geselecteerd"
          : "";

      return `
        <tr class="${geselecteerd}">
          <td>
            <strong>${escapeHtml(docentNaam(docent))}</strong>
          </td>

          <td>${escapeHtml(docent.email)}</td>

          <td>${vakNamen}</td>

          <td>
            <div class="docent-actieknoppen">
              <button
                type="button"
                class="btn-secondary"
                data-actie="selecteer"
                data-id="${docent.docent_id}"
              >
                Vakken
              </button>

              <button
                type="button"
                class="btn-secondary"
                data-actie="wijzig"
                data-id="${docent.docent_id}"
              >
                Wijzig
              </button>

              <button
                type="button"
                class="btn-danger"
                data-actie="verwijder"
                data-id="${docent.docent_id}"
              >
                Verwijder
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }


  // ==========================================
  // DOCENT TOEVOEGEN / WIJZIGEN
  // ==========================================

  docentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (aanvraagBezig) return;

    const gegevens = {
      voornaam: voornaamInput.value.trim(),
      achternaam: achternaamInput.value.trim(),
      email: emailInput.value.trim()
    };

    const isWijzigen = bewerkDocentId !== null;

    const url = isWijzigen
      ? `${API_URL}/${bewerkDocentId}`
      : API_URL;

    try {
      aanvraagBezig = true;
      docentOpslaan.disabled = true;

      const resultaat = await apiAanvraag(url, {
        method: isWijzigen ? "PUT" : "POST",
        body: JSON.stringify(gegevens)
      });

      toonMelding(
        "Gelukt",
        resultaat.message || "De docent is opgeslagen."
      );

      resetDocentForm();
      await laadGegevens();

    } catch (error) {
      toonMelding(
        "Opslaan mislukt",
        error.message,
        "error"
      );
    } finally {
      aanvraagBezig = false;
      docentOpslaan.disabled = false;
    }
  });


  function startDocentWijzigen(docentId) {
    const docent = docenten.find(
      (item) => item.docent_id === docentId
    );

    if (!docent) return;

    bewerkDocentId = docentId;

    voornaamInput.value = docent.voornaam;
    achternaamInput.value = docent.achternaam;
    emailInput.value = docent.email;

    docentFormTitel.textContent = "Docent wijzigen";
    docentOpslaan.textContent = "Wijzigingen opslaan";
    docentAnnuleren.hidden = false;

    docentForm.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    voornaamInput.focus();
  }


  function resetDocentForm() {
    docentForm.reset();

    bewerkDocentId = null;

    docentFormTitel.textContent = "Nieuwe docent toevoegen";
    docentOpslaan.textContent = "Docent toevoegen";
    docentAnnuleren.hidden = true;
  }


  docentAnnuleren.addEventListener("click", resetDocentForm);


  // ==========================================
  // DOCENT VERWIJDEREN
  // ==========================================

  async function verwijderDocent(docentId) {
    const docent = docenten.find(
      (item) => item.docent_id === docentId
    );

    if (!docent) return;

    const aantalLessen = aantalLessenVanDocent(docentId);

    if (aantalLessen > 0) {
      toonMelding(
        "Docent kan niet worden verwijderd",
        `Deze docent geeft nog ${aantalLessen} les(sen). Wijzig of verwijder die lessen eerst.`,
        "error"
      );
      return;
    }

    const akkoord = confirm(
      `Weet je zeker dat je ${docentNaam(docent)} wilt verwijderen?\n\n` +
      "De koppelingen met vakken worden ook verwijderd."
    );

    if (!akkoord) return;

    try {
      const resultaat = await apiAanvraag(
        `${API_URL}/${docentId}`,
        { method: "DELETE" }
      );

      if (geselecteerdeDocentId === docentId) {
        geselecteerdeDocentId = null;
        resetDocentVakken();
      }

      if (bewerkDocentId === docentId) {
        resetDocentForm();
      }

      toonMelding(
        "Docent verwijderd",
        resultaat.message
      );

      await laadGegevens();

    } catch (error) {
      toonMelding(
        "Verwijderen mislukt",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // VAKSELECTIE
  // ==========================================

  function vulVakSelectie() {
    const gekoppeldeIds = geselecteerdeDocentId === null
      ? []
      : docentVakken
          .filter(
            (koppeling) =>
              koppeling.docent_id === geselecteerdeDocentId
          )
          .map((koppeling) => koppeling.vak_id);

    const beschikbareVakken = vakken.filter(
      (vak) => !gekoppeldeIds.includes(vak.vak_id)
    );

    vakKiezen.innerHTML = `
      <option value="">Kies een vak...</option>
      ${beschikbareVakken.map((vak) => `
        <option value="${vak.vak_id}">
          ${escapeHtml(vak.vaknaam)}
        </option>
      `).join("")}
    `;

    vakKiezen.disabled =
      geselecteerdeDocentId === null ||
      beschikbareVakken.length === 0;
  }


  // ==========================================
  // DOCENT SELECTEREN
  // ==========================================

  function selecteerDocent(docentId) {
    geselecteerdeDocentId = docentId;

    toonDocenten();
    toonDocentVakken();

    document.getElementById("docentVakkenPaneel")
      .scrollIntoView({
        behavior: "smooth",
        block: "nearest"
      });
  }


  function toonDocentVakken() {
    const docent = docenten.find(
      (item) => item.docent_id === geselecteerdeDocentId
    );

    if (!docent) {
      resetDocentVakken();
      return;
    }

    geselecteerdeDocentTekst.textContent =
      `Vakken van ${docentNaam(docent)}`;

    docentVakkenInhoud.hidden = false;

    const gekoppeldeVakken = vakkenVanDocent(
      geselecteerdeDocentId
    );

    if (gekoppeldeVakken.length === 0) {
      docentVakkenLijst.innerHTML = `
        <p>Deze docent heeft nog geen vakken.</p>
      `;
    } else {
      docentVakkenLijst.innerHTML = `
        <div class="docent-vak-tags">
          ${gekoppeldeVakken.map((vak) => `
            <div class="docent-vak-tag">
              <span>${escapeHtml(vak.vaknaam)}</span>

              <button
                type="button"
                data-actie="ontkoppel"
                data-id="${vak.vak_id}"
                aria-label="Ontkoppel ${escapeHtml(vak.vaknaam)}"
                title="Vak ontkoppelen"
              >
                ×
              </button>
            </div>
          `).join("")}
        </div>
      `;
    }

    vulVakSelectie();
  }


  function resetDocentVakken() {
    geselecteerdeDocentTekst.textContent =
      "Selecteer een docent in het overzicht om de vakken te beheren.";

    docentVakkenInhoud.hidden = true;
    docentVakkenLijst.innerHTML = "";
    vakKiezen.innerHTML = `
      <option value="">Kies een vak...</option>
    `;
  }


  // ==========================================
  // VAK AAN DOCENT KOPPELEN
  // ==========================================

  docentVakForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (geselecteerdeDocentId === null || aanvraagBezig) {
      return;
    }

    const vakId = Number(vakKiezen.value);

    if (!vakId) {
      toonMelding(
        "Geen vak gekozen",
        "Selecteer eerst een vak.",
        "error"
      );
      return;
    }

    try {
      aanvraagBezig = true;

      const resultaat = await apiAanvraag(
        `${API_URL}/${geselecteerdeDocentId}/vakken`,
        {
          method: "POST",
          body: JSON.stringify({ vak_id: vakId })
        }
      );

      toonMelding(
        "Vak gekoppeld",
        resultaat.message
      );

      await laadGegevens();

    } catch (error) {
      toonMelding(
        "Koppelen mislukt",
        error.message,
        "error"
      );
    } finally {
      aanvraagBezig = false;
    }
  });


  // ==========================================
  // VAK VAN DOCENT ONTKOPPELEN
  // ==========================================

  async function ontkoppelVak(vakId) {
    if (geselecteerdeDocentId === null) return;

    const vak = vakken.find(
      (item) => item.vak_id === vakId
    );

    if (!vak) return;

    const akkoord = confirm(
      `Weet je zeker dat je het vak ${vak.vaknaam} wilt ontkoppelen?`
    );

    if (!akkoord) return;

    try {
      const resultaat = await apiAanvraag(
        `${API_URL}/${geselecteerdeDocentId}/vakken/${vakId}`,
        { method: "DELETE" }
      );

      toonMelding(
        "Vak ontkoppeld",
        resultaat.message
      );

      await laadGegevens();

    } catch (error) {
      toonMelding(
        "Ontkoppelen mislukt",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // KLIKS IN DOCENTENOVERZICHT
  // ==========================================

  docentenTbody.addEventListener("click", (event) => {
    const knop = event.target.closest("button[data-actie]");

    if (!knop) return;

    const actie = knop.dataset.actie;
    const docentId = Number(knop.dataset.id);

    if (actie === "selecteer") {
      selecteerDocent(docentId);
    }

    if (actie === "wijzig") {
      startDocentWijzigen(docentId);
    }

    if (actie === "verwijder") {
      verwijderDocent(docentId);
    }
  });


  // ==========================================
  // KLIKS IN VAKKENLIJST
  // ==========================================

  docentVakkenLijst.addEventListener("click", (event) => {
    const knop = event.target.closest(
      'button[data-actie="ontkoppel"]'
    );

    if (!knop) return;

    ontkoppelVak(Number(knop.dataset.id));
  });


  // ==========================================
  // ZOEKEN
  // ==========================================

  docentZoeken.addEventListener("input", toonDocenten);


  // ==========================================
  // START
  // ==========================================

  laadGegevens();
})();
