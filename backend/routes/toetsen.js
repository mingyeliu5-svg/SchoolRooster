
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


function valideerTekst(waarde, maxLengte = 100) {
  if (typeof waarde !== "string") return null;

  const tekst = waarde.trim();

  if (!tekst || tekst.length > maxLengte) return null;

  return tekst;
}


// Datum controleren zonder tijdzoneproblemen
function valideerDatum(waarde) {
  if (typeof waarde !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(waarde)) {
    return false;
  }

  const [jaar, maand, dag] = waarde.split("-").map(Number);

  if (jaar < 1 || maand < 1 || maand > 12 || dag < 1) {
    return false;
  }

  const schrikkeljaar =
    jaar % 4 === 0 &&
    (jaar % 100 !== 0 || jaar % 400 === 0);

  const dagenPerMaand = [
    31,
    schrikkeljaar ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31
  ];

  return dag <= dagenPerMaand[maand - 1];
}


function normaliseerTijd(waarde) {
  if (
    typeof waarde !== "string" ||
    waarde.trim() === "" ||
    waarde === "00:00"
  ) {
    return null;
  }

  return waarde;
}


function valideerTijd(waarde) {
  if (waarde === null || waarde === undefined || waarde === "") {
    return true;
  }

  return typeof waarde === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(waarde);
}


function databaseFout(error, res) {
  console.error("Toetsenbeheer databasefout:", error);

  if (error.code === "23503") {
    return res.status(400).json({
      fout: "De geselecteerde klas of het geselecteerde vak bestaat niet."
    });
  }

  return res.status(500).json({
    fout: "Er is iets misgegaan bij het verwerken van de toets."
  });
}


// ==========================================
// GEGEVENS OPHALEN
// ==========================================

router.get("/opties", async (req, res) => {
  try {
    const [toetsResultaat, klasResultaat, vakResultaat] =
      await Promise.all([
        supabase
          .from("toets")
          .select(`
            toets_id,
            klas_id,
            vak_id,
            toetsnaam,
            toetsdatum,
            toetstijd,
            omschrijving,
            klas(klasnaam),
            vak(vaknaam)
          `)
          .order("toetsdatum", { ascending: true })
          .order("toetstijd", { ascending: true }),

        supabase
          .from("klas")
          .select("klas_id, klasnaam")
          .order("klasnaam"),

        supabase
          .from("vak")
          .select("vak_id, vaknaam")
          .order("vaknaam")
      ]);

    if (toetsResultaat.error) {
      return databaseFout(toetsResultaat.error, res);
    }

    if (klasResultaat.error) {
      return databaseFout(klasResultaat.error, res);
    }

    if (vakResultaat.error) {
      return databaseFout(vakResultaat.error, res);
    }

    return res.json({
      toetsen: toetsResultaat.data || [],
      klassen: klasResultaat.data || [],
      vakken: vakResultaat.data || []
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// TOETS TOEVOEGEN
// ==========================================

router.post("/", async (req, res) => {
  try {
    const klasId = valideerId(req.body.klas_id);
    const vakId = valideerId(req.body.vak_id);
    const toetsnaam = valideerTekst(req.body.toetsnaam);
    const toetsdatum = req.body.toetsdatum;
    const toetstijd = normaliseerTijd(req.body.toetstijd);

    const omschrijving =
      typeof req.body.omschrijving === "string"
        ? req.body.omschrijving.trim() || null
        : null;

    if (!klasId || !vakId || !toetsnaam || !valideerDatum(toetsdatum)) {
      return res.status(400).json({
        fout: "Controleer de klas, het vak, de toetsnaam en de toetsdatum."
      });
    }

    if (!valideerTijd(toetstijd)) {
      return res.status(400).json({
        fout: "Vul een geldige toetstijd in."
      });
    }

    if (omschrijving && omschrijving.length > 2000) {
      return res.status(400).json({
        fout: "De omschrijving mag maximaal 2000 tekens bevatten."
      });
    }

    const conflict = await controleerToetsConflict(
      klasId,
      toetsdatum,
      toetstijd
    );

    if (conflict) {
      return res.status(409).json({
        fout: "Deze klas heeft al een toets gepland op dit moment."
      });
    }

    const { data, error } = await supabase
      .from("toets")
      .insert({
        klas_id: klasId,
        vak_id: vakId,
        toetsnaam,
        toetsdatum,
        toetstijd,
        omschrijving
      })
      .select()
      .single();

    if (error) return databaseFout(error, res);

    return res.status(201).json({
      bericht: "De toets is toegevoegd.",
      toets: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// TOETS WIJZIGEN
// ==========================================

router.put("/:toetsId", async (req, res) => {
  try {
    const toetsId = valideerId(req.params.toetsId);
    const klasId = valideerId(req.body.klas_id);
    const vakId = valideerId(req.body.vak_id);
    const toetsnaam = valideerTekst(req.body.toetsnaam);
    const toetsdatum = req.body.toetsdatum;
    const toetstijd = normaliseerTijd(req.body.toetstijd);

    const omschrijving =
      typeof req.body.omschrijving === "string"
        ? req.body.omschrijving.trim() || null
        : null;

    if (!toetsId) {
      return res.status(400).json({
        fout: "Ongeldig toetsnummer."
      });
    }

    if (!klasId || !vakId || !toetsnaam || !valideerDatum(toetsdatum)) {
      return res.status(400).json({
        fout: "Controleer de klas, het vak, de toetsnaam en de toetsdatum."
      });
    }

    if (!valideerTijd(toetstijd)) {
      return res.status(400).json({
        fout: "Vul een geldige toetstijd in."
      });
    }

    if (omschrijving && omschrijving.length > 2000) {
      return res.status(400).json({
        fout: "De omschrijving mag maximaal 2000 tekens bevatten."
      });
    }

    const conflict = await controleerToetsConflict(
      klasId,
      toetsdatum,
      toetstijd,
      toetsId
    );

    if (conflict) {
      return res.status(409).json({
        fout: "Deze klas heeft al een andere toets gepland op dit moment."
      });
    }

    const { data, error } = await supabase
      .from("toets")
      .update({
        klas_id: klasId,
        vak_id: vakId,
        toetsnaam,
        toetsdatum,
        toetstijd,
        omschrijving
      })
      .eq("toets_id", toetsId)
      .select()
      .maybeSingle();

    if (error) return databaseFout(error, res);

    if (!data) {
      return res.status(404).json({
        fout: "Deze toets kon niet worden gevonden."
      });
    }

    return res.json({
      bericht: "De toets is gewijzigd.",
      toets: data
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// TOETS VERWIJDEREN
// ==========================================

router.delete("/:toetsId", async (req, res) => {
  try {
    const toetsId = valideerId(req.params.toetsId);

    if (!toetsId) {
      return res.status(400).json({
        fout: "Ongeldig toetsnummer."
      });
    }

    const { data, error } = await supabase
      .from("toets")
      .delete()
      .eq("toets_id", toetsId)
      .select("toets_id")
      .maybeSingle();

    if (error) return databaseFout(error, res);

    if (!data) {
      return res.status(404).json({
        fout: "Deze toets kon niet worden gevonden."
      });
    }

    return res.json({
      bericht: "De toets is verwijderd."
    });

  } catch (error) {
    return databaseFout(error, res);
  }
});


// ==========================================
// CONTROLE OP DUBBELE TOETSMOMENTEN
// ==========================================

async function controleerToetsConflict(
  klasId,
  toetsdatum,
  toetstijd,
  uitsluitenToetsId = null
) {
  let query = supabase
    .from("toets")
    .select("toets_id")
    .eq("klas_id", klasId)
    .eq("toetsdatum", toetsdatum);

  if (toetstijd) {
    query = query.eq("toetstijd", toetstijd);
  } else {
    query = query.is("toetstijd", null);
  }

  if (uitsluitenToetsId) {
    query = query.neq("toets_id", uitsluitenToetsId);
  }

  const { data, error } = await query.limit(1);

  if (error) throw error;

  return Array.isArray(data) && data.length > 0;
}


module.exports = router;
