// ======================================
// SchoolRooster - Frontend JavaScript
// ======================================


// ======================================
// KLEURTHEMA
// ======================================

const themeToggle = document.getElementById("themeToggle");

const savedTheme = localStorage.getItem("schoolrooster-theme");

if (savedTheme) {
  document.documentElement.dataset.theme = savedTheme;
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.dataset.theme;
    const newTheme = currentTheme === "dark" ? "light" : "dark";

    document.documentElement.dataset.theme = newTheme;
    localStorage.setItem("schoolrooster-theme", newTheme);
  });
}


// ======================================
// ZIJBALK INITIALISEREN
// ======================================

function initialiseerZijbalk() {
  const appShell = document.querySelector(".app-shell");

  if (!appShell) return;

  const sidebar = appShell.querySelector(".sidebar");
  const navigation = sidebar?.querySelector(".navigation");
  const mainContent = appShell.querySelector(".main-content");
  const topbar = mainContent?.querySelector(".topbar");

  if (!sidebar || !navigation) return;


  // --------------------------------------
  // Tekst van de navigatielinks omwikkelen
  // --------------------------------------

  function maakTekstlabel(element, className) {
    if (!element || element.querySelector(`.${className}`)) {
      return;
    }

    const tekstNodes = Array.from(element.childNodes).filter((node) => {
      return (
        node.nodeType === Node.TEXT_NODE &&
        node.textContent.trim() !== ""
      );
    });

    if (tekstNodes.length === 0) return;

    const label = document.createElement("span");
    label.className = className;

    label.textContent = tekstNodes
      .map((node) => node.textContent.trim())
      .join(" ");

    tekstNodes.forEach((node) => node.remove());

    element.appendChild(label);
  }


// --------------------------------------
// Logo en titel voorbereiden
// --------------------------------------

const brand = sidebar.querySelector(".brand");

if (brand) {
  const brandMark = brand.querySelector(".brand-mark");

  // Zoek het tekstelement naast het SR-logo.
  const brandTitle = Array.from(brand.children).find((element) => {
    return element !== brandMark;
  });

  if (brandTitle) {
    brandTitle.classList.add("brand-label");
  } else {
    // Wanneer de titel gewone tekst is,
    // maken we er zelf een tekstelement van.
    maakTekstlabel(brand, "brand-label");
  }
}


  // Navigatieteksten voorbereiden.
  const navLinks = navigation.querySelectorAll(".nav-link");

  navLinks.forEach((link) => {
    maakTekstlabel(link, "nav-link-label");

    const label = link.querySelector(".nav-link-label");

    if (label) {
      link.setAttribute("title", label.textContent.trim());
    }
  });


  // --------------------------------------
  // Knoppen in de bovenbalk
  // --------------------------------------

  let topbarActions = topbar?.querySelector(".topbar-actions");

  if (topbar && !topbarActions) {
    topbarActions = document.createElement("div");
    topbarActions.className = "topbar-actions";

    if (themeToggle && topbar.contains(themeToggle)) {
      topbar.insertBefore(topbarActions, themeToggle);
      topbarActions.appendChild(themeToggle);
    } else {
      topbar.appendChild(topbarActions);
    }
  }


  // --------------------------------------
  // Knop voor het inklappen van de zijbalk
  // --------------------------------------

  let sidebarToggle = topbarActions?.querySelector(".sidebar-toggle");

  if (topbarActions && !sidebarToggle) {
    sidebarToggle = document.createElement("button");

    sidebarToggle.type = "button";
    sidebarToggle.className = "sidebar-toggle";
    sidebarToggle.innerHTML = '<span aria-hidden="true">☰</span>';

    sidebarToggle.setAttribute("aria-label", "Zijbalk inklappen");
    sidebarToggle.setAttribute("aria-expanded", "true");
    sidebarToggle.setAttribute("title", "Zijbalk inklappen");

    topbarActions.prepend(sidebarToggle);
  }

  if (!sidebarToggle) return;


  // --------------------------------------
  // Mobiele achtergrond toevoegen
  // --------------------------------------

  let backdrop = document.querySelector(".sidebar-backdrop");

  if (!backdrop) {
    backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.className = "sidebar-backdrop";

    backdrop.setAttribute("aria-label", "Menu sluiten");
    backdrop.setAttribute("aria-hidden", "true");

    document.body.appendChild(backdrop);
  }


  // --------------------------------------
  // Status van de zijbalk
  // --------------------------------------

  const opslagSleutel = "schoolrooster-sidebar-hover-mode";

  const opgeslagenStatus = localStorage.getItem(opslagSleutel);

  // Standaard automatisch ingeklapt.
  let zijbalkIngeklapt = opgeslagenStatus !== "false";
  let mobielMenuOpen = false;

  function isMobiel() {
    return window.matchMedia("(max-width: 900px)").matches;
  }


  // --------------------------------------
  // Mobiel menu openen en sluiten
  // --------------------------------------

  function sluitMobielMenu() {
    mobielMenuOpen = false;

    appShell.classList.remove("sidebar-open");
    document.body.classList.remove("sidebar-menu-open");

    backdrop.classList.remove("is-visible");
    backdrop.setAttribute("aria-hidden", "true");
  }

  function openMobielMenu() {
    mobielMenuOpen = true;

    appShell.classList.add("sidebar-open");
    document.body.classList.add("sidebar-menu-open");

    backdrop.classList.add("is-visible");
    backdrop.setAttribute("aria-hidden", "false");
  }


  // --------------------------------------
  // Status van de knop bijwerken
  // --------------------------------------

  function werkKnopBij() {
    if (isMobiel()) {
      sidebarToggle.setAttribute("aria-expanded", String(mobielMenuOpen));

      sidebarToggle.setAttribute(
        "aria-label",
        mobielMenuOpen ? "Menu sluiten" : "Menu openen"
      );

      sidebarToggle.setAttribute(
        "title",
        mobielMenuOpen ? "Menu sluiten" : "Menu openen"
      );

      return;
    }

    sidebarToggle.setAttribute(
      "aria-expanded",
      String(!zijbalkIngeklapt)
    );

    sidebarToggle.setAttribute(
      "aria-label",
      zijbalkIngeklapt ? "Zijbalk uitklappen" : "Zijbalk inklappen"
    );

    sidebarToggle.setAttribute(
      "title",
      zijbalkIngeklapt ? "Zijbalk uitklappen" : "Zijbalk inklappen"
    );
  }


  // --------------------------------------
  // Schermmodus instellen
  // --------------------------------------
  function pasSchermmodusToe() {
    if (isMobiel()) {
      appShell.classList.remove("sidebar-collapsed");
      appShell.classList.remove("sidebar-hover-expanded");

      sluitMobielMenu();
    } else {
      sluitMobielMenu();

      appShell.classList.remove("sidebar-hover-expanded");

      if (zijbalkIngeklapt) {
        appShell.classList.add("sidebar-collapsed");
      } else {
        appShell.classList.remove("sidebar-collapsed");
      }
    }

    werkKnopBij();
  }


  // --------------------------------------
  // Klik op de menu-/zijbalkknop
  // --------------------------------------

  sidebarToggle.addEventListener("click", () => {
  if (isMobiel()) {
    if (mobielMenuOpen) {
      sluitMobielMenu();
    } else {
      openMobielMenu();
    }
  } else {
    zijbalkIngeklapt = !zijbalkIngeklapt;

    // Verwijder eerst de tijdelijke hover-weergave.
    appShell.classList.remove("sidebar-hover-expanded");

    // Werk de permanente zijbalkstatus bij.
    appShell.classList.toggle(
      "sidebar-collapsed",
      zijbalkIngeklapt
    );

    // Bewaar de gekozen instelling.
    localStorage.setItem(
      opslagSleutel,
      String(zijbalkIngeklapt)
    );
  }

  werkKnopBij();
});

  // --------------------------------------
  // Klik op de donkere achtergrond
  // --------------------------------------

  backdrop.addEventListener("click", sluitMobielMenu);


  // --------------------------------------
  // Menu sluiten met Escape
  // --------------------------------------

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobielMenuOpen) {
      sluitMobielMenu();
      werkKnopBij();
    }
  });


  // --------------------------------------
  // Menu sluiten na aanklikken navigatielink
  // --------------------------------------

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (isMobiel()) {
        sluitMobielMenu();
        werkKnopBij();
      }
    });
  });


// --------------------------------------
// Automatisch uitklappen bij hover
// --------------------------------------

sidebar.addEventListener("mouseenter", () => {
  if (!isMobiel() && zijbalkIngeklapt) {
    appShell.classList.add("sidebar-hover-expanded");
  }
});

sidebar.addEventListener("mouseleave", () => {
  appShell.classList.remove("sidebar-hover-expanded");
});


// --------------------------------------
// Reageren op schermveranderingen
// --------------------------------------

window.addEventListener("resize", pasSchermmodusToe);


  // --------------------------------------
  // Beginstatus instellen
  // --------------------------------------

  pasSchermmodusToe();
}


// ======================================
// INKLAPBARE TABELLEN EN LIJSTEN
// ======================================

function initialiseerInklapbareLijsten() {
  const tabelSelectors = [
    ".lessen-beheer-tabel",
    ".docenten-tabel",
    ".leerlingen-tabel",
    ".klassen-tabel",
    ".klas-leerlingen-tabel",
    ".vakken-beheer-tabel",
    ".toetsen-tabel"
  ];

  const tabellen = document.querySelectorAll(
    tabelSelectors.join(",")
  );

  const standaardAantal = 10;

  tabellen.forEach((tabel) => {
    const tbody = tabel.tBodies[0];

    if (!tbody) return;

    // Voorkom dat dezelfde tabel meerdere keren wordt geïnitialiseerd.
    if (tabel.dataset.lijstWeergaveGeinitialiseerd === "true") {
      return;
    }

    tabel.dataset.lijstWeergaveGeinitialiseerd = "true";


    // --------------------------------------
    // Bedieningsknop toevoegen
    // --------------------------------------

    const lijstWeergave = document.createElement("div");
    lijstWeergave.className = "lijst-weergave";
    lijstWeergave.hidden = true;

    const knop = document.createElement("button");
    knop.type = "button";
    knop.className = "lijst-weergave-knop";
    knop.setAttribute("aria-expanded", "false");

    lijstWeergave.appendChild(knop);


    // De knop komt direct onder de tabel of de scrollcontainer.
    const tabelContainer = tabel.parentElement;

    if (!tabelContainer || !tabelContainer.parentElement) {
      return;
    }

    tabelContainer.insertAdjacentElement(
      "afterend",
      lijstWeergave
    );


    // --------------------------------------
    // Status van de lijst
    // --------------------------------------

    let uitgebreid = false;


    // --------------------------------------
    // Tabel opnieuw controleren
    // --------------------------------------

    function werkLijstBij() {
      const alleRijen = Array.from(tbody.rows);

      // Verwijder alleen onze eigen inklapklasse.
      alleRijen.forEach((rij) => {
        rij.classList.remove("lijst-regel-verborgen");
      });

      // Rijen die door bestaande filters verborgen zijn,
      // tellen niet mee bij het bepalen van de eerste tien.
      const zichtbareRijen = alleRijen.filter((rij) => {
        return !rij.hidden;
      });


      // Bij maximaal tien zichtbare rijen is geen knop nodig.
      if (zichtbareRijen.length <= standaardAantal) {
        uitgebreid = false;
        lijstWeergave.hidden = true;

        knop.setAttribute("aria-expanded", "false");

        return;
      }


      // Vanaf rij elf worden de overige zichtbare rijen
      // verborgen zolang de lijst niet is uitgeklapt.
      if (!uitgebreid) {
        zichtbareRijen.forEach((rij, index) => {
          if (index >= standaardAantal) {
            rij.classList.add("lijst-regel-verborgen");
          }
        });
      }


      // Knoptekst bijwerken.
      lijstWeergave.hidden = false;

      knop.textContent = uitgebreid
        ? "Toon minder"
        : `Toon alle ${zichtbareRijen.length} regels`;

      knop.setAttribute(
        "aria-expanded",
        String(uitgebreid)
      );
    }


    // --------------------------------------
    // Lijst uitklappen of inklappen
    // --------------------------------------

    knop.addEventListener("click", () => {
      uitgebreid = !uitgebreid;
      werkLijstBij();
    });


    // --------------------------------------
    // Wijzigingen in de tabel volgen
    // --------------------------------------

    const observer = new MutationObserver(() => {
      werkLijstBij();
    });

    observer.observe(tbody, {
      childList: true,
      attributes: true,
      attributeFilter: ["hidden"]
    });


    // Eerste weergave instellen.
    werkLijstBij();
  });
}


// ======================================
// DASHBOARDSTATISTIEKEN
// ======================================

async function laadDashboard() {
  const velden = {
    leerlingen: document.getElementById("statLeerlingen"),
    docenten: document.getElementById("statDocenten"),
    klassen: document.getElementById("statKlassen"),
    vakken: document.getElementById("statVakken"),
    toetsen: document.getElementById("statToetsen")
  };

  if (!Object.values(velden).some(Boolean)) return;

  try {
    const response = await fetch("/api/dashboard");

    if (!response.ok) {
      throw new Error("Dashboardgegevens konden niet worden opgehaald.");
    }

    const resultaat = await response.json();

    if (!resultaat.success || !resultaat.data) {
      throw new Error("Ongeldige dashboardgegevens.");
    }

    Object.entries(velden).forEach(([naam, element]) => {
      if (element) {
        element.textContent = resultaat.data[naam] ?? 0;
      }
    });
  } catch (error) {
    console.error("Fout bij laden dashboard:", error);

    Object.values(velden).forEach((element) => {
      if (element) {
        element.textContent = "!";
        element.title = "Gegevens konden niet worden geladen.";
      }
    });
  }
}


// ======================================
// WEEKROOSTER
// ======================================

const lesuren = [
  "08:30-09:20",
  "09:20-10:10",
  "10:30-11:20",
  "11:20-12:10",
  "12:40-13:30",
  "13:30-14:20",
  "14:30-15:20",
  "15:20-16:10"
];

const dagen = [
  { id: 1, naam: "Maandag" },
  { id: 2, naam: "Dinsdag" },
  { id: 3, naam: "Woensdag" },
  { id: 4, naam: "Donderdag" },
  { id: 5, naam: "Vrijdag" }
];

const klasSelect = document.getElementById("klasSelect");
const roosterTbody = document.getElementById("roosterTbody");
const roosterStatus = document.getElementById("roosterStatus");


// ======================================
// ALLE KLASSEN OPHALEN
// ======================================

async function laadKlassen() {
  if (!klasSelect || !roosterTbody) return;

  try {
    const response = await fetch("/api/rooster/klassen");

    if (!response.ok) {
      throw new Error("Klassen konden niet worden opgehaald.");
    }

    const resultaat = await response.json();

    if (!resultaat.success || !Array.isArray(resultaat.data)) {
      throw new Error("Ongeldige klassen ontvangen.");
    }

    klasSelect.replaceChildren();

    resultaat.data.forEach((klas) => {
      const option = document.createElement("option");
      option.value = klas.klas_id;
      option.textContent = klas.klasnaam;
      klasSelect.appendChild(option);
    });

    if (resultaat.data.length === 0) {
      roosterStatus.textContent = "Er zijn nog geen klassen beschikbaar.";
      return;
    }

    // Toon automatisch het rooster van de eerste klas.
    await laadRooster(klasSelect.value);

  } catch (error) {
    console.error("Fout bij laden klassen:", error);
    roosterStatus.textContent = "De klassen konden niet worden geladen.";
  }
}


// ======================================
// ROOSTER VAN EEN GEKOZEN KLAS OPHALEN
// ======================================

async function laadRooster(klasId) {
  if (!klasId || !roosterTbody) return;

  roosterStatus.textContent = "Rooster wordt geladen...";

  roosterTbody.replaceChildren();

  try {
    const response = await fetch(
      `/api/rooster?klas_id=${encodeURIComponent(klasId)}`
    );

    if (!response.ok) {
      throw new Error("Het rooster kon niet worden opgehaald.");
    }

    const resultaat = await response.json();

    if (!resultaat.success || !Array.isArray(resultaat.data)) {
      throw new Error("Ongeldige roostergegevens ontvangen.");
    }

    toonRooster(resultaat.data);

    roosterStatus.textContent =
      `${resultaat.data.length} lessen gevonden.`;

  } catch (error) {
    console.error("Fout bij laden rooster:", error);

    roosterStatus.textContent =
      "Het rooster kon niet worden geladen.";

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 6;
    cell.textContent = "Er is een fout opgetreden bij het laden.";

    row.appendChild(cell);
    roosterTbody.appendChild(row);
  }
}


// ======================================
// ROOSTER OPBOUWEN IN EEN TABEL
// ======================================

function toonRooster(lessen) {
  roosterTbody.replaceChildren();

  // Zoek lessen op basis van dag en lesuur.
  const roosterMap = new Map();

  lessen.forEach((item) => {
    const sleutel = `${item.dag_id}-${item.lesuur_id}`;
    roosterMap.set(sleutel, item);
  });

  lesuren.forEach((uur, index) => {
    const row = document.createElement("tr");

    // Lesuurkolom
    const tijdCell = document.createElement("td");
    tijdCell.className = "rooster-time";
    tijdCell.textContent = `${index + 1} ${uur}`;
    row.appendChild(tijdCell);

    // Dagkolommen
    dagen.forEach((dag) => {
      const cell = document.createElement("td");
      const item = roosterMap.get(`${dag.id}-${index + 1}`);

      if (item) {
        const les = item.les || {};
        const vak = les.vak?.vaknaam || "Onbekend vak";

        const docent = les.docent
          ? `${les.docent.voornaam} ${les.docent.achternaam}`
          : "Geen docent";

        const lokaal = item.lokaal?.lokaalnaam || "Geen lokaal";

        const card = document.createElement("div");
        card.className = "rooster-lesson";

        const vakElement = document.createElement("strong");
        vakElement.textContent = vak;

        const docentElement = document.createElement("span");
        docentElement.textContent = docent;

        const lokaalElement = document.createElement("small");
        lokaalElement.textContent = lokaal;

        card.append(vakElement, docentElement, lokaalElement);
        cell.appendChild(card);
      } else {
        cell.className = "rooster-empty";
        cell.textContent = "—";
      }

      row.appendChild(cell);
    });

    roosterTbody.appendChild(row);
  });
}


// ======================================
// BIJ EEN ANDERE KLAS HET ROOSTER LADEN
// ======================================

if (klasSelect) {
  klasSelect.addEventListener("change", () => {
    laadRooster(klasSelect.value);
  });
}


// ======================================
// APPLICATIE STARTEN
// ======================================

function startApplicatie() {
  initialiseerZijbalk();
  initialiseerInklapbareLijsten();

  laadDashboard();
  laadKlassen();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApplicatie);
} else {
  startApplicatie();
}