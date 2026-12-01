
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

function valideerKlasnaam(waarde) {
  return (
    typeof waarde === "string" &&
    waarde.trim().length >= 1 &&
    waarde.trim().length <= 100
  );
}

function databaseFout(error, res) {
  console.error("Klassenbeheer:", error);

  if (error.code === "23505") {
    return res.status(409).json({
      fout: "Er bestaat al een klas met deze naam."
    });
  }

  if (error.code === "23503") {
    return res.status(409).json({
      fout: "Deze klas is nog gekoppeld aan andere gegevens."
    });
  }

  if (error.code === "PGRST116") {
    return res.status(404).json({
      fout: "Deze klas is niet gevonden."
    });
  }

  return res.status(500).json({
    fout: "Er is iets misgegaan bij het verwerken van de klas."
  });
}


// ==========================================
// OPTIES EN OVERZICHT OPHALEN
// ==========================================

router.get("/opties", async (req, res) => {
  try {
    const [
      klassenResultaat,
      leerlingenResultaat,
      lessenResultaat,
      toetsenResultaat
    ] = await Promise.all([
      supabase
        .from("klas")
        .select("klas_id, klasnaam")
        .order("klasnaam"),

      supabase
        .from("leerling")
        .select("leerling_id, voornaam, achternaam, klas_id")
        .order("achternaam"),

      supabase
        .from("les")
        .select("les_id, klas_id"),

      supabase
        .from("toets")
        .select("toets_id, klas_id")
    ]);

    const resultaten = [
      klassenResultaat,
      leerlingenResultaat,
      lessenResultaat,
      toetsenResultaat
    ];

    const fout = resultaten.find(resultaat => resultaat.error);

    if (fout) {
      return databaseFout(fout.error, res);
    }

    res.json({
      klassen: klassenResultaat.data,
      leerlingen: leerlingenResultaat.data,
      lessen: lessenResultaat.data,
      toetsen: toetsenResultaat.data
    });

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// KLAS TOEVOEGEN
// ==========================================

router.post("/", async (req, res) => {
  try {
    const { klasnaam } = req.body;

    if (!valideerKlasnaam(klasnaam)) {
      return res.status(400).json({
        fout: "Vul een geldige klasnaam in."
      });
    }

    const { data, error } = await supabase
      .from("klas")
      .insert({
        klasnaam: klasnaam.trim()
      })
      .select()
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
// KLAS WIJZIGEN
// ==========================================

router.put("/:klasId", async (req, res) => {
  try {
    const klasId = valideerId(req.params.klasId);
    const { klasnaam } = req.body;

    if (!klasId) {
      return res.status(400).json({
        fout: "Ongeldig klasnummer."
      });
    }

    if (!valideerKlasnaam(klasnaam)) {
      return res.status(400).json({
        fout: "Vul een geldige klasnaam in."
      });
    }

    const { data, error } = await supabase
      .from("klas")
      .update({
        klasnaam: klasnaam.trim()
      })
      .eq("klas_id", klasId)
      .select()
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    res.json(data);

  } catch (error) {
    databaseFout(error, res);
  }
});


// ==========================================
// KLAS VERWIJDEREN
// ==========================================

router.delete("/:klasId", async (req, res) => {
  try {
    const klasId = valideerId(req.params.klasId);

    if (!klasId) {
      return res.status(400).json({
        fout: "Ongeldig klasnummer."
      });
    }

    // Eerst controleren of de klas bestaat.
    const { data: klas, error: klasFout } = await supabase
      .from("klas")
      .select("klas_id, klasnaam")
      .eq("klas_id", klasId)
      .maybeSingle();

    if (klasFout) {
      return databaseFout(klasFout, res);
    }

    if (!klas) {
      return res.status(404).json({
        fout: "Deze klas bestaat niet."
      });
    }

    // Controleren op gekoppelde leerlingen, lessen en toetsen.
    const [
      leerlingenResultaat,
      lessenResultaat,
      toetsenResultaat
    ] = await Promise.all([
      supabase
        .from("leerling")
        .select("leerling_id")
        .eq("klas_id", klasId),

      supabase
        .from("les")
        .select("les_id")
        .eq("klas_id", klasId),

      supabase
        .from("toets")
        .select("toets_id")
        .eq("klas_id", klasId)
    ]);

    const resultaten = [
      leerlingenResultaat,
      lessenResultaat,
      toetsenResultaat
    ];

    const fout = resultaten.find(resultaat => resultaat.error);

    if (fout) {
      return databaseFout(fout.error, res);
    }

    const aantalLeerlingen = leerlingenResultaat.data.length;
    const aantalLessen = lessenResultaat.data.length;
    const aantalToetsen = toetsenResultaat.data.length;

    if (
      aantalLeerlingen > 0 ||
      aantalLessen > 0 ||
      aantalToetsen > 0
    ) {
      return res.status(409).json({
        fout:
          `De klas ${klas.klasnaam} kan niet worden verwijderd. ` +
          `Er zijn nog ${aantalLeerlingen} leerling(en), ` +
          `${aantalLessen} les(sen) en ${aantalToetsen} toets(en) ` +
          "aan deze klas gekoppeld."
      });
    }

    // De klas is nergens meer aan gekoppeld.
    const { error: verwijderFout } = await supabase
      .from("klas")
      .delete()
      .eq("klas_id", klasId);

    if (verwijderFout) {
      return databaseFout(verwijderFout, res);
    }

    res.json({
      bericht: `De klas ${klas.klasnaam} is verwijderd.`
    });

  } catch (error) {
    databaseFout(error, res);
  }
});


module.exports = router;
