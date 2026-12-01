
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

function valideerNaam(waarde) {
  if (typeof waarde !== "string") {
    return null;
  }

  const naam = waarde.trim();

  if (!naam || naam.length > 100) {
    return null;
  }

  return naam;
}

function valideerEmail(waarde) {
  if (typeof waarde !== "string") {
    return null;
  }

  const email = waarde.trim().toLowerCase();

  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return null;
  }

  return email;
}

function databaseFout(error, res, duplicateMessage = "Deze registratie bestaat al.") {
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: duplicateMessage
    });
  }

  if (error.code === "23503") {
    return res.status(400).json({
      success: false,
      message: "De gekozen docent of het vak bestaat niet."
    });
  }

  throw error;
}


// ==========================================
// ALLE GEGEVENS VOOR DOCENTENBEHEER
// ==========================================

router.get("/opties", async (req, res, next) => {
  try {
    const [docenten, vakken, docentVakken, lessen] =
      await Promise.all([
        supabase
          .from("docent")
          .select("docent_id, voornaam, achternaam, email")
          .order("achternaam"),

        supabase
          .from("vak")
          .select("vak_id, vaknaam")
          .order("vaknaam"),

        supabase
          .from("docent_vak")
          .select("docent_id, vak_id"),

        supabase
          .from("les")
          .select("docent_id")
      ]);

    const resultaten = [
      docenten,
      vakken,
      docentVakken,
      lessen
    ];

    const fout = resultaten.find(
      (resultaat) => resultaat.error
    );

    if (fout) throw fout.error;

    res.json({
      success: true,
      data: {
        docenten: docenten.data,
        vakken: vakken.data,
        docentVakken: docentVakken.data,
        lessen: lessen.data
      }
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// NIEUWE DOCENT TOEVOEGEN
// ==========================================

router.post("/", async (req, res, next) => {
  try {
    const voornaam = valideerNaam(req.body.voornaam);
    const achternaam = valideerNaam(req.body.achternaam);
    const email = valideerEmail(req.body.email);

    if (!voornaam || !achternaam || !email) {
      return res.status(400).json({
        success: false,
        message: "Vul een geldige voornaam, achternaam en e-mailadres in."
      });
    }

    const { data, error } = await supabase
      .from("docent")
      .insert({
        voornaam,
        achternaam,
        email
      })
      .select("docent_id, voornaam, achternaam, email")
      .single();

    if (error) {
      return databaseFout(
        error,
        res,
        "Er bestaat al een docent met dit e-mailadres."
      );
    }

    res.status(201).json({
      success: true,
      message: "De docent is succesvol toegevoegd.",
      data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// DOCENT WIJZIGEN
// ==========================================

router.put("/:docentId", async (req, res, next) => {
  try {
    const docentId = valideerId(req.params.docentId);
    const voornaam = valideerNaam(req.body.voornaam);
    const achternaam = valideerNaam(req.body.achternaam);
    const email = valideerEmail(req.body.email);

    if (!docentId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig docent-ID."
      });
    }

    if (!voornaam || !achternaam || !email) {
      return res.status(400).json({
        success: false,
        message: "Vul een geldige voornaam, achternaam en e-mailadres in."
      });
    }

    const { data, error } = await supabase
      .from("docent")
      .update({
        voornaam,
        achternaam,
        email
      })
      .eq("docent_id", docentId)
      .select("docent_id, voornaam, achternaam, email")
      .maybeSingle();

    if (error) {
      return databaseFout(
        error,
        res,
        "Er bestaat al een docent met dit e-mailadres."
      );
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Deze docent bestaat niet meer."
      });
    }

    res.json({
      success: true,
      message: "De docent is succesvol gewijzigd.",
      data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// DOCENT VERWIJDEREN
// ==========================================

router.delete("/:docentId", async (req, res, next) => {
  try {
    const docentId = valideerId(req.params.docentId);

    if (!docentId) {
      return res.status(400).json({
        success: false,
        message: "Ongeldig docent-ID."
      });
    }

    // Controleren of de docent nog lessen geeft.
    const { count, error: controleFout } = await supabase
      .from("les")
      .select("les_id", { count: "exact", head: true })
      .eq("docent_id", docentId);

    if (controleFout) throw controleFout;

    if (count > 0) {
      return res.status(409).json({
        success: false,
        message:
          `Deze docent kan niet worden verwijderd. ` +
          `De docent is nog gekoppeld aan ${count} les(sen). ` +
          `Verwijder of wijzig deze lessen eerst.`
      });
    }

    // Eerst eventuele vakkoppelingen verwijderen.
    const { error: koppelingFout } = await supabase
      .from("docent_vak")
      .delete()
      .eq("docent_id", docentId);

    if (koppelingFout) throw koppelingFout;

    // Daarna de docent zelf verwijderen.
    const { data, error } = await supabase
      .from("docent")
      .delete()
      .eq("docent_id", docentId)
      .select("docent_id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Deze docent bestaat niet meer."
      });
    }

    res.json({
      success: true,
      message: "De docent is succesvol verwijderd."
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// DOCENT AAN VAK KOPPELEN
// ==========================================

router.post("/:docentId/vakken", async (req, res, next) => {
  try {
    const docentId = valideerId(req.params.docentId);
    const vakId = valideerId(req.body.vak_id);

    if (!docentId || !vakId) {
      return res.status(400).json({
        success: false,
        message: "Kies een geldige docent en een geldig vak."
      });
    }

    const { data, error } = await supabase
      .from("docent_vak")
      .insert({
        docent_id: docentId,
        vak_id: vakId
      })
      .select("docent_id, vak_id")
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
      message: "Het vak is aan de docent gekoppeld.",
      data
    });

  } catch (error) {
    next(error);
  }
});


// ==========================================
// DOCENT-VAKKOPPELING VERWIJDEREN
// ==========================================

router.delete(
  "/:docentId/vakken/:vakId",
  async (req, res, next) => {
    try {
      const docentId = valideerId(req.params.docentId);
      const vakId = valideerId(req.params.vakId);

      if (!docentId || !vakId) {
        return res.status(400).json({
          success: false,
          message: "Ongeldige docent of vak."
        });
      }

      const { data, error } = await supabase
        .from("docent_vak")
        .delete()
        .eq("docent_id", docentId)
        .eq("vak_id", vakId)
        .select("docent_id, vak_id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          success: false,
          message: "Deze vakkoppeling bestaat niet."
        });
      }

      res.json({
        success: true,
        message: "De vakkoppeling is verwijderd."
      });

    } catch (error) {
      next(error);
    }
  }
);


module.exports = router;
