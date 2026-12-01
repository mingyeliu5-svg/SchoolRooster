
const express = require("express");
const supabase = require("../config/supabase");

const router = express.Router();


// ==========================================
// HULPFUNCTIES
// ==========================================

function valideerPositiefId(waarde) {
  const nummer = Number(waarde);

  return Number.isInteger(nummer) && nummer > 0
    ? nummer
    : null;
}

function valideerLesgegevens(body) {
  const velden = [
    "klas_id",
    "vak_id",
    "docent_id",
    "dag_id",
    "lesuur_id"
  ];

  const gegevens = {};

  for (const veld of velden) {
    const waarde = valideerPositiefId(body[veld]);

    if (!waarde) {
      return {
        fout: `Geef een geldige waarde op voor ${veld}.`
      };
    }

    gegevens[veld] = waarde;
  }

  let lokaalId = null;

  if (
    body.lokaal_id !== null &&
    body.lokaal_id !== undefined &&
    body.lokaal_id !== ""
  ) {
    lokaalId = valideerPositiefId(body.lokaal_id);

    if (!lokaalId) {
      return {
        fout: "Geef een geldig lokaal op."
      };
    }
  }

  gegevens.lokaal_id = lokaalId;

  return { gegevens };
}

function stuurDatabaseFout(error, res) {
  if (error.code === "P0001") {
    const bericht = error.message || "De actie kon niet worden uitgevoerd.";

    if (bericht.startsWith("CONFLICT:")) {
      return res.status(409).json({
        success: false,
        message: bericht.replace("CONFLICT:", "").trim()
      });
    }

    if (bericht.startsWith("NOT_FOUND:")) {
      return res.status(404).json({
        success: false,
        message: bericht.replace("NOT_FOUND:", "").trim()
      });
    }

    if (bericht.startsWith("VALIDATION:")) {
      return res.status(400).json({
        success: false,
        message: bericht.replace("VALIDATION:", "").trim()
      });
    }
  }

  throw error;
}


// ==========================================
// ALLE KLASSEN
// ==========================================

router.get("/klassen", async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from("klas")
      .select("klas_id, klasnaam")
      .order("klasnaam");

    if (error) throw error;

    res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// ALLE FORMULIEROPTIES
// ==========================================

router.get("/opties", async (req, res, next) => {
  try {
    const [
      klassen,
      vakken,
      docenten,
      dagen,
      lesuren,
      lokalen,
      docentVakken
    ] = await Promise.all([
      supabase.from("klas")
        .select("klas_id, klasnaam")
        .order("klasnaam"),

      supabase.from("vak")
        .select("vak_id, vaknaam")
        .order("vaknaam"),

      supabase.from("docent")
        .select("docent_id, voornaam, achternaam")
        .order("achternaam"),

      supabase.from("dag")
        .select("dag_id, dagnaam")
        .order("dag_id"),

      supabase.from("lesuur")
        .select("lesuur_id, uur")
        .order("lesuur_id"),

      supabase.from("lokaal")
        .select("lokaal_id, lokaalnaam")
        .order("lokaalnaam"),

      supabase.from("docent_vak")
        .select("docent_id, vak_id")
    ]);

    const resultaten = [
      klassen,
      vakken,
      docenten,
      dagen,
      lesuren,
      lokalen,
      docentVakken
    ];

    const fout = resultaten.find((resultaat) => resultaat.error);

    if (fout) throw fout.error;

    res.json({
      success: true,
      data: {
        klassen: klassen.data,
        vakken: vakken.data,
        docenten: docenten.data,
        dagen: dagen.data,
        lesuren: lesuren.data,
        lokalen: lokalen.data,
        docentVakken: docentVakken.data
      }
    });

  } catch (error) {
    next(error);
  }
});

// ==========================================
// BESCHIKBARE DAGEN EN LESUREN PER KLAS
// ==========================================

router.get("/beschikbare-momenten", async (req, res, next) => {
  try {
    const klasId = valideerPositiefId(req.query.klas_id);

    const roosterId = req.query.rooster_id
      ? valideerPositiefId(req.query.rooster_id)
      : null;

    if (!klasId) {
      return res.status(400).json({
        success: false,
        message: "Geef een geldige klas op."
      });
    }

    if (req.query.rooster_id && !roosterId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig rooster-ID."
      });
    }

    const { data, error } = await supabase
      .from("rooster")
      .select(`
        rooster_id,
        dag_id,
        lesuur_id,
        les:les!inner(klas_id)
      `)
      .eq("les.klas_id", klasId);

    if (error) throw error;

    // Bij het wijzigen de bestaande les niet als bezet tellen.
    const bezetteMomenten = (data || [])
      .filter(
        (item) => Number(item.rooster_id) !== roosterId
      )
      .map((item) => ({
        dag_id: Number(item.dag_id),
        lesuur_id: Number(item.lesuur_id)
      }));

    res.json({
      success: true,
      data: {
        bezetteMomenten
      }
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// BESCHIKBAARHEID CONTROLEREN
// ==========================================

router.get("/beschikbaarheid", async (req, res, next) => {
  try {
    const klasId = valideerPositiefId(req.query.klas_id);
    const dagId = valideerPositiefId(req.query.dag_id);
    const lesuurId = valideerPositiefId(req.query.lesuur_id);

    const roosterId = req.query.rooster_id
      ? valideerPositiefId(req.query.rooster_id)
      : null;

    if (!klasId || !dagId || !lesuurId) {
      return res.status(400).json({
        success: false,
        message: "Kies een geldige klas, dag en lesuur."
      });
    }

    if (req.query.rooster_id && !roosterId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig rooster-ID."
      });
    }

    const { data, error } = await supabase
      .from("rooster")
      .select(`
        rooster_id,
        lokaal_id,
        les:les!inner(
          klas_id,
          docent_id
        )
      `)
      .eq("dag_id", dagId)
      .eq("lesuur_id", lesuurId);

    if (error) throw error;

    // Bij wijzigen sluiten we de huidige roosterregel uit.
    const bestaandeLessen = (data || []).filter(
      (item) => Number(item.rooster_id) !== roosterId
    );

    const klasBeschikbaar = !bestaandeLessen.some(
      (item) => Number(item.les.klas_id) === klasId
    );

    const bezetteDocentIds = [
      ...new Set(
        bestaandeLessen
          .map((item) => Number(item.les.docent_id))
          .filter(Number.isInteger)
      )
    ];

    const bezetteLokaalIds = [
      ...new Set(
        bestaandeLessen
          .map((item) => Number(item.lokaal_id))
          .filter(Number.isInteger)
      )
    ];

    res.json({
      success: true,
      data: {
        klasBeschikbaar,
        bezetteDocentIds,
        bezetteLokaalIds
      }
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// BESTAANDE LESSEN OPHALEN VOOR BEHEER
// ==========================================

router.get("/beheer/lessen", async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from("rooster")
      .select(`
        rooster_id,
        dag_id,
        lesuur_id,
        lokaal_id,

        dag:dag(dagnaam),
        lesuur:lesuur(uur),
        lokaal:lokaal(lokaalnaam),

        les:les!inner(
          les_id,
          klas_id,
          vak_id,
          docent_id,

          klas:klas!inner(klas_id, klasnaam),
          vak:vak!inner(vak_id, vaknaam),
          docent:docent!inner(docent_id, voornaam, achternaam)
        )
      `)
      .order("dag_id")
      .order("lesuur_id");

    if (error) throw error;

    res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// NIEUWE LES TOEVOEGEN
// ==========================================

router.post("/", async (req, res, next) => {
  try {
    const validatie = valideerLesgegevens(req.body);

    if (validatie.fout) {
      return res.status(400).json({
        success: false,
        message: validatie.fout
      });
    }

    const { gegevens } = validatie;

    const { data, error } = await supabase.rpc(
      "voeg_roosterles_toe",
      {
        p_klas_id: gegevens.klas_id,
        p_vak_id: gegevens.vak_id,
        p_docent_id: gegevens.docent_id,
        p_dag_id: gegevens.dag_id,
        p_lesuur_id: gegevens.lesuur_id,
        p_lokaal_id: gegevens.lokaal_id
      }
    );

    if (error) {
      return stuurDatabaseFout(error, res);
    }

    res.status(201).json({
      success: true,
      message: "De les is succesvol toegevoegd.",
      data: Array.isArray(data) ? data[0] : data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// BESTAANDE LES WIJZIGEN
// ==========================================

router.put("/beheer/:roosterId", async (req, res, next) => {
  try {
    const roosterId = valideerPositiefId(req.params.roosterId);

    if (!roosterId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig rooster-ID."
      });
    }

    const validatie = valideerLesgegevens(req.body);

    if (validatie.fout) {
      return res.status(400).json({
        success: false,
        message: validatie.fout
      });
    }

    const { gegevens } = validatie;

    const { data, error } = await supabase.rpc(
      "wijzig_roosterles",
      {
        p_rooster_id: roosterId,
        p_klas_id: gegevens.klas_id,
        p_vak_id: gegevens.vak_id,
        p_docent_id: gegevens.docent_id,
        p_dag_id: gegevens.dag_id,
        p_lesuur_id: gegevens.lesuur_id,
        p_lokaal_id: gegevens.lokaal_id
      }
    );

    if (error) {
      return stuurDatabaseFout(error, res);
    }

    res.json({
      success: true,
      message: "De les is succesvol gewijzigd.",
      data: Array.isArray(data) ? data[0] : data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// BESTAANDE LES VERWIJDEREN
// ==========================================

router.delete("/beheer/:roosterId", async (req, res, next) => {
  try {
    const roosterId = valideerPositiefId(req.params.roosterId);

    if (!roosterId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig rooster-ID."
      });
    }

    const { data, error } = await supabase.rpc(
      "verwijder_roosterles",
      {
        p_rooster_id: roosterId
      }
    );

    if (error) {
      return stuurDatabaseFout(error, res);
    }

    res.json({
      success: true,
      message: "De les is succesvol verwijderd.",
      data: Array.isArray(data) ? data[0] : data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// WEEKROOSTER VAN EEN KLAS OPHALEN
// ==========================================

router.get("/", async (req, res, next) => {
  try {
    const klasId = valideerPositiefId(req.query.klas_id);

    if (!klasId) {
      return res.status(400).json({
        success: false,
        message: "Geef een geldig klas_id op."
      });
    }

    const { data, error } = await supabase
      .from("rooster")
      .select(`
        rooster_id,
        dag_id,
        lesuur_id,
        lokaal_id,

        dag:dag(dagnaam),
        lesuur:lesuur(uur),
        lokaal:lokaal(lokaalnaam),

        les:les!inner(
          les_id,
          klas:klas!inner(klas_id, klasnaam),
          vak:vak(vaknaam),
          docent:docent(voornaam, achternaam)
        )
      `)
      .eq("les.klas_id", klasId)
      .order("dag_id")
      .order("lesuur_id");

    if (error) throw error;

    res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
