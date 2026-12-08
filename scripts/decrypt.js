
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const encryptedPath = path.join(
  __dirname,
  "../candidate-dossier.enc"
);

const keyPath = path.join(
  __dirname,
  "../candidate-key.hex"
);

const outputPath = path.join(
  __dirname,
  "../candidate-dossier-decrypted.zip"
);

// Read encrypted file and secret key
const encryptedData = fs.readFileSync(encryptedPath);
const key = Buffer.from(
  fs.readFileSync(keyPath, "utf8").trim(),
  "hex"
);

if (key.length !== 32) {
  throw new Error("Invalid AES key!");
}

// Extract IV (first 12 bytes)
const iv = encryptedData.subarray(0, 12);

// Extract authentication tag (next 16 bytes)
const authTag = encryptedData.subarray(12, 28);

// Extract ciphertext
const ciphertext = encryptedData.subarray(28);

// Create decipher
const decipher = crypto.createDecipheriv(
  "aes-256-gcm",
  key,
  iv
);

decipher.setAuthTag(authTag);

// Decrypt
const decrypted = Buffer.concat([
  decipher.update(ciphertext),
  decipher.final()
]);

fs.writeFileSync(outputPath, decrypted);

console.log("Decryption successful!");
console.log("File:", outputPath);
