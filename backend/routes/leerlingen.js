
const express = require("express");
const router = express.Router();
const supabase = require("../config/supabase");

// ==========================================
// HULPFUNCTIES
// ==========================================

function valideerId(waarde) {
  const id = Number(waarde);

  return Number.isInteger(id) && id > 0
    ? id
    : null;
}

function valideerNaam(waarde) {
  return (
    typeof waarde === "string" &&
    waarde.trim().length > 0 &&
    waarde.trim().length <= 100
  );
}

function databaseFout(error, res) {
  console.error("Leerlingenbeheer:", error);

  if (error.code === "23505") {
    return res.status(409).json({
      fout: "Deze registratie bestaat al."
    });
  }

  if (error.code === "23503") {
    return res.status(409).json({
      fout:
        "Deze leerling kan niet worden verwijderd of gewijzigd omdat er nog gegevens aan gekoppeld zijn."
    });
  }

  return res.status(500).json({
    fout: "Er is iets misgegaan bij het verwerken van de leerling."
  });
}


// ==========================================
// ALLE LEERLING-VAKKOPPELINGEN OPHALEN
// ==========================================

async function haalAlleLeerlingVakken() {
  const paginaGrootte = 1000;
  let vanaf = 0;
  const alleKoppelingen = [];

  while (true) {
    const { data, error } = await supabase
      .from("leerling_vak")
      .select("leerling_id, vak_id")
      .order("leerling_id", { ascending: true })
      .order("vak_id", { ascending: true })
      .range(vanaf, vanaf + paginaGrootte - 1);

    if (error) {
      throw error;
    }

    const resultaten = data || [];

    alleKoppelingen.push(...resultaten);

    if (resultaten.length < paginaGrootte) {
      break;
    }

    vanaf += paginaGrootte;
  }

  return alleKoppelingen;
}


// ==========================================
// ALLE BENODIGDE GEGEVENS OPHALEN
// ==========================================

router.get("/opties", async (req, res) => {
  try {
    const [
      leerlingenResultaat,
      klassenResultaat,
      vakkenResultaat
    ] = await Promise.all([
      supabase
        .from("leerling")
        .select("leerling_id, voornaam, achternaam, klas_id")
        .order("achternaam"),

      supabase
        .from("klas")
        .select("klas_id, klasnaam")
        .order("klasnaam"),

      supabase
        .from("vak")
        .select("vak_id, vaknaam")
        .order("vaknaam")
    ]);

    const resultaten = [
      leerlingenResultaat,
      klassenResultaat,
      vakkenResultaat
    ];

    const fout = resultaten.find(
      (resultaat) => resultaat.error
    );

    if (fout) {
      return databaseFout(fout.error, res);
    }

    const leerlingVakken = await haalAlleLeerlingVakken();

    res.json({
      leerlingen: leerlingenResultaat.data || [],
      klassen: klassenResultaat.data || [],
      vakken: vakkenResultaat.data || [],
      leerlingVakken
    });

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// LEERLING TOEVOEGEN
// ==========================================

router.post("/", async (req, res) => {
  try {
    const { voornaam, achternaam, klas_id } = req.body;

    if (
      !valideerNaam(voornaam) ||
      !valideerNaam(achternaam)
    ) {
      return res.status(400).json({
        fout: "Vul een geldige voornaam en achternaam in."
      });
    }

    const klasId = valideerId(klas_id);

    if (!klasId) {
      return res.status(400).json({
        fout: "Selecteer een geldige klas."
      });
    }

    const { data, error } = await supabase
      .from("leerling")
      .insert({
        voornaam: voornaam.trim(),
        achternaam: achternaam.trim(),
        klas_id: klasId
      })
      .select("leerling_id, voornaam, achternaam, klas_id")
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    res.status(201).json(data);

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// LEERLING WIJZIGEN
// ==========================================

router.put("/:leerlingId", async (req, res) => {
  try {
    const leerlingId = valideerId(req.params.leerlingId);
    const { voornaam, achternaam, klas_id } = req.body;

    if (!leerlingId) {
      return res.status(400).json({
        fout: "Ongeldig leerlingnummer."
      });
    }

    if (
      !valideerNaam(voornaam) ||
      !valideerNaam(achternaam)
    ) {
      return res.status(400).json({
        fout: "Vul een geldige voornaam en achternaam in."
      });
    }

    const klasId = valideerId(klas_id);

    if (!klasId) {
      return res.status(400).json({
        fout: "Selecteer een geldige klas."
      });
    }

    const { data, error } = await supabase
      .from("leerling")
      .update({
        voornaam: voornaam.trim(),
        achternaam: achternaam.trim(),
        klas_id: klasId
      })
      .eq("leerling_id", leerlingId)
      .select("leerling_id, voornaam, achternaam, klas_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        fout: "Deze leerling bestaat niet."
      });
    }

    res.json(data);

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// LEERLING VERWIJDEREN
// ==========================================

router.delete("/:leerlingId", async (req, res) => {
  try {
    const leerlingId = valideerId(req.params.leerlingId);

    if (!leerlingId) {
      return res.status(400).json({
        fout: "Ongeldig leerlingnummer."
      });
    }

    // Controleer of de leerling nog aan vakken gekoppeld is.
    const {
      data: koppelingen,
      error: koppelingFout
    } = await supabase
      .from("leerling_vak")
      .select("vak_id")
      .eq("leerling_id", leerlingId);

    if (koppelingFout) {
      return databaseFout(koppelingFout, res);
    }

    if (koppelingen && koppelingen.length > 0) {
      return res.status(409).json({
        fout:
          "Deze leerling is nog aan vakken gekoppeld. Verwijder eerst de vakkoppelingen."
      });
    }

    const { data, error } = await supabase
      .from("leerling")
      .delete()
      .eq("leerling_id", leerlingId)
      .select("leerling_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        fout: "Deze leerling bestaat niet."
      });
    }

    res.json({
      bericht: "Leerling verwijderd."
    });

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// VAK AAN LEERLING KOPPELEN
// ==========================================

router.post("/:leerlingId/vakken", async (req, res) => {
  try {
    const leerlingId = valideerId(req.params.leerlingId);
    const vakId = valideerId(req.body.vak_id);

    if (!leerlingId || !vakId) {
      return res.status(400).json({
        fout: "Selecteer een geldige leerling en een geldig vak."
      });
    }

    const { data, error } = await supabase
      .from("leerling_vak")
      .insert({
        leerling_id: leerlingId,
        vak_id: vakId
      })
      .select("leerling_id, vak_id")
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    res.status(201).json({
      bericht: "Het vak is aan de leerling gekoppeld.",
      data
    });

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// VAK ONTKOPPELEN VAN LEERLING
// ==========================================

router.delete(
  "/:leerlingId/vakken/:vakId",
  async (req, res) => {
    try {
      const leerlingId = valideerId(req.params.leerlingId);
      const vakId = valideerId(req.params.vakId);

      if (!leerlingId || !vakId) {
        return res.status(400).json({
          fout: "Ongeldige leerling- of vakkeuze."
        });
      }

      const { data, error } = await supabase
        .from("leerling_vak")
        .delete()
        .eq("leerling_id", leerlingId)
        .eq("vak_id", vakId)
        .select("leerling_id, vak_id")
        .maybeSingle();

      if (error) {
        return databaseFout(error, res);
      }

      if (!data) {
        return res.status(404).json({
          fout: "Deze vakkoppeling bestaat niet."
        });
      }

      res.json({
        bericht: "Vakkenkoppeling verwijderd."
      });

    } catch (error) {
      databaseFout(error, res);
    }
  }
);


module.exports = router;
