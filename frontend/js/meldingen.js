
(() => {
  "use strict";

  // Container voor alle meldingen ophalen of aanmaken.
  function haalContainer() {
    let container = document.getElementById("meldingContainer");

    if (!container) {
      container = document.createElement("div");

      container.id = "meldingContainer";
      container.className = "melding-container";

      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-relevant", "additions");

      document.body.appendChild(container);
    }

    return container;
  }


  // Algemene meldingsfunctie.
  window.toonToast = function (titel, bericht, type = "success") {
    const toegestaneTypes = [
      "success",
      "error",
      "info"
    ];

    if (!toegestaneTypes.includes(type)) {
      type = "success";
    }

    const container = haalContainer();

    // Hoofdelement.
    const toast = document.createElement("div");

    toast.className = `melding-toast melding-${type}`;

    toast.setAttribute(
      "role",
      type === "error" ? "alert" : "status"
    );

    // Icoon.
    const icoon = document.createElement("span");

    icoon.className = "melding-icoon";

    if (type === "success") {
      icoon.textContent = "✓";
    } else if (type === "error") {
      icoon.textContent = "!";
    } else {
      icoon.textContent = "i";
    }

    // Tekstgedeelte.
    const inhoud = document.createElement("div");

    inhoud.className = "melding-inhoud";

    const titelElement = document.createElement("strong");

    titelElement.textContent = titel;

    const berichtElement = document.createElement("p");

    berichtElement.textContent = bericht;

    inhoud.append(titelElement, berichtElement);

    // Sluitknop.
    const sluitKnop = document.createElement("button");

    sluitKnop.type = "button";
    sluitKnop.className = "melding-sluiten";
    sluitKnop.textContent = "×";

    sluitKnop.setAttribute(
      "aria-label",
      "Melding sluiten"
    );

    // Alles samenvoegen.
    toast.append(
      icoon,
      inhoud,
      sluitKnop
    );

    container.appendChild(toast);

    // Melding automatisch verwijderen.
    let verwijderTimer;

    function verwijderMelding() {
      window.clearTimeout(verwijderTimer);
      toast.remove();
    }

    sluitKnop.addEventListener(
      "click",
      verwijderMelding
    );

    // Na zes seconden verdwijnt de melding automatisch.
    verwijderTimer = window.setTimeout(
      verwijderMelding,
      6000
    );
  };


  console.info("Meldingssysteem is geladen.");

})();
