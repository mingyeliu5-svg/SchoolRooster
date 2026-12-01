
(() => {
  "use strict";

  const API = "/api/instellingen";

  const instellingen = {
    dagen: [],
    lesuren: [],
    lokalen: []
  };

  const bewerking = {
    dagen: null,
    lesuren: null,
    lokalen: null
  };


  // ==========================================
  // HULPFUNCTIES
  // ==========================================

  function element(id) {
    return document.getElementById(id);
  }

  function veiligeTekst(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, teken => {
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

  function melding(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      console.log(`${titel}: ${bericht}`);
    }
  }

  async function verzoek(url, opties = {}) {
    const response = await fetch(url, {
      ...opties,
      headers: {
        "Content-Type": "application/json",
        ...(opties.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || "Er is iets misgegaan."
      );
    }

    return data;
  }


  // ==========================================
  // INSTELLINGEN OPHALEN
  // ==========================================

  async function laadInstellingen() {
    try {
      const data = await verzoek(API);

      instellingen.dagen = data.dagen || [];
      instellingen.lesuren = data.lesuren || [];
      instellingen.lokalen = data.lokalen || [];

      renderAlles();

    } catch (error) {
      console.error("Instellingen ophalen mislukt:", error);

      melding(
        "Fout",
        error.message || "De instellingen konden niet worden opgehaald.",
        "error"
      );
    }
  }


  // ==========================================
  // LIJSTEN WEERGEVEN
  // ==========================================

  function renderLijst(type, lijst, idVeld, naamVeld, containerId, aantalId, leegId) {
    const container = element(containerId);
    const aantal = element(aantalId);
    const leeg = element(leegId);

    aantal.textContent = `${lijst.length} ${type}`;

    leeg.hidden = lijst.length > 0;
    container.hidden = lijst.length === 0;

    container.innerHTML = lijst.map(item => `
      <div class="instelling-regel">

        <div class="instelling-regel-info">
          <span class="instelling-regel-naam">
            ${veiligeTekst(item[naamVeld])}
          </span>
        </div>

        <div class="instelling-acties">

          <button
            type="button"
            class="instelling-actie instelling-bewerk"
            data-action="edit"
            data-id="${item[idVeld]}"
          >
            Bewerken
          </button>

          <button
            type="button"
            class="instelling-actie instelling-verwijder"
            data-action="delete"
            data-id="${item[idVeld]}"
          >
            Verwijderen
          </button>

        </div>

      </div>
    `).join("");
  }


  function renderAlles() {
    renderLijst(
      "dagen",
      instellingen.dagen,
      "dag_id",
      "dagnaam",
      "dagenLijst",
      "dagenAantal",
      "dagenLeeg"
    );

    renderLijst(
      "lesuren",
      instellingen.lesuren,
      "lesuur_id",
      "uur",
      "lesurenLijst",
      "lesurenAantal",
      "lesurenLeeg"
    );

    renderLijst(
      "lokalen",
      instellingen.lokalen,
      "lokaal_id",
      "lokaalnaam",
      "lokalenLijst",
      "lokalenAantal",
      "lokalenLeeg"
    );
  }


  // ==========================================
  // FORMULIEREN RESETTEN
  // ==========================================
function resetFormulier(type) {
  const configuratie = {
    dagen: {
      form: "dagForm",
      input: "dagNaam",
      titel: "dagFormTitel",
      opslaan: "dagOpslaan",
      annuleren: "dagAnnuleren",
      standaardTitel: "Schooldag toevoegen",
      standaardKnopTekst: "Schooldag toevoegen"
    },

    lesuren: {
      form: "lesuurForm",
      input: "lesuurTijd",
      titel: "lesuurFormTitel",
      opslaan: "lesuurOpslaan",
      annuleren: "lesuurAnnuleren",
      standaardTitel: "Lesuur toevoegen",
      standaardKnopTekst: "Lesuur toevoegen"
    },

    lokalen: {
      form: "lokaalForm",
      input: "lokaalNaam",
      titel: "lokaalFormTitel",
      opslaan: "lokaalOpslaan",
      annuleren: "lokaalAnnuleren",
      standaardTitel: "Lokaal toevoegen",
      standaardKnopTekst: "Lokaal toevoegen"
    }
  };

  const instellingenFormulier = configuratie[type];

  element(instellingenFormulier.form).reset();

  element(instellingenFormulier.titel).textContent =
    instellingenFormulier.standaardTitel;

  element(instellingenFormulier.opslaan).textContent =
    instellingenFormulier.standaardKnopTekst;

  element(instellingenFormulier.annuleren).hidden = true;

  bewerking[type] = null;
}


  // ==========================================
  // BEWERKEN STARTEN
  // ==========================================

  function startBewerken(type, id) {
    const configuratie = {
      dagen: {
        idVeld: "dag_id",
        naamVeld: "dagnaam",
        input: "dagNaam",
        titel: "dagFormTitel",
        opslaan: "dagOpslaan",
        annuleren: "dagAnnuleren",
        tekst: "Schooldag wijzigen",
        form: "dagForm"
      },

      lesuren: {
        idVeld: "lesuur_id",
        naamVeld: "uur",
        input: "lesuurTijd",
        titel: "lesuurFormTitel",
        opslaan: "lesuurOpslaan",
        annuleren: "lesuurAnnuleren",
        tekst: "Lesuur wijzigen",
        form: "lesuurForm"
      },

      lokalen: {
        idVeld: "lokaal_id",
        naamVeld: "lokaalnaam",
        input: "lokaalNaam",
        titel: "lokaalFormTitel",
        opslaan: "lokaalOpslaan",
        annuleren: "lokaalAnnuleren",
        tekst: "Lokaal wijzigen",
        form: "lokaalForm"
      }
    };

    const config = configuratie[type];

    const item = instellingen[type].find(
      record => Number(record[config.idVeld]) === Number(id)
    );

    if (!item) {
      melding("Fout", "Deze registratie kon niet worden gevonden.", "error");
      return;
    }

    bewerking[type] = id;

    element(config.input).value = item[config.naamVeld];
    element(config.titel).textContent = config.tekst;
    element(config.opslaan).textContent = "Wijzigingen opslaan";
    element(config.annuleren).hidden = false;

    element(config.input).focus();

    element(config.form).scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }


  // ==========================================
  // TOEVOEGEN EN WIJZIGEN
  // ==========================================

  async function opslaan(type) {
    const configuratie = {
      dagen: {
        input: "dagNaam",
        veld: "dagnaam",
        basis: "dagen",
        idVeld: "dag_id",
        beschrijving: "schooldag"
      },

      lesuren: {
        input: "lesuurTijd",
        veld: "uur",
        basis: "lesuren",
        idVeld: "lesuur_id",
        beschrijving: "lesuur"
      },

      lokalen: {
        input: "lokaalNaam",
        veld: "lokaalnaam",
        basis: "lokalen",
        idVeld: "lokaal_id",
        beschrijving: "lokaal"
      }
    };

    const config = configuratie[type];
    const waarde = element(config.input).value.trim();

    if (!waarde) {
      melding(
        "Ontbrekende gegevens",
        "Vul eerst een waarde in.",
        "error"
      );
      return;
    }

    const isBewerken = bewerking[type] !== null;

    const url = isBewerken
      ? `${API}/${config.basis}/${bewerking[type]}`
      : `${API}/${config.basis}`;

    const methode = isBewerken ? "PUT" : "POST";

    const knop = element(
      type === "dagen"
        ? "dagOpslaan"
        : type === "lesuren"
          ? "lesuurOpslaan"
          : "lokaalOpslaan"
    );

    knop.disabled = true;

    try {
      const data = await verzoek(url, {
        method: methode,
        body: JSON.stringify({
          [config.veld]: waarde
        })
      });

      resetFormulier(type);

      await laadInstellingen();

      melding(
        "Gelukt",
        data.bericht || `${config.beschrijving} opgeslagen.`
      );

    } catch (error) {
      melding("Niet opgeslagen", error.message, "error");

    } finally {
      knop.disabled = false;
    }
  }


  // ==========================================
  // VERWIJDEREN
  // ==========================================

  async function verwijderen(type, id) {
    const configuratie = {
      dagen: {
        naamVeld: "dagnaam",
        idVeld: "dag_id",
        basis: "dagen"
      },

      lesuren: {
        naamVeld: "uur",
        idVeld: "lesuur_id",
        basis: "lesuren"
      },

      lokalen: {
        naamVeld: "lokaalnaam",
        idVeld: "lokaal_id",
        basis: "lokalen"
      }
    };

    const config = configuratie[type];

    const item = instellingen[type].find(
      record => Number(record[config.idVeld]) === Number(id)
    );

    if (!item) {
      melding("Fout", "Deze registratie bestaat niet meer.", "error");
      return;
    }

    const naam = item[config.naamVeld];

    const akkoord = confirm(
      `Weet je zeker dat je "${naam}" wilt verwijderen?`
    );

    if (!akkoord) {
      return;
    }

    try {
      const data = await verzoek(
        `${API}/${config.basis}/${id}`,
        {
          method: "DELETE"
        }
      );

      if (bewerking[type] === id || Number(bewerking[type]) === Number(id)) {
        resetFormulier(type);
      }

      await laadInstellingen();

      melding(
        "Verwijderd",
        data.bericht || `"${naam}" is verwijderd.`
      );

    } catch (error) {
      melding(
        "Verwijderen niet mogelijk",
        error.message,
        "error"
      );
    }
  }


  // ==========================================
  // LIJSTACTIES
  // ==========================================

  function koppelLijstActies(containerId, type) {
    element(containerId).addEventListener("click", event => {
      const knop = event.target.closest("button[data-action]");

      if (!knop) {
        return;
      }

      const actie = knop.dataset.action;
      const id = knop.dataset.id;

      if (actie === "edit") {
        startBewerken(type, id);
      }

      if (actie === "delete") {
        verwijderen(type, id);
      }
    });
  }


  // ==========================================
  // STARTEN
  // ==========================================

  function start() {
    element("dagForm").addEventListener("submit", event => {
      event.preventDefault();
      opslaan("dagen");
    });

    element("lesuurForm").addEventListener("submit", event => {
      event.preventDefault();
      opslaan("lesuren");
    });

    element("lokaalForm").addEventListener("submit", event => {
      event.preventDefault();
      opslaan("lokalen");
    });

    element("dagAnnuleren").addEventListener("click", () => {
      resetFormulier("dagen");
    });

    element("lesuurAnnuleren").addEventListener("click", () => {
      resetFormulier("lesuren");
    });

    element("lokaalAnnuleren").addEventListener("click", () => {
      resetFormulier("lokalen");
    });

    koppelLijstActies("dagenLijst", "dagen");
    koppelLijstActies("lesurenLijst", "lesuren");
    koppelLijstActies("lokalenLijst", "lokalen");

    laadInstellingen();
  }


  start();

})();
