
const express = require("express");
const supabase = require("../config/supabase");

const router = express.Router();


// ==========================================
// HULPFUNCTIES
// ==========================================

function valideerId(waarde) {
  const nummer = Number(waarde);

  return Number.isInteger(nummer) && nummer > 0
    ? nummer
    : null;
}

function valideerNaam(waarde, maximaleLengte = 50) {
  if (typeof waarde !== "string") {
    return null;
  }

  const naam = waarde.trim();

  if (
    naam.length === 0 ||
    naam.length > maximaleLengte
  ) {
    return null;
  }

  return naam;
}

function valideerLesuur(waarde) {
  const uur = valideerNaam(waarde, 11);

  if (!uur) {
    return null;
  }

  const match = uur.match(
    /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/
  );

  if (!match) {
    return null;
  }

  const begin = Number(match[1]) * 60 + Number(match[2]);
  const einde = Number(match[3]) * 60 + Number(match[4]);

  if (einde <= begin) {
    return null;
  }

  return uur;
}

function databaseFout(error, res, melding) {
  console.error("Instellingenbeheer databasefout:", error);

  if (error?.code === "23505") {
    return res.status(409).json({
      error: "Deze registratie bestaat al."
    });
  }

  if (error?.code === "23503") {
    return res.status(409).json({
      error: "Deze instelling wordt nog gebruikt."
    });
  }

  return res.status(500).json({
    error: melding || "Er is iets misgegaan bij het opslaan."
  });
}


// ==========================================
// ALLE INSTELLINGEN OPHALEN
// ==========================================

router.get("/", async (req, res) => {
  try {
    const [dagenResultaat, lesurenResultaat, lokalenResultaat] =
      await Promise.all([
        supabase
          .from("dag")
          .select("dag_id, dagnaam")
          .order("dag_id"),

        supabase
          .from("lesuur")
          .select("lesuur_id, uur")
          .order("lesuur_id"),

        supabase
          .from("lokaal")
          .select("lokaal_id, lokaalnaam")
          .order("lokaal_id")
      ]);

    const fout =
      dagenResultaat.error ||
      lesurenResultaat.error ||
      lokalenResultaat.error;

    if (fout) {
      return databaseFout(
        fout,
        res,
        "De instellingen konden niet worden opgehaald."
      );
    }

    return res.json({
      dagen: dagenResultaat.data,
      lesuren: lesurenResultaat.data,
      lokalen: lokalenResultaat.data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// SCHOOLDAGEN
// ==========================================

// Schooldag toevoegen
router.post("/dagen", async (req, res) => {
  try {
    const dagnaam = valideerNaam(req.body.dagnaam, 50);

    if (!dagnaam) {
      return res.status(400).json({
        error: "Vul een geldige naam voor de schooldag in."
      });
    }

    const { data, error } = await supabase
      .from("dag")
      .insert({ dagnaam })
      .select("dag_id, dagnaam")
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    return res.status(201).json({
      bericht: "Schooldag toegevoegd.",
      dag: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Schooldag wijzigen
router.put("/dagen/:dagId", async (req, res) => {
  try {
    const dagId = valideerId(req.params.dagId);
    const dagnaam = valideerNaam(req.body.dagnaam, 50);

    if (!dagId || !dagnaam) {
      return res.status(400).json({
        error: "Controleer de schooldag en de naam."
      });
    }

    const { data, error } = await supabase
      .from("dag")
      .update({ dagnaam })
      .eq("dag_id", dagId)
      .select("dag_id, dagnaam")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Deze schooldag bestaat niet."
      });
    }

    return res.json({
      bericht: "Schooldag gewijzigd.",
      dag: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Schooldag verwijderen
router.delete("/dagen/:dagId", async (req, res) => {
  try {
    const dagId = valideerId(req.params.dagId);

    if (!dagId) {
      return res.status(400).json({
        error: "Ongeldige schooldag."
      });
    }

    const { data: gebruikt, error: controleFout } = await supabase
      .from("rooster")
      .select("rooster_id")
      .eq("dag_id", dagId)
      .limit(1);

    if (controleFout) {
      return databaseFout(controleFout, res);
    }

    if (gebruikt.length > 0) {
      return res.status(409).json({
        error: "Deze schooldag wordt nog gebruikt in het rooster. Verwijderen is daarom niet mogelijk."
      });
    }

    const { data, error } = await supabase
      .from("dag")
      .delete()
      .eq("dag_id", dagId)
      .select("dag_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Deze schooldag bestaat niet."
      });
    }

    return res.json({
      bericht: "Schooldag verwijderd."
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// LESUREN
// ==========================================

// Lesuur toevoegen
router.post("/lesuren", async (req, res) => {
  try {
    const uur = valideerLesuur(req.body.uur);

    if (!uur) {
      return res.status(400).json({
        error: "Gebruik het formaat 08:30-09:20. De eindtijd moet na de begintijd liggen."
      });
    }

    const { data, error } = await supabase
      .from("lesuur")
      .insert({ uur })
      .select("lesuur_id, uur")
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    return res.status(201).json({
      bericht: "Lesuur toegevoegd.",
      lesuur: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Lesuur wijzigen
router.put("/lesuren/:lesuurId", async (req, res) => {
  try {
    const lesuurId = valideerId(req.params.lesuurId);
    const uur = valideerLesuur(req.body.uur);

    if (!lesuurId || !uur) {
      return res.status(400).json({
        error: "Controleer het lesuur. Gebruik bijvoorbeeld 08:30-09:20."
      });
    }

    const { data: gebruikt, error: controleFout } = await supabase
      .from("rooster")
      .select("rooster_id")
      .eq("lesuur_id", lesuurId)
      .limit(1);

    if (controleFout) {
      return databaseFout(controleFout, res);
    }

    if (gebruikt.length > 0) {
      return res.status(409).json({
        error: "Dit lesuur wordt al gebruikt in het rooster. Wijzigen is daarom niet mogelijk."
      });
    }

    const { data, error } = await supabase
      .from("lesuur")
      .update({ uur })
      .eq("lesuur_id", lesuurId)
      .select("lesuur_id, uur")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Dit lesuur bestaat niet."
      });
    }

    return res.json({
      bericht: "Lesuur gewijzigd.",
      lesuur: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Lesuur verwijderen
router.delete("/lesuren/:lesuurId", async (req, res) => {
  try {
    const lesuurId = valideerId(req.params.lesuurId);

    if (!lesuurId) {
      return res.status(400).json({
        error: "Ongeldig lesuur."
      });
    }

    const { data: gebruikt, error: controleFout } = await supabase
      .from("rooster")
      .select("rooster_id")
      .eq("lesuur_id", lesuurId)
      .limit(1);

    if (controleFout) {
      return databaseFout(controleFout, res);
    }

    if (gebruikt.length > 0) {
      return res.status(409).json({
        error: "Dit lesuur wordt nog gebruikt in het rooster. Verwijderen is daarom niet mogelijk."
      });
    }

    const { data, error } = await supabase
      .from("lesuur")
      .delete()
      .eq("lesuur_id", lesuurId)
      .select("lesuur_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Dit lesuur bestaat niet."
      });
    }

    return res.json({
      bericht: "Lesuur verwijderd."
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// LOKALEN
// ==========================================

// Lokaal toevoegen
router.post("/lokalen", async (req, res) => {
  try {
    const lokaalnaam = valideerNaam(req.body.lokaalnaam, 50);

    if (!lokaalnaam) {
      return res.status(400).json({
        error: "Vul een geldige naam voor het lokaal in."
      });
    }

    const { data, error } = await supabase
      .from("lokaal")
      .insert({ lokaalnaam })
      .select("lokaal_id, lokaalnaam")
      .single();

    if (error) {
      return databaseFout(error, res);
    }

    return res.status(201).json({
      bericht: "Lokaal toegevoegd.",
      lokaal: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Lokaal wijzigen
router.put("/lokalen/:lokaalId", async (req, res) => {
  try {
    const lokaalId = valideerId(req.params.lokaalId);
    const lokaalnaam = valideerNaam(req.body.lokaalnaam, 50);

    if (!lokaalId || !lokaalnaam) {
      return res.status(400).json({
        error: "Controleer het lokaal en de naam."
      });
    }

    const { data: gebruikt, error: controleFout } = await supabase
      .from("rooster")
      .select("rooster_id")
      .eq("lokaal_id", lokaalId)
      .limit(1);

    if (controleFout) {
      return databaseFout(controleFout, res);
    }

    if (gebruikt.length > 0) {
      return res.status(409).json({
        error: "Dit lokaal wordt al gebruikt in het rooster. Wijzigen is daarom niet mogelijk."
      });
    }

    const { data, error } = await supabase
      .from("lokaal")
      .update({ lokaalnaam })
      .eq("lokaal_id", lokaalId)
      .select("lokaal_id, lokaalnaam")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Dit lokaal bestaat niet."
      });
    }

    return res.json({
      bericht: "Lokaal gewijzigd.",
      lokaal: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// Lokaal verwijderen
router.delete("/lokalen/:lokaalId", async (req, res) => {
  try {
    const lokaalId = valideerId(req.params.lokaalId);

    if (!lokaalId) {
      return res.status(400).json({
        error: "Ongeldig lokaal."
      });
    }

    const { data: gebruikt, error: controleFout } = await supabase
      .from("rooster")
      .select("rooster_id")
      .eq("lokaal_id", lokaalId)
      .limit(1);

    if (controleFout) {
      return databaseFout(controleFout, res);
    }

    if (gebruikt.length > 0) {
      return res.status(409).json({
        error: "Dit lokaal wordt nog gebruikt in het rooster. Verwijderen is daarom niet mogelijk."
      });
    }

    const { data, error } = await supabase
      .from("lokaal")
      .delete()
      .eq("lokaal_id", lokaalId)
      .select("lokaal_id")
      .maybeSingle();

    if (error) {
      return databaseFout(error, res);
    }

    if (!data) {
      return res.status(404).json({
        error: "Dit lokaal bestaat niet."
      });
    }

    return res.json({
      bericht: "Lokaal verwijderd."
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


module.exports = router;
