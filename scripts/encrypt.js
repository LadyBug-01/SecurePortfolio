
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const inputFile = path.join(
  __dirname,
  "../candidate-dossier-version2.zip"
);

const outputFile = path.join(
  __dirname,
  "../candidate-dossier-version2.enc"
);

if (!fs.existsSync(inputFile)) {
  throw new Error("ZIP file not found!");
}

// Read ZIP file
const data = fs.readFileSync(inputFile);

// Generate AES-256 key (32 bytes)
const key = crypto.randomBytes(32);

// Generate IV (12 bytes)
const iv = crypto.randomBytes(12);

// Create AES-256-GCM cipher
const cipher = crypto.createCipheriv(
  "aes-256-gcm",
  key,
  iv
);

// Encrypt data
const encrypted = Buffer.concat([
  cipher.update(data),
  cipher.final()
]);

// Get authentication tag
const authTag = cipher.getAuthTag();

// File format: IV + AuthTag + Ciphertext
const finalData = Buffer.concat([
  iv,
  authTag,
  encrypted
]);

// Save encrypted file
fs.writeFileSync(outputFile, finalData);

// Save secret key locally
const keyFile = path.join(
  __dirname,
  "../candidate-key-version2.hex"
);

fs.writeFileSync(keyFile, key.toString("hex"));

console.log("Encryption successful!");
console.log("Encrypted file:", outputFile);
console.log("Secret key saved locally:", keyFile);
console.log("IV:", iv.toString("hex"));
console.log("Auth Tag:", authTag.toString("hex"));
