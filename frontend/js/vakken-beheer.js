
(() => {
  "use strict";

  // ==========================================
  // 1. HTML-ELEMENTEN
  // ==========================================

  const vakForm = document.getElementById("vakForm");
  const vaknaamInput = document.getElementById("vaknaam");
  const vakOpslaan = document.getElementById("vakOpslaan");
  const vakAnnuleren = document.getElementById("vakAnnuleren");

  const vakkenTbody = document.getElementById("vakkenTbody");
  const vakkenAantal = document.getElementById("vakkenAantal");

  const beheerVakSelect = document.getElementById("beheerVakSelect");

  const docentVakForm = document.getElementById("docentVakForm");
  const docentKies = document.getElementById("docentKies");
  const docentKoppelen = document.getElementById("docentKoppelen");
  const docentVakkenTbody = document.getElementById("docentVakkenTbody");

  const leerlingVakForm = document.getElementById("leerlingVakForm");
  const leerlingKlasFilter = document.getElementById("leerlingKlasFilter");
  const leerlingKies = document.getElementById("leerlingKies");
  const leerlingKoppelen = document.getElementById("leerlingKoppelen");
  const leerlingVakkenTbody = document.getElementById("leerlingVakkenTbody");

  const elementen = [
    vakForm,
    vaknaamInput,
    vakOpslaan,
    vakAnnuleren,
    vakkenTbody,
    vakkenAantal,
    beheerVakSelect,
    docentVakForm,
    docentKies,
    docentKoppelen,
    docentVakkenTbody,
    leerlingVakForm,
    leerlingKlasFilter,
    leerlingKies,
    leerlingKoppelen,
    leerlingVakkenTbody
  ];

  if (elementen.some((element) => !element)) {
    console.error("Vakkenbeheer: HTML-elementen ontbreken.");
    return;
  }


  // ==========================================
  // 2. VARIABELEN
  // ==========================================

  let vakken = [];
  let docenten = [];
  let leerlingen = [];
  let klassen = [];

  let docentVakken = [];
  let leerlingVakken = [];

  let editingVakId = null;
  let gegevensGeladen = false;
  let aanvraagBezig = false;


  // ==========================================
  // 3. ALGEMENE FUNCTIES
  // ==========================================

  function toast(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      console.warn(
        "Meldingssysteem is niet geladen:",
        titel,
        bericht
      );

      window.alert(`${titel}\n\n${bericht}`);
    }
  }


  function maakCel(tekst) {
    const cel = document.createElement("td");

    cel.textContent =
      tekst !== null && tekst !== undefined && tekst !== ""
        ? String(tekst)
        : "—";

    return cel;
  }


  function maakKnop(tekst, actie, id, className) {
    const knop = document.createElement("button");

    knop.type = "button";
    knop.textContent = tekst;
    knop.dataset.action = actie;
    knop.dataset.id = id;
    knop.className = className;

    return knop;
  }


  function maakLegeRij(tekst, aantalKolommen) {
    const rij = document.createElement("tr");
    const cel = maakCel(tekst);

    cel.colSpan = aantalKolommen;

    rij.appendChild(cel);

    return rij;
  }


  function vulSelect(select, items, idVeld, tekstFunctie, placeholder) {
    select.replaceChildren();

    const eerste = document.createElement("option");

    eerste.value = "";
    eerste.textContent = placeholder;

    select.appendChild(eerste);

    items.forEach((item) => {
      const optie = document.createElement("option");

      optie.value = item[idVeld];
      optie.textContent = tekstFunctie(item);

      select.appendChild(optie);
    });
  }


  function huidigeVakId() {
    return Number(beheerVakSelect.value) || null;
  }


  // ==========================================
  // 4. API-FUNCTIE
  // ==========================================

  async function api(url, opties = {}) {
    const response = await fetch(url, opties);

    let resultaat;

    try {
      resultaat = await response.json();
    } catch (error) {
      throw new Error(
        "De server heeft geen geldig JSON-antwoord teruggestuurd."
      );
    }

    if (!response.ok || resultaat?.success === false) {
      throw new Error(
        resultaat?.message ||
        resultaat?.fout ||
        resultaat?.bericht ||
        "Er is iets misgegaan."
      );
    }

    if (
      resultaat &&
      resultaat.success === true &&
      Object.prototype.hasOwnProperty.call(resultaat, "data")
    ) {
      return {
        ...resultaat,
        data: resultaat.data
      };
    }

    return {
      success: true,
      data: resultaat,
      message: resultaat?.message || resultaat?.bericht || ""
    };
  }


  // ==========================================
  // 5. ALLE GEGEVENS LADEN
  // ==========================================

  async function laadGegevens(voorkeurVakId = null) {
    try {
      aanvraagBezig = true;

      vakkenTbody.replaceChildren();

      const resultaat = await api("/api/vakken/opties");
      const gegevens = resultaat.data;

      if (!gegevens || typeof gegevens !== "object") {
        throw new Error(
          "De server heeft geen geldige gegevens teruggestuurd."
        );
      }

      vakken = Array.isArray(gegevens.vakken)
        ? gegevens.vakken
        : [];

      docenten = Array.isArray(gegevens.docenten)
        ? gegevens.docenten
        : [];

      leerlingen = Array.isArray(gegevens.leerlingen)
        ? gegevens.leerlingen
        : [];

      klassen = Array.isArray(gegevens.klassen)
        ? gegevens.klassen
        : [];

      docentVakken = Array.isArray(gegevens.docentVakken)
        ? gegevens.docentVakken
        : [];

      leerlingVakken = Array.isArray(gegevens.leerlingVakken)
        ? gegevens.leerlingVakken
        : [];

      gegevensGeladen = true;

      const vorigVak = voorkeurVakId || huidigeVakId();

      vulSelect(
        beheerVakSelect,
        vakken,
        "vak_id",
        (vak) => vak.vaknaam,
        "Selecteer een vak"
      );

      vulSelect(
        leerlingKlasFilter,
        klassen,
        "klas_id",
        (klas) => klas.klasnaam,
        "Alle klassen"
      );

      if (
        vorigVak &&
        vakken.some(
          (vak) => Number(vak.vak_id) === Number(vorigVak)
        )
      ) {
        beheerVakSelect.value = String(vorigVak);
      } else if (vakken.length > 0) {
        beheerVakSelect.value = String(vakken[0].vak_id);
      }

      vulVakkenTabel();
      vulKoppelingen();

    } catch (error) {
      gegevensGeladen = false;

      toast(
        "Vakken laden mislukt",
        error.message,
        "error"
      );

      console.error("Fout bij laden van vakken:", error);

    } finally {
      aanvraagBezig = false;
    }
  }


  // ==========================================
  // 6. VAKKENOVERZICHT TONEN
  // ==========================================

  function vulVakkenTabel() {
    vakkenTbody.replaceChildren();

    vakkenAantal.textContent =
      `${vakken.length} vakken in totaal`;

    if (vakken.length === 0) {
      vakkenTbody.appendChild(
        maakLegeRij(
          "Er zijn nog geen vakken aangemaakt.",
          3
        )
      );

      return;
    }

    vakken.forEach((vak) => {
      const rij = document.createElement("tr");

      rij.appendChild(maakCel(vak.vak_id));
      rij.appendChild(maakCel(vak.vaknaam));

      const actieCel = document.createElement("td");
      actieCel.className = "vak-acties";

      const wijzigen = maakKnop(
        "Wijzigen",
        "edit-vak",
        vak.vak_id,
        "les-actie-wijzigen"
      );

      const verwijderen = maakKnop(
        "Verwijderen",
        "delete-vak",
        vak.vak_id,
        "les-actie-verwijderen"
      );

      actieCel.append(wijzigen, verwijderen);
      rij.appendChild(actieCel);

      vakkenTbody.appendChild(rij);
    });
  }


  // ==========================================
  // 7. VAK TOEVOEGEN OF WIJZIGEN
  // ==========================================

  function resetVakForm() {
    editingVakId = null;

    vakForm.reset();

    vakOpslaan.textContent = "Vak toevoegen";
    vakAnnuleren.hidden = true;
  }


  function startVakWijzigen(vakId) {
    const vak = vakken.find(
      (item) => Number(item.vak_id) === Number(vakId)
    );

    if (!vak) return;

    editingVakId = Number(vakId);
    vaknaamInput.value = vak.vaknaam;

    vakOpslaan.textContent = "Wijzigingen opslaan";
    vakAnnuleren.hidden = false;

    vaknaamInput.focus();

    vakForm.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }


  vakForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!vakForm.reportValidity() || aanvraagBezig) return;

    const naam = vaknaamInput.value.trim();

    if (!naam) return;

    aanvraagBezig = true;
    vakOpslaan.disabled = true;

    const isWijzigen = editingVakId !== null;

    try {
      const url = isWijzigen
        ? `/api/vakken/${editingVakId}`
        : "/api/vakken";

      const resultaat = await api(url, {
        method: isWijzigen ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          vaknaam: naam
        })
      });

      const nieuwVakId =
        resultaat.data?.vak_id || huidigeVakId();

      resetVakForm();

      await laadGegevens(nieuwVakId);

      toast(
        isWijzigen ? "Vak gewijzigd!" : "Vak toegevoegd!",
        `Het vak ${naam} is succesvol opgeslagen.`,
        "success"
      );

    } catch (error) {
      console.error("Vak opslaan:", error);

      toast(
        isWijzigen
          ? "Vak wijzigen mislukt"
          : "Vak toevoegen mislukt",
        error.message,
        "error"
      );

    } finally {
      aanvraagBezig = false;
      vakOpslaan.disabled = false;
    }
  });


  vakAnnuleren.addEventListener("click", resetVakForm);


  // ==========================================
  // 8. VAK VERWIJDEREN
  // ==========================================

  async function verwijderVak(vakId) {
    const vak = vakken.find(
      (item) => Number(item.vak_id) === Number(vakId)
    );

    if (!vak) return;

    const akkoord = window.confirm(
      `Weet je zeker dat je het vak "${vak.vaknaam}" wilt verwijderen?\n\nEen vak kan alleen verwijderd worden als het niet meer gekoppeld is aan docenten, leerlingen, lessen of toetsen.`
    );

    if (!akkoord) return;

    try {
      await api(`/api/vakken/${vakId}`, {
        method: "DELETE"
      });

      if (editingVakId === Number(vakId)) {
        resetVakForm();
      }

      await laadGegevens();

      toast(
        "Vak verwijderd!",
        `${vak.vaknaam} is verwijderd.`,
        "success"
      );

    } catch (error) {
      console.error("Vak verwijderen:", error);

      toast(
        "Vak verwijderen niet mogelijk",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // 9. DOCENTEN EN LEERLINGEN TONEN
  // ==========================================

  function vulKoppelingen() {
    const vakId = huidigeVakId();

    docentVakkenTbody.replaceChildren();
    leerlingVakkenTbody.replaceChildren();

    if (!vakId) {
      docentVakkenTbody.appendChild(
        maakLegeRij("Selecteer eerst een vak.", 3)
      );

      leerlingVakkenTbody.appendChild(
        maakLegeRij("Selecteer eerst een vak.", 4)
      );

      docentKies.disabled = true;
      leerlingKlasFilter.disabled = true;
      leerlingKies.disabled = true;

      docentKoppelen.disabled = true;
      leerlingKoppelen.disabled = true;

      return;
    }

    docentKies.disabled = false;
    leerlingKlasFilter.disabled = false;

    vulDocentKeuze(vakId);
    vulLeerlingKeuze(vakId);

    toonDocentKoppelingen(vakId);
    toonLeerlingKoppelingen(vakId);
  }


  // ==========================================
  // 10. DOCENTEN AAN VAK KOPPELEN
  // ==========================================

  function vulDocentKeuze(vakId) {
    const gekoppeld = new Set(
      docentVakken
        .filter((item) => Number(item.vak_id) === vakId)
        .map((item) => Number(item.docent_id))
    );

    const beschikbareDocenten = docenten.filter(
      (docent) => !gekoppeld.has(Number(docent.docent_id))
    );

    const naamTellingen = new Map();

    docenten.forEach((docent) => {
      const naam = `${docent.voornaam} ${docent.achternaam}`;

      naamTellingen.set(
        naam,
        (naamTellingen.get(naam) || 0) + 1
      );
    });

    vulSelect(
      docentKies,
      beschikbareDocenten,
      "docent_id",
      (docent) => {
        const naam = `${docent.voornaam} ${docent.achternaam}`;

        return naamTellingen.get(naam) > 1
          ? `${naam} (ID ${docent.docent_id})`
          : naam;
      },
      beschikbareDocenten.length
        ? "Selecteer een docent"
        : "Alle docenten zijn al gekoppeld"
    );

    docentKoppelen.disabled =
      beschikbareDocenten.length === 0;
  }


  function toonDocentKoppelingen(vakId) {
    docentVakkenTbody.replaceChildren();

    const koppelingen = docentVakken.filter(
      (item) => Number(item.vak_id) === vakId
    );

    if (koppelingen.length === 0) {
      docentVakkenTbody.appendChild(
        maakLegeRij(
          "Er zijn nog geen docenten gekoppeld.",
          3
        )
      );

      return;
    }

    koppelingen.forEach((koppeling) => {
      const docent = docenten.find(
        (item) => Number(item.docent_id) === Number(koppeling.docent_id)
      );

      if (!docent) return;

      const rij = document.createElement("tr");

      rij.appendChild(
        maakCel(`${docent.voornaam} ${docent.achternaam}`)
      );

      rij.appendChild(maakCel(docent.docent_id));

      const actieCel = document.createElement("td");

      const knop = maakKnop(
        "Ontkoppelen",
        "remove-docent",
        docent.docent_id,
        "les-actie-verwijderen"
      );

      actieCel.appendChild(knop);
      rij.appendChild(actieCel);

      docentVakkenTbody.appendChild(rij);
    });
  }


  docentVakForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const vakId = huidigeVakId();
    const docentId = Number(docentKies.value);

    if (!vakId || !docentId) return;

    docentKoppelen.disabled = true;

    try {
      const resultaat = await api(
        `/api/vakken/${vakId}/docenten`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            docent_id: docentId
          })
        }
      );

      await laadGegevens(vakId);

      toast(
        "Docent gekoppeld!",
        resultaat.message ||
          "De docent is succesvol aan het vak gekoppeld.",
        "success"
      );

    } catch (error) {
      console.error("Docent koppelen:", error);

      toast(
        "Docent koppelen mislukt",
        error.message,
        "error"
      );

    } finally {
      docentKoppelen.disabled = false;

      if (huidigeVakId()) {
        vulDocentKeuze(huidigeVakId());
      }
    }
  });


  async function verwijderDocentKoppeling(docentId) {
    const vakId = huidigeVakId();

    const docent = docenten.find(
      (item) => Number(item.docent_id) === Number(docentId)
    );

    if (!vakId || !docent) return;

    const akkoord = window.confirm(
      `Wil je ${docent.voornaam} ${docent.achternaam} ontkoppelen van dit vak?`
    );

    if (!akkoord) return;

    try {
      await api(
        `/api/vakken/${vakId}/docenten/${docentId}`,
        {
          method: "DELETE"
        }
      );

      await laadGegevens(vakId);

      toast(
        "Docent ontkoppeld!",
        `${docent.voornaam} ${docent.achternaam} is ontkoppeld.`,
        "success"
      );

    } catch (error) {
      console.error("Docent ontkoppelen:", error);

      toast(
        "Ontkoppelen mislukt",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // 11. LEERLINGEN AAN VAK KOPPELEN
  // ==========================================

  function vulLeerlingKeuze(vakId) {
    const gekoppeld = new Set(
      leerlingVakken
        .filter((item) => Number(item.vak_id) === Number(vakId))
        .map((item) => Number(item.leerling_id))
    );

    const klasId = Number(leerlingKlasFilter.value);

    const beschikbareLeerlingen = leerlingen.filter((leerling) => {
      const nietGekoppeld =
        !gekoppeld.has(Number(leerling.leerling_id));

      const juisteKlas =
        !klasId || Number(leerling.klas_id) === klasId;

      return nietGekoppeld && juisteKlas;
    });

    const klasNamen = new Map(
      klassen.map((klas) => [
        Number(klas.klas_id),
        klas.klasnaam
      ])
    );

    leerlingKies.replaceChildren();

    // Meerdere leerlingen tegelijk selecteren.

    leerlingKies.multiple = true;

    beschikbareLeerlingen.forEach((leerling) => {
      const optie = document.createElement("option");

      optie.value = leerling.leerling_id;

      const klasnaam =
        klasNamen.get(Number(leerling.klas_id)) || "";

      optie.textContent =
        `${leerling.voornaam} ${leerling.achternaam} – ${klasnaam} (ID ${leerling.leerling_id})`;

      leerlingKies.appendChild(optie);
    });

    leerlingKies.disabled =
      beschikbareLeerlingen.length === 0;

    leerlingKoppelen.disabled =
      beschikbareLeerlingen.length === 0;
  }


  function toonLeerlingKoppelingen(vakId) {
    leerlingVakkenTbody.replaceChildren();

    const koppelingen = leerlingVakken.filter(
      (item) => Number(item.vak_id) === vakId
    );

    const klasNamen = new Map(
      klassen.map((klas) => [
        Number(klas.klas_id),
        klas.klasnaam
      ])
    );

    if (koppelingen.length === 0) {
      leerlingVakkenTbody.appendChild(
        maakLegeRij(
          "Er zijn nog geen leerlingen gekoppeld.",
          4
        )
      );

      return;
    }

    let aantalGetoond = 0;

    koppelingen.forEach((koppeling) => {
      const leerling = leerlingen.find(
        (item) => Number(item.leerling_id) === Number(koppeling.leerling_id)
      );

      if (!leerling) {
        console.warn(
          "Leerling-vakkoppeling gevonden, maar leerling ontbreekt:",
          koppeling
        );

        return;
      }

      const rij = document.createElement("tr");

      rij.appendChild(
        maakCel(`${leerling.voornaam} ${leerling.achternaam}`)
      );

      rij.appendChild(
        maakCel(leerling.leerling_id)
      );

      rij.appendChild(
        maakCel(klasNamen.get(Number(leerling.klas_id)))
      );

      const actieCel = document.createElement("td");

      const knop = maakKnop(
        "Ontkoppelen",
        "remove-leerling",
        leerling.leerling_id,
        "les-actie-verwijderen"
      );

      actieCel.appendChild(knop);
      rij.appendChild(actieCel);

      leerlingVakkenTbody.appendChild(rij);

      aantalGetoond++;
    });

    if (aantalGetoond === 0) {
      leerlingVakkenTbody.appendChild(
        maakLegeRij(
          "Er zijn koppelingen gevonden, maar de bijbehorende leerlinggegevens ontbreken.",
          4
        )
      );
    }
  }


  // ==========================================
  // 12. MEERDERE LEERLINGEN TEGELIJK KOPPELEN
  // ==========================================

  leerlingVakForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const vakId = huidigeVakId();

    // Alle geselecteerde leerlingen ophalen.

    const leerlingIds = Array.from(
      leerlingKies.selectedOptions
    ).map((optie) => Number(optie.value));

    if (!vakId || leerlingIds.length === 0) {
      toast(
        "Geen leerlingen geselecteerd",
        "Selecteer eerst één of meerdere leerlingen.",
        "error"
      );

      return;
    }

    leerlingKoppelen.disabled = true;

    try {
      const resultaat = await api(
        `/api/vakken/${vakId}/leerlingen/bulk`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({
            leerling_ids: leerlingIds
          })
        }
      );

      // Gegevens opnieuw ophalen.

      await laadGegevens(vakId);

      toast(
        "Leerlingen gekoppeld!",
        resultaat.message ||
          `${leerlingIds.length} leerlingen zijn gekoppeld.`,
        "success"
      );

    } catch (error) {
      console.error("Leerlingen koppelen:", error);

      toast(
        "Leerlingen koppelen mislukt",
        error.message,
        "error"
      );

    } finally {
      leerlingKoppelen.disabled = false;

      if (huidigeVakId()) {
        vulLeerlingKeuze(huidigeVakId());
      }
    }
  });


  // ==========================================
  // 13. LEERLING ONTKOPPELEN
  // ==========================================

  async function verwijderLeerlingKoppeling(leerlingId) {
    const vakId = huidigeVakId();

    const leerling = leerlingen.find(
      (item) => Number(item.leerling_id) === Number(leerlingId)
    );

    if (!vakId || !leerling) return;

    const akkoord = window.confirm(
      `Wil je ${leerling.voornaam} ${leerling.achternaam} ontkoppelen van dit vak?`
    );

    if (!akkoord) return;

    try {
      await api(
        `/api/leerlingen/${leerlingId}/vakken/${vakId}`,
        {
          method: "DELETE"
        }
      );

      await laadGegevens(vakId);

      toast(
        "Leerling ontkoppeld!",
        `${leerling.voornaam} ${leerling.achternaam} is ontkoppeld.`,
        "success"
      );

    } catch (error) {
      console.error("Leerling ontkoppelen:", error);

      toast(
        "Leerling ontkoppelen mislukt",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // 14. EVENT LISTENERS
  // ==========================================

  beheerVakSelect.addEventListener("change", () => {
    vulKoppelingen();
  });


  leerlingKlasFilter.addEventListener("change", () => {
    const vakId = huidigeVakId();

    if (vakId) {
      vulLeerlingKeuze(vakId);
    }
  });


  vakkenTbody.addEventListener("click", async (event) => {
    const knop = event.target.closest("button[data-action]");

    if (!knop) return;

    const id = Number(knop.dataset.id);

    if (knop.dataset.action === "edit-vak") {
      startVakWijzigen(id);
    }

    if (knop.dataset.action === "delete-vak") {
      await verwijderVak(id);
    }
  });


  docentVakkenTbody.addEventListener("click", async (event) => {
    const knop = event.target.closest("button[data-action]");

    if (
      knop &&
      knop.dataset.action === "remove-docent"
    ) {
      await verwijderDocentKoppeling(
        Number(knop.dataset.id)
      );
    }
  });


  leerlingVakkenTbody.addEventListener("click", async (event) => {
    const knop = event.target.closest("button[data-action]");

    if (
      knop &&
      knop.dataset.action === "remove-leerling"
    ) {
      await verwijderLeerlingKoppeling(
        Number(knop.dataset.id)
      );
    }
  });


  // ==========================================
  // 15. START
  // ==========================================

  console.info("Vakkenbeheer is gestart.");

  laadGegevens();

})();
