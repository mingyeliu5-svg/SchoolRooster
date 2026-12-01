
(() => {
  const API = "/api/klassen";

  const klasForm = document.getElementById("klasForm");
  const klasnaamInput = document.getElementById("klasnaam");
  const klasFormTitel = document.getElementById("klasFormTitel");
  const klasOpslaan = document.getElementById("klasOpslaan");
  const klasAnnuleren = document.getElementById("klasAnnuleren");

  const klassenTbody = document.getElementById("klassenTbody");
  const klassenAantal = document.getElementById("klassenAantal");
  const klassenLeeg = document.getElementById("klassenLeeg");
  const klasZoeken = document.getElementById("klasZoeken");

  const klasLeerlingenPaneel = document.getElementById("klasLeerlingenPaneel");
  const geselecteerdeKlasTekst = document.getElementById("geselecteerdeKlasTekst");
  const klasLeerlingenTbody = document.getElementById("klasLeerlingenTbody");
  const klasLeerlingenLeeg = document.getElementById("klasLeerlingenLeeg");

  let klassen = [];
  let leerlingen = [];
  let lessen = [];
  let toetsen = [];
  let bewerkKlasId = null;

  function toonMelding(titel, bericht, type = "success") {
    if (typeof window.toonToast === "function") {
      window.toonToast(titel, bericht, type);
    } else {
      alert(`${titel}\n\n${bericht}`);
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

  async function api(url, opties = {}) {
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

  async function laadKlassen() {
    klassenTbody.innerHTML = `
      <tr><td colspan="5">Klassen worden geladen...</td></tr>
    `;

    try {
      const data = await api(`${API}/opties`);

      klassen = data.klassen || [];
      leerlingen = data.leerlingen || [];
      lessen = data.lessen || [];
      toetsen = data.toetsen || [];

      toonKlassen();

    } catch (error) {
      klassenTbody.innerHTML = `
        <tr><td colspan="5">${escapeHtml(error.message)}</td></tr>
      `;

      toonMelding("Fout", error.message, "error");
    }
  }

  function toonKlassen() {
    const zoekterm = klasZoeken.value.trim().toLowerCase();

    const gefilterd = klassen.filter(klas =>
      klas.klasnaam.toLowerCase().includes(zoekterm)
    );

    klassenAantal.textContent = gefilterd.length;

    klassenLeeg.hidden = gefilterd.length > 0;

    if (gefilterd.length === 0) {
      klassenTbody.innerHTML = "";
      return;
    }

    klassenTbody.innerHTML = gefilterd.map(klas => {
      const aantalLeerlingen = leerlingen.filter(
        leerling => leerling.klas_id === klas.klas_id
      ).length;

      const aantalLessen = lessen.filter(
        les => les.klas_id === klas.klas_id
      ).length;

      const aantalToetsen = toetsen.filter(
        toets => toets.klas_id === klas.klas_id
      ).length;

      return `
        <tr>
          <td><strong>${escapeHtml(klas.klasnaam)}</strong></td>
          <td>${aantalLeerlingen}</td>
          <td>${aantalLessen}</td>
          <td>${aantalToetsen}</td>
          <td>
            <div class="klas-actieknoppen">
              <button
                type="button"
                class="klas-actie-bekijken"
                data-actie="bekijken"
                data-id="${klas.klas_id}"
              >Leerlingen</button>

              <button
                type="button"
                class="klas-actie-wijzigen"
                data-actie="wijzigen"
                data-id="${klas.klas_id}"
              >Wijzigen</button>

              <button
                type="button"
                class="klas-actie-verwijderen"
                data-actie="verwijderen"
                data-id="${klas.klas_id}"
              >Verwijderen</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  function resetFormulier() {
    bewerkKlasId = null;
    klasForm.reset();

    klasFormTitel.textContent = "Nieuwe klas toevoegen";
    klasOpslaan.textContent = "Klas toevoegen";
    klasAnnuleren.hidden = true;
  }

  async function opslaanKlas(event) {
    event.preventDefault();

    const klasnaam = klasnaamInput.value.trim();

    if (!klasnaam) {
      toonMelding("Controleer je invoer", "Vul een klasnaam in.", "error");
      return;
    }

    klasOpslaan.disabled = true;

    try {
      if (bewerkKlasId) {
        await api(`${API}/${bewerkKlasId}`, {
          method: "PUT",
          body: JSON.stringify({ klasnaam })
        });

        toonMelding("Klas gewijzigd", `${klasnaam} is bijgewerkt.`);
      } else {
        await api(API, {
          method: "POST",
          body: JSON.stringify({ klasnaam })
        });

        toonMelding("Klas toegevoegd", `${klasnaam} is toegevoegd.`);
      }

      resetFormulier();
      await laadKlassen();

    } catch (error) {
      toonMelding("Opslaan mislukt", error.message, "error");
    } finally {
      klasOpslaan.disabled = false;
    }
  }

  function wijzigKlas(id) {
    const klas = klassen.find(item => item.klas_id === id);

    if (!klas) return;

    bewerkKlasId = id;
    klasnaamInput.value = klas.klasnaam;

    klasFormTitel.textContent = "Klas wijzigen";
    klasOpslaan.textContent = "Wijzigingen opslaan";
    klasAnnuleren.hidden = false;

    klasnaamInput.focus();
    klasForm.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function verwijderKlas(id) {
    const klas = klassen.find(item => item.klas_id === id);

    if (!klas) return;

    const bevestiging = confirm(
      `Weet je zeker dat je ${klas.klasnaam} wilt verwijderen?\n\n` +
      "Dit kan alleen als er geen leerlingen, lessen of toetsen meer aan gekoppeld zijn."
    );

    if (!bevestiging) return;

    try {
      const resultaat = await api(`${API}/${id}`, {
        method: "DELETE"
      });

      toonMelding("Klas verwijderd", resultaat.bericht);
      await laadKlassen();

      if (bewerkKlasId === id) resetFormulier();

      if (geselecteerdeKlasId === id) {
        klasLeerlingenPaneel.hidden = true;
        geselecteerdeKlasId = null;
      }

    } catch (error) {
      toonMelding("Verwijderen mislukt", error.message, "error");
    }
  }

  let geselecteerdeKlasId = null;

  function bekijkLeerlingen(id) {
    const klas = klassen.find(item => item.klas_id === id);

    if (!klas) return;

    geselecteerdeKlasId = id;

    const klasLeerlingen = leerlingen
      .filter(leerling => leerling.klas_id === id)
      .sort((a, b) => a.achternaam.localeCompare(b.achternaam, "nl"));

    geselecteerdeKlasTekst.textContent =
      `${klas.klasnaam} · ${klasLeerlingen.length} leerlingen`;

    klasLeerlingenLeeg.hidden = klasLeerlingen.length > 0;

    klasLeerlingenTbody.innerHTML = klasLeerlingen.map(leerling => `
      <tr>
        <td>${escapeHtml(leerling.voornaam)}</td>
        <td>${escapeHtml(leerling.achternaam)}</td>
      </tr>
    `).join("");

    klasLeerlingenPaneel.hidden = false;
    klasLeerlingenPaneel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  klasForm.addEventListener("submit", opslaanKlas);
  klasAnnuleren.addEventListener("click", resetFormulier);
  klasZoeken.addEventListener("input", toonKlassen);

  klassenTbody.addEventListener("click", event => {
    const knop = event.target.closest("button[data-actie]");

    if (!knop) return;

    const id = Number(knop.dataset.id);
    const actie = knop.dataset.actie;

    if (actie === "bekijken") bekijkLeerlingen(id);
    if (actie === "wijzigen") wijzigKlas(id);
    if (actie === "verwijderen") verwijderKlas(id);
  });

  laadKlassen();
})();
