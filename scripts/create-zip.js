const fs = require("fs");
const archiver = require("archiver");
const path = require("path");

const sourceFolder = path.join(
  __dirname,
  "../Candidate_Dossier2"
);

const outputPath = path.join(
  __dirname,
  "../candidate-dossier-version2.zip"
);

const output = fs.createWriteStream(outputPath);

const archive = archiver("zip", {
  zlib: { level: 9 }
});

output.on("close", () => {
  console.log("ZIP created successfully!");
  console.log("Total bytes:", archive.pointer());
});

archive.on("error", (err) => {
  throw err;
});

archive.pipe(output);

archive.directory(sourceFolder, false);

archive.finalize();
