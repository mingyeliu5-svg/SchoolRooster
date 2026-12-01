
(() => {
  "use strict";

  // ==========================================
  // 1. HTML-ELEMENTEN
  // ==========================================

  const formulier = document.getElementById("lesForm");
  const melding = document.getElementById("roosterMelding");
  const opslaanKnop = document.getElementById("lesOpslaan");
  const annuleerKnop = document.getElementById("annuleerWijziging");
  const formTitel = document.getElementById("lesFormTitel");

  const klasSelect = document.getElementById("klas");
  const vakSelect = document.getElementById("vak");
  const docentSelect = document.getElementById("docent");
  const dagSelect = document.getElementById("dag");
  const lesuurSelect = document.getElementById("lesuur");
  const lokaalSelect = document.getElementById("lokaal");
  const docentHint = document.getElementById("docentHint");

  const lessenTbody = document.getElementById("lessenTbody");
  const lessenAantal = document.getElementById("lessenAantal");
  const lessenLeeg = document.getElementById("lessenLeeg");

  const filterKlas = document.getElementById("filterKlas");
  const filterDag = document.getElementById("filterDag");
  const lesZoeken = document.getElementById("lesZoeken");

  if (
    !formulier || !melding || !opslaanKnop ||
    !annuleerKnop || !formTitel ||
    !klasSelect || !vakSelect || !docentSelect ||
    !dagSelect || !lesuurSelect || !lokaalSelect ||
    !docentHint || !lessenTbody || !lessenAantal ||
    !lessenLeeg || !filterKlas || !filterDag || !lesZoeken
  ) {
    console.error("Roosterbeheer: HTML-elementen ontbreken.");
    return;
  }


  // ==========================================
  // 2. VARIABELEN
  // ==========================================

  let alleDocenten = [];
  let alleDocentVakken = [];
  let alleVakken = [];
  let alleLokalen = [];
  let alleDagen = [];
  let alleLesuren = [];

  let vrijeDocenten = [];
  let vrijeDocentVakken = [];

  let bezetteMomenten = new Set();
  let lessen = [];

  let optiesGeladen = false;
  let aanvraagNummer = 0;
  let momentAanvraagNummer = 0;
  let editingRoosterId = null;
  let opslaanBezig = false;


  // ==========================================
  // 3. ALGEMENE FUNCTIES
  // ==========================================

  function toonMelding(tekst, type = "") {
    melding.textContent = tekst;
    melding.className = "rooster-message";

    if (type) {
      melding.classList.add(type);
    }
  }

  function toonToast(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      toonMelding(`${titel} ${bericht}`, type);
      console.warn("Meldingssysteem is niet geladen.");
    }
  }

  function vulSelect(
    select,
    items,
    idVeld,
    tekstFunctie,
    placeholder
  ) {
    select.replaceChildren();

    const eersteOptie = document.createElement("option");
    eersteOptie.value = "";
    eersteOptie.textContent = placeholder;

    select.appendChild(eersteOptie);

    items.forEach((item) => {
      const optie = document.createElement("option");
      optie.value = item[idVeld];
      optie.textContent = tekstFunctie(item);
      select.appendChild(optie);
    });

    select.disabled = false;
  }

  function maakCel(tekst) {
    const cel = document.createElement("td");
    cel.textContent = tekst || "—";
    return cel;
  }

  function updateOpslaanKnop() {
    const compleet =
      optiesGeladen &&
      klasSelect.value &&
      dagSelect.value &&
      lesuurSelect.value &&
      vakSelect.value &&
      docentSelect.value;

    opslaanKnop.disabled = !compleet || opslaanBezig;
  }

  function setFormMode(wijzigen) {
    if (wijzigen) {
      formTitel.textContent = "Les wijzigen";
      opslaanKnop.textContent = "Wijzigingen opslaan";
      annuleerKnop.hidden = false;
    } else {
      formTitel.textContent = "Lesgegevens";
      opslaanKnop.textContent = "Les toevoegen";
      annuleerKnop.hidden = true;
    }
  }

  function isMomentVrij(dagId, lesuurId) {
    return !bezetteMomenten.has(`${dagId}-${lesuurId}`);
  }


  // ==========================================
  // 4. FORMULIER VELDEN RESETTEN
  // ==========================================

  function resetBeschikbaarheidVelden() {
    vrijeDocenten = [];
    vrijeDocentVakken = [];

    vulSelect(
      vakSelect,
      [],
      "vak_id",
      () => "",
      "Kies eerst klas, dag en lesuur"
    );
    vakSelect.disabled = true;

    vulSelect(
      docentSelect,
      [],
      "docent_id",
      () => "",
      "Selecteer eerst een vak"
    );
    docentSelect.disabled = true;

    vulSelect(
      lokaalSelect,
      [],
      "lokaal_id",
      () => "",
      "Geen lokaal geselecteerd"
    );
    lokaalSelect.disabled = true;

    docentHint.textContent =
      "Kies eerst een klas, dag en lesuur.";

    updateOpslaanKnop();
  }

  function resetDagEnLesuur() {
    vulSelect(
      dagSelect,
      [],
      "dag_id",
      () => "",
      "Kies eerst een klas"
    );
    dagSelect.disabled = true;

    vulSelect(
      lesuurSelect,
      [],
      "lesuur_id",
      () => "",
      "Kies eerst een dag"
    );
    lesuurSelect.disabled = true;
  }


  // ==========================================
  // 5. BESCHIKBARE DAGEN EN LESUREN
  // ==========================================

  async function laadBezettingVoorKlas() {
    const klasId = Number(klasSelect.value);

    if (!klasId) {
      bezetteMomenten.clear();
      return false;
    }

    const huidigeAanvraag = ++momentAanvraagNummer;

    const parameters = new URLSearchParams({
      klas_id: String(klasId)
    });

    // Bij wijzigen de huidige les niet als bezet tellen.
    if (editingRoosterId !== null) {
      parameters.set(
        "rooster_id",
        String(editingRoosterId)
      );
    }

    const response = await fetch(
      `/api/rooster/beschikbare-momenten?${parameters}`,
      { cache: "no-store" }
    );

    const resultaat = await response.json();

    if (!response.ok || !resultaat.success) {
      throw new Error(
        resultaat.message ||
        "De beschikbare momenten konden niet worden geladen."
      );
    }

    // Een oudere aanvraag niet verwerken.
    if (huidigeAanvraag !== momentAanvraagNummer) {
      return false;
    }

    bezetteMomenten = new Set(
      (resultaat.data.bezetteMomenten || []).map(
        (item) => `${item.dag_id}-${item.lesuur_id}`
      )
    );

    return true;
  }


  // Alleen dagen tonen waarop minstens één lesuur vrij is.
  function vulBeschikbareDagen(voorkeurDagId = "") {
    const beschikbareDagen = alleDagen.filter((dag) =>
      alleLesuren.some((lesuur) =>
        isMomentVrij(dag.dag_id, lesuur.lesuur_id)
      )
    );

    vulSelect(
      dagSelect,
      beschikbareDagen,
      "dag_id",
      (dag) => dag.dagnaam,
      beschikbareDagen.length
        ? "Selecteer een beschikbare dag"
        : "Geen vrije dagen gevonden"
    );

    dagSelect.disabled = beschikbareDagen.length === 0;

    if (
      voorkeurDagId &&
      beschikbareDagen.some(
        (dag) => Number(dag.dag_id) === Number(voorkeurDagId)
      )
    ) {
      dagSelect.value = String(voorkeurDagId);
    }

    return beschikbareDagen;
  }


  // Alleen lesuren tonen waarop de gekozen klas vrij is.
  function vulBeschikbareLesuren(voorkeurLesuurId = "") {
    const dagId = Number(dagSelect.value);

    if (!dagId) {
      vulSelect(
        lesuurSelect,
        [],
        "lesuur_id",
        () => "",
        "Kies eerst een dag"
      );

      lesuurSelect.disabled = true;
      return [];
    }

    const beschikbareLesuren = alleLesuren.filter(
      (lesuur) =>
        isMomentVrij(dagId, lesuur.lesuur_id)
    );

    vulSelect(
      lesuurSelect,
      beschikbareLesuren,
      "lesuur_id",
      (lesuur) => lesuur.uur,
      beschikbareLesuren.length
        ? "Selecteer een beschikbaar lesuur"
        : "Geen vrije lesuren"
    );

    lesuurSelect.disabled = beschikbareLesuren.length === 0;

    if (
      voorkeurLesuurId &&
      beschikbareLesuren.some(
        (lesuur) =>
          Number(lesuur.lesuur_id) === Number(voorkeurLesuurId)
      )
    ) {
      lesuurSelect.value = String(voorkeurLesuurId);
    }

    return beschikbareLesuren;
  }


  // ==========================================
  // 6. DOCENTEN BIJ HET GEKOZEN VAK
  // ==========================================

  function laadDocentenVoorVak(voorkeurDocentId = "") {
    const vakId = Number(vakSelect.value);

    if (!vakId) {
      vulSelect(
        docentSelect,
        [],
        "docent_id",
        () => "",
        "Selecteer eerst een vak"
      );

      docentSelect.disabled = true;
      docentHint.textContent = "Selecteer eerst een vak.";

      updateOpslaanKnop();
      return;
    }

    // Alleen docenten die aan het geselecteerde vak gekoppeld zijn.
    const gekoppeldeDocentIds = alleDocentVakken
      .filter(
        (koppeling) => Number(koppeling.vak_id) === vakId
      )
      .map(
        (koppeling) => Number(koppeling.docent_id)
      );

    // Daarvan alleen de docenten die op dit moment vrij zijn.
    const beschikbareDocenten = vrijeDocenten.filter(
      (docent) =>
        gekoppeldeDocentIds.includes(Number(docent.docent_id))
    );

    // Dubbele namen voorzien van hun ID.
    const naamTellingen = new Map();

    alleDocenten.forEach((docent) => {
      const naam = `${docent.voornaam} ${docent.achternaam}`;

      naamTellingen.set(
        naam,
        (naamTellingen.get(naam) || 0) + 1
      );
    });

    vulSelect(
      docentSelect,
      beschikbareDocenten,
      "docent_id",
      (docent) => {
        const naam = `${docent.voornaam} ${docent.achternaam}`;

        return naamTellingen.get(naam) > 1
          ? `${naam} (ID ${docent.docent_id})`
          : naam;
      },
      beschikbareDocenten.length
        ? "Selecteer een beschikbare docent"
        : "Geen beschikbare docenten"
    );

    if (
      voorkeurDocentId &&
      beschikbareDocenten.some(
        (docent) =>
          Number(docent.docent_id) === Number(voorkeurDocentId)
      )
    ) {
      docentSelect.value = String(voorkeurDocentId);
    }

    docentSelect.disabled = beschikbareDocenten.length === 0;

    docentHint.textContent = beschikbareDocenten.length
      ? `${beschikbareDocenten.length} beschikbare docent(en) voor dit vak.`
      : "Geen docent beschikbaar voor dit vak op dit moment.";

    updateOpslaanKnop();
  }


  // ==========================================
  // 7. VAKKEN, DOCENTEN EN LOKALEN FILTEREN
  // ==========================================

  async function laadBeschikbaarheid(voorkeuren = {}) {
    const klasId = Number(klasSelect.value);
    const dagId = Number(dagSelect.value);
    const lesuurId = Number(lesuurSelect.value);

    if (!klasId || !dagId || !lesuurId) {
      aanvraagNummer++;
      resetBeschikbaarheidVelden();
      return;
    }

    const huidigeAanvraag = ++aanvraagNummer;

    const voorkeurVak =
      voorkeuren.vakId ?? vakSelect.value;

    const voorkeurDocent =
      voorkeuren.docentId ?? docentSelect.value;

    const voorkeurLokaal =
      voorkeuren.lokaalId ?? lokaalSelect.value;

    opslaanKnop.disabled = true;

    toonMelding("Beschikbaarheid wordt gecontroleerd...");

    try {
      const parameters = new URLSearchParams({
        klas_id: String(klasId),
        dag_id: String(dagId),
        lesuur_id: String(lesuurId)
      });

      if (editingRoosterId !== null) {
        parameters.set(
          "rooster_id",
          String(editingRoosterId)
        );
      }

      const response = await fetch(
        `/api/rooster/beschikbaarheid?${parameters}`,
        { cache: "no-store" }
      );

      const resultaat = await response.json();

      if (!response.ok || !resultaat.success) {
        throw new Error(
          resultaat.message ||
          "Beschikbaarheid kon niet worden opgehaald."
        );
      }

      if (huidigeAanvraag !== aanvraagNummer) {
        return;
      }

      const gegevens = resultaat.data;

      if (!gegevens.klasBeschikbaar) {
        resetBeschikbaarheidVelden();

        toonMelding(
          "Deze klas heeft op dit moment al een les. Kies een ander lesuur.",
          "error"
        );

        return;
      }

      const bezetteDocentIds = new Set(
        gegevens.bezetteDocentIds.map(Number)
      );

      const bezetteLokaalIds = new Set(
        gegevens.bezetteLokaalIds.map(Number)
      );

      vrijeDocenten = alleDocenten.filter(
        (docent) =>
          !bezetteDocentIds.has(Number(docent.docent_id))
      );

      // Vakken met minstens één vrije, bevoegde docent.
      const vrijeDocentIds = new Set(
        vrijeDocenten.map(
          (docent) => Number(docent.docent_id)
        )
      );

      const beschikbareVakIds = new Set(
        alleDocentVakken
          .filter(
            (koppeling) =>
              vrijeDocentIds.has(Number(koppeling.docent_id))
          )
          .map(
            (koppeling) => Number(koppeling.vak_id)
          )
      );

      const beschikbareVakken = alleVakken.filter(
        (vak) =>
          beschikbareVakIds.has(Number(vak.vak_id))
      );

      vulSelect(
        vakSelect,
        beschikbareVakken,
        "vak_id",
        (vak) => vak.vaknaam,
        beschikbareVakken.length
          ? "Selecteer een beschikbaar vak"
          : "Geen vakken beschikbaar"
      );

      vakSelect.disabled = beschikbareVakken.length === 0;

      if (
        voorkeurVak &&
        beschikbareVakken.some(
          (vak) => Number(vak.vak_id) === Number(voorkeurVak)
        )
      ) {
        vakSelect.value = String(voorkeurVak);
      }

      const beschikbareLokalen = alleLokalen.filter(
        (lokaal) =>
          !bezetteLokaalIds.has(Number(lokaal.lokaal_id))
      );

      vulSelect(
        lokaalSelect,
        beschikbareLokalen,
        "lokaal_id",
        (lokaal) => lokaal.lokaalnaam,
        "Geen lokaal geselecteerd"
      );

      lokaalSelect.value = "";

      if (
        voorkeurLokaal &&
        beschikbareLokalen.some(
          (lokaal) =>
            Number(lokaal.lokaal_id) === Number(voorkeurLokaal)
        )
      ) {
        lokaalSelect.value = String(voorkeurLokaal);
      }

      // Docenten altijd opnieuw filteren voor het huidige vak.
      // Zo verschijnen bijvoorbeeld geen Franse docenten
      // meer wanneer Informatica geselecteerd is.
      laadDocentenVoorVak(voorkeurDocent);

      if (beschikbareVakken.length === 0) {
        toonMelding(
          "Geen vakken met een vrije, bevoegde docent beschikbaar.",
          "error"
        );
      } else {
        toonMelding(
          `${beschikbareVakken.length} vakken, ${vrijeDocenten.length} vrije docenten en ${beschikbareLokalen.length} vrije lokalen gevonden.`,
          "success"
        );
      }

    } catch (error) {
      if (huidigeAanvraag !== aanvraagNummer) {
        return;
      }

      resetBeschikbaarheidVelden();
      toonMelding(error.message, "error");

      console.error("Beschikbaarheidscontrole mislukt:", error);
    }
  }


  // ==========================================
  // 8. KLASWIJZIGING
  // ==========================================

  async function bijKlasWijziging() {
    aanvraagNummer++;

    resetBeschikbaarheidVelden();
    resetDagEnLesuur();

    const klasId = Number(klasSelect.value);

    if (!klasId) {
      bezetteMomenten.clear();
      toonMelding("Kies eerst een klas.");
      return;
    }

    toonMelding("Vrije dagen en lesuren worden opgehaald...");

    try {
      const geladen = await laadBezettingVoorKlas();

      if (!geladen) return;

      const beschikbareDagen = vulBeschikbareDagen();

      if (beschikbareDagen.length === 0) {
        toonMelding(
          "Deze klas heeft geen vrije lesuren meer.",
          "error"
        );
        return;
      }

      toonMelding(
        `${beschikbareDagen.length} dagen met vrije lesuren gevonden. Kies een dag.`
      );

    } catch (error) {
      toonMelding(error.message, "error");
      console.error("Fout bij ophalen vrije dagen:", error);
    }
  }


  // ==========================================
  // 9. DAGWIJZIGING
  // ==========================================

  function bijDagWijziging() {
    aanvraagNummer++;

    resetBeschikbaarheidVelden();

    const beschikbareLesuren = vulBeschikbareLesuren();

    if (!dagSelect.value) {
      toonMelding("Kies eerst een dag.");
      return;
    }

    if (beschikbareLesuren.length === 0) {
      toonMelding(
        "Er zijn geen vrije lesuren op deze dag.",
        "error"
      );
    } else {
      toonMelding(
        `${beschikbareLesuren.length} vrije lesuren gevonden.`
      );
    }
  }


  // ==========================================
  // 10. ALLE BASISGEGEVENS OPHALEN
  // ==========================================

  async function laadOpties() {
    try {
      optiesGeladen = false;
      opslaanKnop.disabled = true;

      toonMelding("Gegevens worden geladen...");

      const response = await fetch("/api/rooster/opties");
      const resultaat = await response.json();

      if (!response.ok || !resultaat.success) {
        throw new Error(
          resultaat.message ||
          "De keuzelijsten konden niet worden geladen."
        );
      }

      const gegevens = resultaat.data;

      alleDocenten = gegevens.docenten || [];
      alleDocentVakken = gegevens.docentVakken || [];
      alleVakken = gegevens.vakken || [];
      alleLokalen = gegevens.lokalen || [];
      alleDagen = gegevens.dagen || [];
      alleLesuren = gegevens.lesuren || [];

      vulSelect(
        klasSelect,
        gegevens.klassen || [],
        "klas_id",
        (klas) => klas.klasnaam,
        "Selecteer een klas"
      );

      vulSelect(filterKlas, gegevens.klassen || [],
        "klas_id", (klas) => klas.klasnaam, "Alle klassen");

      vulSelect(filterDag, alleDagen,
        "dag_id", (dag) => dag.dagnaam, "Alle dagen");

      resetDagEnLesuur();
      resetBeschikbaarheidVelden();

      optiesGeladen = true;

      toonMelding(
        "Kies een klas om de beschikbare dagen te bekijken."
      );

      await laadLessen();

      console.info("Roosterbeheer: basisgegevens geladen.");

    } catch (error) {
      toonMelding(error.message, "error");
      console.error("Fout bij laden van gegevens:", error);
    }
  }


  // ==========================================
  // 11. LESSEN OPHALEN
  // ==========================================

  async function laadLessen() {
    lessenTbody.replaceChildren();

    try {
      const response = await fetch("/api/rooster/beheer/lessen");

      const resultaat = await response.json();

      if (!response.ok || !resultaat.success) {
        throw new Error(
          resultaat.message ||
          "Lessen konden niet worden opgehaald."
        );
      }

      lessen = resultaat.data || [];

      vulLessenTabel();

    } catch (error) {
      lessenTbody.replaceChildren();

      const rij = document.createElement("tr");
      const cel = maakCel(error.message);
      cel.colSpan = 7;

      rij.appendChild(cel);
      lessenTbody.appendChild(rij);

      lessenAantal.textContent = "Lessen laden mislukt.";

      toonToast("Fout bij laden van lessen", error.message, "error");

      console.error("Fout bij ophalen lessen:", error);
    }
  }


  // ==========================================
  // 12. LESSENTABEL EN FILTERS
  // ==========================================

  function vulLessenTabel() {
    lessenTbody.replaceChildren();

    const zoekterm = lesZoeken.value.trim().toLowerCase();

    const gekozenKlas = filterKlas.value;
    const gekozenDag = filterDag.value;

    const gefilterdeLessen = lessen.filter((item) => {
      const klas = item.les?.klas?.klasnaam || "";
      const vak = item.les?.vak?.vaknaam || "";

      const docent =
        `${item.les?.docent?.voornaam || ""} ` +
        `${item.les?.docent?.achternaam || ""}`;

      const lokaal = item.lokaal?.lokaalnaam || "";
      const dag = item.dag?.dagnaam || "";
      const uur = item.lesuur?.uur || "";

      const tekst =
        `${klas} ${vak} ${docent} ${lokaal} ${dag} ${uur}`
          .toLowerCase();

      return (
        (!zoekterm || tekst.includes(zoekterm)) &&
        (!gekozenKlas ||
          Number(item.les?.klas?.klas_id) === Number(gekozenKlas)) &&
        (!gekozenDag ||
          Number(item.dag_id) === Number(gekozenDag))
      );
    });

    lessenAantal.textContent =
      `${gefilterdeLessen.length} van ${lessen.length} lessen weergegeven`;

    lessenLeeg.hidden = gefilterdeLessen.length > 0;

    gefilterdeLessen.forEach((item) => {
      const rij = document.createElement("tr");

      const docent =
        `${item.les.docent.voornaam} ${item.les.docent.achternaam}`;

      rij.appendChild(maakCel(item.dag?.dagnaam));
      rij.appendChild(maakCel(item.lesuur?.uur));
      rij.appendChild(maakCel(item.les.klas?.klasnaam));
      rij.appendChild(maakCel(item.les.vak?.vaknaam));
      rij.appendChild(maakCel(docent));
      rij.appendChild(maakCel(item.lokaal?.lokaalnaam || "Geen lokaal"));

      const actieCel = document.createElement("td");
      actieCel.className = "les-acties";

      const wijzigKnop = document.createElement("button");
      wijzigKnop.type = "button";
      wijzigKnop.textContent = "Wijzigen";
      wijzigKnop.className = "les-actie-wijzigen";
      wijzigKnop.dataset.action = "edit";
      wijzigKnop.dataset.id = item.rooster_id;

      const verwijderKnop = document.createElement("button");
      verwijderKnop.type = "button";
      verwijderKnop.textContent = "Verwijderen";
      verwijderKnop.className = "les-actie-verwijderen";
      verwijderKnop.dataset.action = "delete";
      verwijderKnop.dataset.id = item.rooster_id;

      actieCel.append(wijzigKnop, verwijderKnop);
      rij.appendChild(actieCel);

      lessenTbody.appendChild(rij);
    });
  }


  // ==========================================
  // 13. LES WIJZIGEN
  // ==========================================

  async function startWijzigen(roosterId) {
    const item = lessen.find(
      (les) => Number(les.rooster_id) === Number(roosterId)
    );

    if (!item) {
      toonToast("Les niet gevonden",
        "Deze les staat niet meer in het rooster.", "error");
      return;
    }

    editingRoosterId = Number(roosterId);
    setFormMode(true);

    opslaanKnop.disabled = true;

    // Eerst de klas selecteren.
    klasSelect.value = String(item.les.klas.klas_id);

    resetBeschikbaarheidVelden();
    resetDagEnLesuur();

    // Vrije momenten laden, waarbij de huidige les
    // tijdelijk niet als bezet wordt gezien.
    try {
      toonMelding("Bestaande les wordt geladen...");

      const geladen = await laadBezettingVoorKlas();

      if (!geladen) return;

      const dagen = vulBeschikbareDagen(item.dag_id);

      if (!dagSelect.value) {
        throw new Error(
          "De oorspronkelijke dag is niet beschikbaar."
        );
      }

      const uren = vulBeschikbareLesuren(item.lesuur_id);

      if (!lesuurSelect.value) {
        throw new Error(
          "Het oorspronkelijke lesuur is niet beschikbaar."
        );
      }

      // Beschikbare vakken, docenten en lokalen laden.
      await laadBeschikbaarheid({
        vakId: item.les.vak.vak_id,
        docentId: item.les.docent.docent_id,
        lokaalId: item.lokaal_id
      });

      if (
        !dagen.length ||
        !uren.length ||
        !vakSelect.value ||
        !docentSelect.value
      ) {
        throw new Error(
          "Niet alle oorspronkelijke lesgegevens konden worden geladen."
        );
      }

      toonMelding(
        "Pas de gegevens aan en klik op Wijzigingen opslaan."
      );

      formTitel.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

    } catch (error) {
      toonMelding(error.message, "error");
      toonToast("Les laden mislukt", error.message, "error");
    }
  }


  // ==========================================
  // 14. LES VERWIJDEREN
  // ==========================================

  async function verwijderLes(roosterId) {
    const item = lessen.find(
      (les) => Number(les.rooster_id) === Number(roosterId)
    );

    if (!item) {
      toonToast(
        "Les niet gevonden",
        "Deze les staat niet meer in het rooster.",
        "error"
      );
      return;
    }

    const omschrijving =
      `${item.les.vak.vaknaam} voor ${item.les.klas.klasnaam} ` +
      `op ${item.dag.dagnaam} om ${item.lesuur.uur}`;

    const akkoord = window.confirm(
      `Weet je zeker dat je deze les wilt verwijderen?\n\n${omschrijving}`
    );

    if (!akkoord) return;

    try {
      const response = await fetch(
        `/api/rooster/beheer/${roosterId}`,
        { method: "DELETE" }
      );

      const resultaat = await response.json();

      if (!response.ok || !resultaat.success) {
        throw new Error(
          resultaat.message ||
          "De les kon niet worden verwijderd."
        );
      }

      if (editingRoosterId === Number(roosterId)) {
        editingRoosterId = null;
        setFormMode(false);
        formulier.reset();
      }

      toonToast(
        "Les succesvol verwijderd!",
        omschrijving,
        "success"
      );

      await laadLessen();

    } catch (error) {
      toonToast(
        "Les verwijderen mislukt",
        error.message,
        "error"
      );

      console.error("Fout bij verwijderen:", error);
    }
  }


  // ==========================================
  // 15. LESSENTABEL-ACTIES
  // ==========================================

  lessenTbody.addEventListener("click", async (event) => {
    const knop = event.target.closest("button[data-action]");

    if (!knop) return;

    const roosterId = Number(knop.dataset.id);

    if (knop.dataset.action === "edit") {
      await startWijzigen(roosterId);
    }

    if (knop.dataset.action === "delete") {
      await verwijderLes(roosterId);
    }
  });


  // ==========================================
  // 16. LES TOEVOEGEN OF WIJZIGEN
  // ==========================================

  formulier.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!formulier.reportValidity() || opslaanBezig) return;

    const gegevens = new FormData(formulier);

    const lesgegevens = {
      klas_id: Number(gegevens.get("klas_id")),
      vak_id: Number(gegevens.get("vak_id")),
      docent_id: Number(gegevens.get("docent_id")),
      dag_id: Number(gegevens.get("dag_id")),
      lesuur_id: Number(gegevens.get("lesuur_id")),
      lokaal_id: gegevens.get("lokaal_id")
        ? Number(gegevens.get("lokaal_id"))
        : null
    };

    const lesBeschrijving =
      `${vakSelect.selectedOptions[0].textContent} voor ` +
      `${klasSelect.selectedOptions[0].textContent} op ` +
      `${dagSelect.selectedOptions[0].textContent} om ` +
      `${lesuurSelect.selectedOptions[0].textContent}` +
      (
        lokaalSelect.value
          ? ` in lokaal ${lokaalSelect.selectedOptions[0].textContent}`
          : ""
      );

    const isWijzigen = editingRoosterId !== null;

    const url = isWijzigen
      ? `/api/rooster/beheer/${editingRoosterId}`
      : "/api/rooster";

    const methode = isWijzigen ? "PUT" : "POST";

    opslaanBezig = true;
    opslaanKnop.disabled = true;

    opslaanKnop.textContent = isWijzigen
      ? "Wijzigingen opslaan..."
      : "Les toevoegen...";

    try {
      const response = await fetch(url, {
        method: methode,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(lesgegevens)
      });

      const resultaat = await response.json();

      if (!response.ok || !resultaat.success) {
        throw new Error(
          resultaat.message ||
          "De les kon niet worden opgeslagen."
        );
      }

      toonToast(
        isWijzigen
          ? "Les succesvol gewijzigd!"
          : "Les succesvol toegevoegd!",
        lesBeschrijving,
        "success"
      );

      editingRoosterId = null;
      setFormMode(false);

      formulier.reset();

      await laadLessen();

    } catch (error) {
      toonMelding(error.message, "error");

      toonToast(
        isWijzigen
          ? "Les wijzigen mislukt"
          : "Les toevoegen mislukt",
        error.message,
        "error"
      );

      console.error("Fout bij opslaan:", error);

    } finally {
      opslaanBezig = false;
      opslaanKnop.textContent = editingRoosterId !== null
        ? "Wijzigingen opslaan"
        : "Les toevoegen";

      updateOpslaanKnop();
    }
  });


  // ==========================================
  // 17. ANNULEREN EN WISSEN
  // ==========================================

  function annuleerWijzigen() {
    const wasWijzigen = editingRoosterId !== null;

    editingRoosterId = null;
    setFormMode(false);

    formulier.reset();

    if (wasWijzigen) {
      toonToast(
        "Wijzigen geannuleerd",
        "Er zijn geen wijzigingen opgeslagen.",
        "info"
      );
    }
  }

  annuleerKnop.addEventListener(
    "click",
    annuleerWijzigen
  );

  formulier.addEventListener("reset", () => {
    window.setTimeout(() => {
      momentAanvraagNummer++;
      aanvraagNummer++;

      if (editingRoosterId !== null) {
        editingRoosterId = null;
        setFormMode(false);
      }

      bezetteMomenten.clear();

      resetDagEnLesuur();
      resetBeschikbaarheidVelden();

      toonMelding(
        "Kies een klas om beschikbare dagen te bekijken."
      );
    }, 0);
  });


  // ==========================================
  // 18. FILTERS
  // ==========================================

  filterKlas.addEventListener("change", vulLessenTabel);
  filterDag.addEventListener("change", vulLessenTabel);
  lesZoeken.addEventListener("input", vulLessenTabel);


  // ==========================================
  // 19. FORMULIER-EVENTS
  // ==========================================

  klasSelect.addEventListener(
    "change",
    bijKlasWijziging
  );

  dagSelect.addEventListener(
    "change",
    bijDagWijziging
  );

  lesuurSelect.addEventListener(
    "change",
    () => laadBeschikbaarheid()
  );

  // Belangrijk: na iedere vakwijziging de docentlijst
  // volledig opnieuw opbouwen voor het nieuwe vak.
  vakSelect.addEventListener("change", () => {
    docentSelect.value = "";
    laadDocentenVoorVak();
  });

  docentSelect.addEventListener(
    "change",
    updateOpslaanKnop
  );


  // ==========================================
  // 20. START
  // ==========================================

  setFormMode(false);

  console.info("Roosterbeheer is gestart.");

  laadOpties();

})();
