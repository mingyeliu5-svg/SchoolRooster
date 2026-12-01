function notFound(req, res, next) {
  res.status(404).json({ error: "Endpoint niet gevonden." });
}

function errorHandler(err, req, res, next) {
  console.error(err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === "production"
      ? "Er is een onverwachte serverfout opgetreden."
      : err.message || "Onbekende fout."
  });
}

module.exports = { notFound, errorHandler };
