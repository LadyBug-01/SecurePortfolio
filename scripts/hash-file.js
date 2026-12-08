
const fs = require("fs");
const path = require("path");

const { keccak256 } = require("ethers");

const filePath = path.join(
  __dirname,
  "../candidate-dossier-version2.enc"
);

// Read exact encrypted bytes
const encryptedFile = fs.readFileSync(filePath);

// Calculate Keccak-256
const portfolioHash = keccak256(encryptedFile);

console.log("Portfolio hash:", portfolioHash);

// Save hash for later use
fs.writeFileSync(
  path.join(__dirname, "../portfolio-hash.txt"),
  portfolioHash
);
