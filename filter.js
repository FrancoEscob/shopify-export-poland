const fs = require("fs");
const path = require("path");

// === CONFIGURACION ===
const IDS_FILE = "ids.txt";        // Un ID por linea
const INPUT_CSV = "input.csv";     // CSV completo
const OUTPUT_CSV = "filtered.csv"; // CSV filtrado

// Leer IDs
if (!fs.existsSync(IDS_FILE)) {
  console.error(`ERROR: No se encontro "${IDS_FILE}". Crea un archivo con un ID por linea.`);
  process.exit(1);
}
if (!fs.existsSync(INPUT_CSV)) {
  console.error(`ERROR: No se encontro "${INPUT_CSV}". Coloca tu CSV de productos ahi.`);
  process.exit(1);
}

const ids = new Set(
  fs.readFileSync(IDS_FILE, "utf-8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
);

console.log(`IDs cargados: ${ids.size}`);

// Leer CSV
const lines = fs.readFileSync(INPUT_CSV, "utf-8").split(/\r?\n/);
const header = lines[0];
const dataLines = lines.slice(1).filter(Boolean);

// Detectar en que columna esta el ID
// Busca columnas que contengan "id" (case insensitive)
const columns = header.split(",").map((col) => col.trim().replace(/^"|"$/g, ""));
const idColIndex = columns.findIndex(
  (col) => col.toLowerCase() === "product id" || col.toLowerCase() === "id" || col.toLowerCase() === "product_id"
);

if (idColIndex === -1) {
  console.error("ERROR: No se encontro columna 'Product ID', 'ID', o 'product_id' en el CSV.");
  console.error(`Columnas encontradas: ${columns.join(", ")}`);
  process.exit(1);
}

console.log(`Columna de ID detectada: "${columns[idColIndex]}" (columna ${idColIndex + 1})`);
console.log(`Filas en CSV: ${dataLines.length}`);

// Parsear valor de una columna respetando comillas
function getColumnValue(line, colIndex) {
  const values = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current.trim());
  return values[colIndex] || "";
}

// Filtrar
const matched = [];
for (const line of dataLines) {
  const val = getColumnValue(line, idColIndex);
  if (ids.has(val)) {
    matched.push(line);
  }
}

console.log(`Productos encontrados: ${matched.length} de ${ids.size} IDs`);

if (matched.length === 0) {
  console.log("No se encontraron coincidencias. Verifica que los IDs coincidan con el CSV.");
  process.exit(0);
}

// Escribir CSV filtrado
const output = [header, ...matched].join("\n");
fs.writeFileSync(OUTPUT_CSV, output, "utf-8");
console.log(`CSV filtrado guardado: ${OUTPUT_CSV}`);
