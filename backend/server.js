
require("dotenv").config();

const path = require("path");
const crypto = require("node:crypto");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
const PORT = Number(process.env.PORT || 3000);

const productie = process.env.NODE_ENV === "production";
const appGebruiker = process.env.APP_USERNAME || "";
const appWachtwoord = process.env.APP_PASSWORD || "";

// Controleer bij het opstarten of productiebeveiliging is ingesteld.
if (
  productie &&
  (
    !appGebruiker ||
    appGebruiker.includes(":") ||
    appWachtwoord.length < 16
  )
) {
  throw new Error(
    "Productiebeveiliging ontbreekt. Stel APP_USERNAME en " +
    "een APP_PASSWORD van minimaal 16 tekens in."
  );
}

// Vergelijk wachtwoorden zonder gewone stringvergelijking.
function veiligVergelijken(eerste, tweede) {
  const bufferEerste = Buffer.from(eerste, "utf8");
  const bufferTweede = Buffer.from(tweede, "utf8");

  return (
    bufferEerste.length === bufferTweede.length &&
    crypto.timingSafeEqual(bufferEerste, bufferTweede)
  );
}

// Geef de browser opdracht om inloggen te vragen.
function vraagInloggen(res) {
  res.setHeader(
    "WWW-Authenticate",
    'Basic realm="SchoolRooster", charset="UTF-8"'
  );

  return res.status(401).send(
    "Je moet inloggen om SchoolRooster te gebruiken."
  );
}

// Bescherm de volledige website en alle API-routes.
function beveiligApplicatie(req, res, next) {
  // Tijdens lokale ontwikkeling blijft de bestaande werking behouden.
  if (!productie) {
    return next();
  }

  const autorisatie = req.headers.authorization || "";
  const overeenkomst = autorisatie.match(/^Basic\s+(.+)$/i);

  if (!overeenkomst) {
    return vraagInloggen(res);
  }

  let gegevens;

  try {
    gegevens = Buffer
      .from(overeenkomst[1], "base64")
      .toString("utf8");
  } catch (error) {
    return vraagInloggen(res);
  }

  const scheiding = gegevens.indexOf(":");

  if (scheiding < 0) {
    return vraagInloggen(res);
  }

  const gebruiker = gegevens.slice(0, scheiding);
  const wachtwoord = gegevens.slice(scheiding + 1);

  const gebruikerCorrect = veiligVergelijken(
    gebruiker,
    appGebruiker
  );

  const wachtwoordCorrect = veiligVergelijken(
    wachtwoord,
    appWachtwoord
  );

  if (!gebruikerCorrect || !wachtwoordCorrect) {
    return vraagInloggen(res);
  }

  next();
}


// ==========================================
// MIDDLEWARE
// ==========================================

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000"
}));

app.use(beveiligApplicatie);

app.use(express.json({
  limit: "1mb"
}));


// ==========================================
// API-ROUTES
// ==========================================

app.use("/api/health", require("./routes/health"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/rooster", require("./routes/rooster"));
app.use("/api/vakken", require("./routes/vakken"));
app.use("/api/docenten", require("./routes/docenten"));
app.use("/api/leerlingen", require("./routes/leerlingen"));
app.use("/api/klassen", require("./routes/klassen"));
app.use("/api/instellingen", require("./routes/instellingen"));
app.use("/api/toetsen", require("./routes/toetsen"));


// ==========================================
// FRONTEND
// ==========================================

app.use(express.static(
  path.join(__dirname, "../frontend")
));


// ==========================================
// FOUTAFHANDELING
// ==========================================

app.use(notFound);
app.use(errorHandler);


// ==========================================
// SERVER STARTEN
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`SchoolRooster draait op poort ${PORT}`);
});
