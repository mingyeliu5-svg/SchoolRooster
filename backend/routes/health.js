const express = require("express");
const router = express.Router();
const supabase = require("../config/supabase");

router.get("/", async (req, res, next) => {
  try {
    // Kleine read-only controle: tabel dag moet bereikbaar zijn.
    const { error } = await supabase.from("dag").select("dag_id").limit(1);
    if (error) throw error;

    res.json({
      status: "ok",
      application: "SchoolRooster",
      database: "connected"
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
