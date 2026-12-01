
(() => {
  const API = "/api/leerlingen";

  const leerlingForm = document.getElementById("leerlingForm");
  const voornaamInput = document.getElementById("voornaam");
  const achternaamInput = document.getElementById("achternaam");
  const klasSelect = document.getElementById("klas");
  const formTitel = document.getElementById("leerlingFormTitel");
  const opslaanKnop = document.getElementById("leerlingOpslaan");
  const annuleerKnop = document.getElementById("leerlingAnnuleren");

  const leerlingenTbody = document.getElementById("leerlingenTbody");
  const leerlingenAantal = document.getElementById("leerlingenAantal");
  const leerlingenLeeg = document.getElementById("leerlingenLeeg");
  const zoekInput = document.getElementById("leerlingZoeken");
  const filterKlas = document.getElementById("filterKlas");

  const vakkenPaneel = document.getElementById("leerlingVakkenPaneel");
  const geselecteerdeTekst = document.getElementById("geselecteerdeLeerlingTekst");
  const vakForm = document.getElementById("leerlingVakForm");
  const vakKiezen = document.getElementById("vakKiezen");
  const vakkenLijst = document.getElementById("leerlingVakkenLijst");

  let leerlingen = [];
  let klassen = [];
  let vakken = [];
  let leerlingVakken = [];
  let bewerkId = null;
  let geselecteerdeLeerling = null;

  function melding(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      alert(`${titel}\n${bericht}`);
    }
  }

  function escapeHtml(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, teken => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[teken]);
  }

  function zelfdeId(a, b) {
   return Number(a) === Number(b);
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
      throw new Error(data.fout || "Er is iets misgegaan.");
    }

    return data;
  }

  async function laadGegevens() {
    try {
      const data = await verzoek(`${API}/opties`);

      leerlingen = data.leerlingen || [];
      klassen = data.klassen || [];
      vakken = data.vakken || [];
      leerlingVakken = data.leerlingVakken || [];

      vulKlassen();
      vulVakken();
      toonLeerlingen();

      if (geselecteerdeLeerling) {
        const bestaat = leerlingen.find(
          leerling => zelfdeId(
            leerling.leerling_id,
            geselecteerdeLeerling.leerling_id
          )
        );

        if (bestaat) {
          geselecteerdeLeerling = bestaat;
          toonLeerlingVakken();
        } else {
          geselecteerdeLeerling = null;
          vakkenPaneel.hidden = true;
        }
      }
    } catch (error) {
      melding("Fout", error.message, "error");
    }
  }

  function vulKlassen() {
    const opties = klassen.map(klas =>
      `<option value="${klas.klas_id}">${escapeHtml(klas.klasnaam)}</option>`
    ).join("");

    klasSelect.innerHTML =
      '<option value="">Selecteer een klas</option>' + opties;

    filterKlas.innerHTML =
      '<option value="">Alle klassen</option>' + opties;
  }

  function vulVakken() {
    vakKiezen.innerHTML =
      '<option value="">Selecteer een vak</option>' +
      vakken.map(vak =>
        `<option value="${vak.vak_id}">${escapeHtml(vak.vaknaam)}</option>`
      ).join("");
  }

  function toonLeerlingen() {
    const zoekterm = zoekInput.value.trim().toLowerCase();
    const klasFilter = filterKlas.value;

    const gefilterd = leerlingen.filter(leerling => {
      const naam = `${leerling.voornaam} ${leerling.achternaam}`.toLowerCase();

      return (
        naam.includes(zoekterm) &&
        (!klasFilter || String(leerling.klas_id) === klasFilter)
      );
    });

    leerlingenAantal.textContent = `${gefilterd.length} leerlingen`;
    leerlingenLeeg.hidden = gefilterd.length > 0;

    leerlingenTbody.innerHTML = gefilterd.map(leerling => {
      const klas = klassen.find(item => item.klas_id === leerling.klas_id);

      return `
        <tr>
          <td>${escapeHtml(leerling.voornaam)} ${escapeHtml(leerling.achternaam)}</td>
          <td>${escapeHtml(klas?.klasnaam || "Onbekend")}</td>
          <td>
            <div class="leerling-acties">
              <button type="button" class="leerling-btn-secondary"
                data-actie="vakken" data-id="${leerling.leerling_id}">
                Vakken
              </button>
              <button type="button" class="leerling-btn-secondary"
                data-actie="bewerken" data-id="${leerling.leerling_id}">
                Bewerken
              </button>
              <button type="button" class="leerling-btn-danger"
                data-actie="verwijderen" data-id="${leerling.leerling_id}">
                Verwijderen
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  function resetFormulier() {
    leerlingForm.reset();
    bewerkId = null;
    formTitel.textContent = "Nieuwe leerling toevoegen";
    opslaanKnop.textContent = "Leerling toevoegen";
    annuleerKnop.hidden = true;
  }

  leerlingForm.addEventListener("submit", async event => {
    event.preventDefault();

    const gegevens = {
      voornaam: voornaamInput.value.trim(),
      achternaam: achternaamInput.value.trim(),
      klas_id: Number(klasSelect.value)
    };

    try {
      if (bewerkId) {
        await verzoek(`${API}/${bewerkId}`, {
          method: "PUT",
          body: JSON.stringify(gegevens)
        });
        melding("Leerling gewijzigd", "De gegevens zijn opgeslagen.");
      } else {
        await verzoek(API, {
          method: "POST",
          body: JSON.stringify(gegevens)
        });
        melding("Leerling toegevoegd", "De leerling is opgeslagen.");
      }

      resetFormulier();
      await laadGegevens();
    } catch (error) {
      melding("Opslaan mislukt", error.message, "error");
    }
  });

  annuleerKnop.addEventListener("click", resetFormulier);

  leerlingenTbody.addEventListener("click", async event => {
    const knop = event.target.closest("button[data-actie]");
    if (!knop) return;

    const id = Number(knop.dataset.id);
    const leerling = leerlingen.find(item => item.leerling_id === id);
    if (!leerling) return;

    const actie = knop.dataset.actie;

    if (actie === "bewerken") {
      bewerkId = id;
      voornaamInput.value = leerling.voornaam;
      achternaamInput.value = leerling.achternaam;
      klasSelect.value = String(leerling.klas_id);

      formTitel.textContent = "Leerling wijzigen";
      opslaanKnop.textContent = "Wijzigingen opslaan";
      annuleerKnop.hidden = false;

      leerlingForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (actie === "verwijderen") {
      const akkoord = confirm(
        `Weet je zeker dat je ${leerling.voornaam} ${leerling.achternaam} wilt verwijderen?`
      );

      if (!akkoord) return;

      try {
        await verzoek(`${API}/${id}`, { method: "DELETE" });

        if (geselecteerdeLeerling?.leerling_id === id) {
          geselecteerdeLeerling = null;
          vakkenPaneel.hidden = true;
        }

        melding("Leerling verwijderd", "De leerling is verwijderd.");
        resetFormulier();
        await laadGegevens();
      } catch (error) {
        melding("Verwijderen mislukt", error.message, "error");
      }
    }

    if (actie === "vakken") {
      geselecteerdeLeerling = leerling;
      toonLeerlingVakken();
      vakkenPaneel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  function toonLeerlingVakken() {
  if (!geselecteerdeLeerling) return;

  vakkenPaneel.hidden = false;

  geselecteerdeTekst.textContent =
    `${geselecteerdeLeerling.voornaam} ${geselecteerdeLeerling.achternaam}`;

  // Haal alle vaknummers van deze leerling op.
  // Zet de nummers eerst om naar getallen om typeverschillen te voorkomen.
  const gekoppeldeIds = new Set(
    leerlingVakken
      .filter(koppeling =>
        zelfdeId(
          koppeling.leerling_id,
          geselecteerdeLeerling.leerling_id
        )
      )
      .map(koppeling => Number(koppeling.vak_id))
  );

  // Zoek de bijbehorende vakken op.
  const gekoppeldeVakken = vakken.filter(vak =>
    gekoppeldeIds.has(Number(vak.vak_id))
  );

  // Toon alleen vakken die nog niet gekoppeld zijn.
  const beschikbareVakken = vakken.filter(vak =>
    !gekoppeldeIds.has(Number(vak.vak_id))
  );

  vakKiezen.innerHTML =
    '<option value="">Selecteer een vak</option>' +
    beschikbareVakken.map(vak =>
      `<option value="${vak.vak_id}">${escapeHtml(vak.vaknaam)}</option>`
    ).join("");

  // Toon een melding als er nog geen vakken gekoppeld zijn.
  if (gekoppeldeVakken.length === 0) {
    vakkenLijst.innerHTML =
      "<p>Deze leerling heeft nog geen vakken.</p>";
    return;
  }

  // Toon alle gekoppelde vakken.
  vakkenLijst.innerHTML = gekoppeldeVakken.map(vak => `
    <div class="leerling-vak-item">
      <span>${escapeHtml(vak.vaknaam)}</span>

      <button
        type="button"
        class="leerling-btn-danger"
        data-vak-id="${vak.vak_id}"
      >
        Ontkoppelen
      </button>
    </div>
  `).join("");
}

  vakForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!geselecteerdeLeerling || !vakKiezen.value) return;

    try {
      await verzoek(
        `${API}/${geselecteerdeLeerling.leerling_id}/vakken`,
        {
          method: "POST",
          body: JSON.stringify({ vak_id: Number(vakKiezen.value) })
        }
      );

      melding("Vak gekoppeld", "Het vak is aan de leerling gekoppeld.");
      await laadGegevens();
    } catch (error) {
      melding("Koppelen mislukt", error.message, "error");
    }
  });

  vakkenLijst.addEventListener("click", async event => {
    const knop = event.target.closest("button[data-vak-id]");
    if (!knop || !geselecteerdeLeerling) return;

    const vakId = Number(knop.dataset.vakId);

    if (!confirm("Weet je zeker dat je dit vak wilt ontkoppelen?")) {
      return;
    }

    try {
      await verzoek(
        `${API}/${geselecteerdeLeerling.leerling_id}/vakken/${vakId}`,
        { method: "DELETE" }
      );

      melding("Vak ontkoppeld", "De vakkenkoppeling is verwijderd.");
      await laadGegevens();
    } catch (error) {
      melding("Ontkoppelen mislukt", error.message, "error");
    }
  });

  zoekInput.addEventListener("input", toonLeerlingen);
  filterKlas.addEventListener("change", toonLeerlingen);

  laadGegevens();
})();
