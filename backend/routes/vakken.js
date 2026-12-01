const express = require("express");
const supabase = require("../config/supabase");

const router = express.Router();


// ==========================================
// 1. ALLE LEERLING-VAKKOPPELINGEN OPHALEN
// ==========================================

async function haalAlleLeerlingVakken() {
  const batchGrootte = 1000;

  let alleKoppelingen = [];
  let vanaf = 0;

  while (true) {
    const { data, error } = await supabase
      .from("leerling_vak")
      .select("leerling_id, vak_id")
      .order("vak_id", { ascending: true })
      .order("leerling_id", { ascending: true })
      .range(vanaf, vanaf + batchGrootte - 1);

    if (error) {
      console.error(
        "Fout bij ophalen leerling-vakkoppelingen:",
        error
      );

      return {
        data: null,
        error
      };
    }

    alleKoppelingen.push(...(data || []));

    // Minder dan 1.000 resultaten betekent
    // dat alle koppelingen zijn opgehaald.

    if (!data || data.length < batchGrootte) {
      break;
    }

    vanaf += batchGrootte;
  }

  return {
    data: alleKoppelingen,
    error: null
  };
}


// ==========================================
// 2. HULPFUNCTIES
// ==========================================

function valideerId(waarde) {
  const nummer = Number(waarde);

  return Number.isInteger(nummer) && nummer > 0
    ? nummer
    : null;
}


function valideerVaknaam(waarde) {
  if (typeof waarde !== "string") {
    return null;
  }

  const naam = waarde.trim();

  if (!naam || naam.length > 100) {
    return null;
  }

  return naam;
}


function databaseFout(
  error,
  res,
  duplicateMessage = "Deze registratie bestaat al."
) {
  console.error("Vakkenbeheer:", error);

  if (error?.code === "23505") {
    return res.status(409).json({
      success: false,
      message: duplicateMessage
    });
  }

  if (error?.code === "23503") {
    return res.status(400).json({
      success: false,
      message: "De gekozen docent, leerling of het vak bestaat niet."
    });
  }

  return res.status(500).json({
    success: false,
    message: "Er is iets misgegaan bij het verwerken van de gegevens."
  });
}


// ==========================================
// 3. ALLE GEGEVENS VOOR VAKKENBEHEER
// ==========================================

router.get("/opties", async (req, res) => {
  try {
    const [
      vakken,
      docenten,
      leerlingen,
      klassen,
      docentVakken,
      leerlingVakken
    ] = await Promise.all([
      supabase
        .from("vak")
        .select("vak_id, vaknaam")
        .order("vaknaam"),

      supabase
        .from("docent")
        .select("docent_id, voornaam, achternaam")
        .order("achternaam"),

      supabase
        .from("leerling")
        .select("leerling_id, voornaam, achternaam, klas_id")
        .order("achternaam"),

      supabase
        .from("klas")
        .select("klas_id, klasnaam")
        .order("klasnaam"),

      supabase
        .from("docent_vak")
        .select("docent_id, vak_id"),

      // Let op: hier halen we alle koppelingen op,
      // dus niet alleen de eerste 1.000 resultaten.

      haalAlleLeerlingVakken()
    ]);

    const resultaten = [
      vakken,
      docenten,
      leerlingen,
      klassen,
      docentVakken,
      leerlingVakken
    ];

    const fout = resultaten.find(
      (resultaat) => resultaat.error
    );

    if (fout) {
      return databaseFout(fout.error, res);
    }

    res.json({
      success: true,
      data: {
        vakken: vakken.data || [],
        docenten: docenten.data || [],
        leerlingen: leerlingen.data || [],
        klassen: klassen.data || [],
        docentVakken: docentVakken.data || [],
        leerlingVakken: leerlingVakken.data || []
      }
    });

  } catch (error) {
    console.error("Fout bij laden van vakkenbeheer:", error);

    databaseFout(error, res);
  }
});


// ==========================================
// 4. NIEUW VAK TOEVOEGEN
// ==========================================

router.post("/", async (req, res) => {
  try {
    const vaknaam = valideerVaknaam(req.body.vaknaam);

    if (!vaknaam) {
      return res.status(400).json({
        success: false,
        message: "Vul een geldige vaknaam in van maximaal 100 tekens."
      });
    }

    const { data, error } = await supabase
      .from("vak")
      .insert({ vaknaam })
      .select("vak_id, vaknaam")
      .single();

    if (error) {
      return databaseFout(
        error,
        res,
        "Dit vak bestaat al."
      );
    }

    res.status(201).json({
      success: true,
      message: "Het vak is succesvol toegevoegd.",
      data
    });

  } catch (error) {
    console.error("Fout bij toevoegen van vak:", error);

    databaseFout(error, res);
  }
});


// ==========================================
// 5. VAK WIJZIGEN
// ==========================================

router.put("/:vakId", async (req, res) => {
  try {
    const vakId = valideerId(req.params.vakId);
    const vaknaam = valideerVaknaam(req.body.vaknaam);

    if (!vakId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig vak-ID."
      });
    }

    if (!vaknaam) {
      return res.status(400).json({
        success: false,
        message: "Vul een geldige vaknaam in."
      });
    }

    const { data, error } = await supabase
      .from("vak")
      .update({ vaknaam })
      .eq("vak_id", vakId)
      .select("vak_id, vaknaam")
      .maybeSingle();

    if (error) {
      return databaseFout(
        error,
        res,
        "Er bestaat al een vak met deze naam."
      );
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Dit vak bestaat niet."
      });
    }

    res.json({
      success: true,
      message: "Het vak is succesvol gewijzigd.",
      data
    });

  } catch (error) {
    console.error("Fout bij wijzigen van vak:", error);

    databaseFout(error, res);
  }
});


// ==========================================
// 6. VAK VERWIJDEREN
// ==========================================

router.delete("/:vakId", async (req, res) => {
  try {
    const vakId = valideerId(req.params.vakId);

    if (!vakId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig vak-ID."
      });
    }

    // Controleer of het vak nog ergens gebruikt wordt.

    const [
      docenten,
      leerlingen,
      lessen,
      toetsen
    ] = await Promise.all([
      supabase
        .from("docent_vak")
        .select("docent_id", {
          count: "exact",
          head: true
        })
        .eq("vak_id", vakId),

      supabase
        .from("leerling_vak")
        .select("leerling_id", {
          count: "exact",
          head: true
        })
        .eq("vak_id", vakId),

      supabase
        .from("les")
        .select("les_id", {
          count: "exact",
          head: true
        })
        .eq("vak_id", vakId),

      supabase
        .from("toets")
        .select("toets_id", {
          count: "exact",
          head: true
        })
        .eq("vak_id", vakId)
    ]);

    const resultaten = [
      docenten,
      leerlingen,
      lessen,
      toetsen
    ];

    const fout = resultaten.find(
      (resultaat) => resultaat.error
    );

    if (fout) {
      return databaseFout(fout.error, res);
    }

    const aantalDocenten = docenten.count || 0;
    const aantalLeerlingen = leerlingen.count || 0;
    const aantalLessen = lessen.count || 0;
    const aantalToetsen = toetsen.count || 0;

    if (
      aantalDocenten > 0 ||
      aantalLeerlingen > 0 ||
      aantalLessen > 0 ||
      aantalToetsen > 0
    ) {
      return res.status(409).json({
        success: false,
        message:
          `Dit vak kan nog niet worden verwijderd. ` +
          `${aantalDocenten} docentkoppelingen, ` +
          `${aantalLeerlingen} leerlingkoppelingen, ` +
          `${aantalLessen} lessen en ` +
          `${aantalToetsen} toetsen gebruiken dit vak. ` +
          `Verwijder of verplaats deze koppelingen eerst.`
      });
    }

    const { data, error } = await supabase
      .from("vak")
      .delete()
      .eq("vak_id", vakId)
      .select("vak_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Dit vak bestaat niet."
      });
    }

    res.json({
      success: true,
      message: "Het vak is succesvol verwijderd."
    });

  } catch (error) {
    console.error("Fout bij verwijderen van vak:", error);

    databaseFout(error, res);
  }
});


// ==========================================
// 7. DOCENT AAN VAK KOPPELEN
// ==========================================

router.post("/:vakId/docenten", async (req, res) => {
  try {
    const vakId = valideerId(req.params.vakId);
    const docentId = valideerId(req.body.docent_id);

    if (!vakId || !docentId) {
      return res.status(400).json({
        success: false,
        message: "Kies een geldig vak en een geldige docent."
      });
    }

    const { data, error } = await supabase
      .from("docent_vak")
      .insert({
        vak_id: vakId,
        docent_id: docentId
      })
      .select("vak_id, docent_id")
      .single();

    if (error) {
      return databaseFout(
        error,
        res,
        "Deze docent is al aan dit vak gekoppeld."
      );
    }

    res.status(201).json({
      success: true,
      message: "De docent is aan het vak gekoppeld.",
      data
    });

  } catch (error) {
    console.error("Fout bij koppelen van docent:", error);

    databaseFout(error, res);
  }
});


// ==========================================
// 8. DOCENT-VAKKOPPELING VERWIJDEREN
// ==========================================

router.delete(
  "/:vakId/docenten/:docentId",
  async (req, res) => {
    try {
      const vakId = valideerId(req.params.vakId);
      const docentId = valideerId(req.params.docentId);

      if (!vakId || !docentId) {
        return res.status(400).json({
          success: false,
          message: "Ongeldig vak of docent."
        });
      }

      const { data, error } = await supabase
        .from("docent_vak")
        .delete()
        .eq("vak_id", vakId)
        .eq("docent_id", docentId)
        .select("vak_id, docent_id")
        .maybeSingle();

      if (error) {
        return databaseFout(error, res);
      }

      if (!data) {
        return res.status(404).json({
          success: false,
          message: "Deze docentkoppeling bestaat niet."
        });
      }

      res.json({
        success: true,
        message: "De docentkoppeling is verwijderd."
      });

    } catch (error) {
      console.error("Fout bij ontkoppelen van docent:", error);

      databaseFout(error, res);
    }
  }
);


// ==========================================
// 9. LEERLING AAN VAK KOPPELEN
// ==========================================

router.post("/:vakId/leerlingen", async (req, res) => {
  try {
    const vakId = valideerId(req.params.vakId);
    const leerlingId = valideerId(req.body.leerling_id);

    if (!vakId || !leerlingId) {
      return res.status(400).json({
        success: false,
        message: "Kies een geldig vak en een geldige leerling."
      });
    }

    const { data, error } = await supabase
      .from("leerling_vak")
      .insert({
        vak_id: vakId,
        leerling_id: leerlingId
      })
      .select("vak_id, leerling_id")
      .single();

    if (error) {
      return databaseFout(
        error,
        res,
        "Deze leerling is al aan dit vak gekoppeld."
      );
    }

    res.status(201).json({
      success: true,
      message: "De leerling is aan het vak gekoppeld.",
      data
    });

  } catch (error) {
    console.error("Fout bij koppelen van leerling:", error);

    databaseFout(error, res);
  }
});

// ==========================================
// MEERDERE LEERLINGEN TEGELIJK AAN VAK KOPPELEN
// ==========================================

router.post("/:vakId/leerlingen/bulk", async (req, res) => {
  try {
    const vakId = valideerId(req.params.vakId);
    const leerlingIds = req.body.leerling_ids;

    if (!vakId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig vak-ID."
      });
    }

    if (!Array.isArray(leerlingIds) || leerlingIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Selecteer minimaal één leerling."
      });
    }

    const geldigeIds = leerlingIds.map(valideerId);

    if (geldigeIds.some((id) => !id)) {
      return res.status(400).json({
        success: false,
        message: "Een of meerdere leerling-ID's zijn ongeldig."
      });
    }

    // Dubbele ID's uit de selectie verwijderen.
    const uniekeIds = [...new Set(geldigeIds)];

    // Koppelingen voorbereiden.
    const koppelingen = uniekeIds.map((leerlingId) => ({
      vak_id: vakId,
      leerling_id: leerlingId
    }));

    // Koppelingen in één databasebewerking opslaan.
    const { data, error } = await supabase
      .from("leerling_vak")
      .upsert(koppelingen, {
        onConflict: "vak_id,leerling_id",
        ignoreDuplicates: true
      })
      .select("vak_id, leerling_id");

    if (error) {
      return databaseFout(
        error,
        res,
        "Een of meerdere leerlingkoppelingen konden niet worden opgeslagen."
      );
    }

    res.status(201).json({
      success: true,
      message: `${uniekeIds.length} leerling(en) zijn verwerkt.`,
      data: data || []
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});

// ==========================================
// 10. LEERLING-VAKKOPPELING VERWIJDEREN
// ==========================================

router.delete(
  "/:vakId/leerlingen/:leerlingId",
  async (req, res) => {
    try {
      const vakId = valideerId(req.params.vakId);
      const leerlingId = valideerId(req.params.leerlingId);

      if (!vakId || !leerlingId) {
        return res.status(400).json({
          success: false,
          message: "Ongeldig vak of leerling."
        });
      }

      const { data, error } = await supabase
        .from("leerling_vak")
        .delete()
        .eq("vak_id", vakId)
        .eq("leerling_id", leerlingId)
        .select("vak_id, leerling_id")
        .maybeSingle();

      if (error) {
        return databaseFout(error, res);
      }

      if (!data) {
        return res.status(404).json({
          success: false,
          message: "Deze leerlingkoppeling bestaat niet."
        });
      }

      res.json({
        success: true,
        message: "De leerlingkoppeling is verwijderd."
      });

    } catch (error) {
      console.error("Fout bij ontkoppelen van leerling:", error);

      databaseFout(error, res);
    }
  }
);


// ==========================================
// 11. ROUTER EXPORTEREN
// ==========================================

module.exports = router;