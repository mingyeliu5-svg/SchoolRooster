
const express = require("express");
const supabase = require("../config/supabase");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    // Haal de aantallen van de verschillende tabellen tegelijk op.
    const [
      leerlingen,
      docenten,
      klassen,
      vakken,
      toetsen
    ] = await Promise.all([
      supabase.from("leerling").select("*", { count: "exact", head: true }),
      supabase.from("docent").select("*", { count: "exact", head: true }),
      supabase.from("klas").select("*", { count: "exact", head: true }),
      supabase.from("vak").select("*", { count: "exact", head: true }),
      supabase.from("toets").select("*", { count: "exact", head: true })
    ]);

    // Controleer of een van de databaseverzoeken is mislukt.
    const resultaten = [
      leerlingen,
      docenten,
      klassen,
      vakken,
      toetsen
    ];

    const fout = resultaten.find((resultaat) => resultaat.error);

    if (fout) {
      throw fout.error;
    }

    // Stuur de aantallen terug naar de frontend.
    res.json({
      success: true,
      data: {
        leerlingen: leerlingen.count ?? 0,
        docenten: docenten.count ?? 0,
        klassen: klassen.count ?? 0,
        vakken: vakken.count ?? 0,
        toetsen: toetsen.count ?? 0
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
