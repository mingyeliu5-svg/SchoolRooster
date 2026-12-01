require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000"
}));
app.use(express.json({ limit: "1mb" }));

app.use("/api/health", require("./routes/health"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/rooster", require("./routes/rooster"));
app.use("/api/vakken", require("./routes/vakken"));
app.use("/api/docenten", require("./routes/docenten"));
app.use("/api/leerlingen", require("./routes/leerlingen"));
app.use("/api/klassen", require("./routes/klassen"));
app.use("/api/instellingen", require("./routes/instellingen"));
app.use("/api/toetsen", require("./routes/toetsen"));
app.use(express.static(path.join(__dirname, "../frontend")));

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`SchoolRooster draait op http://localhost:${PORT}`);
});
